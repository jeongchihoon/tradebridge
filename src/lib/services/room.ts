/** In-meeting data: chat, consent, transcripts, verification issues, trade terms, summaries. */
import { bySpokenOrder } from "@/features/translation/segment-order";
import type { MeetingSummary, TranscriptSegment } from "@/types/domain";
import type { SegmentInput } from "@/lib/validation/schemas";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/utils";
import { verifyTranslation, type GlossaryEntry } from "@/features/translation/verify";
import { extractTradeTerms } from "@/features/translation/extract";
import { buildMeetingGlossary } from "@/features/glossary/build";
import { isLikelyVocabularyDump } from "@/features/translation/specialist-vocab";
import { runAgent } from "./agent";
import { translateFor } from "./message-translation";
import { awaitingBundlePayment, chatAvailable } from "@/features/meetings/bundle";
import { assertPartyOrAdmin, enforceDailyCap, logUsage, notify, partyOf, requireActor, stamp, type ServiceContext } from "./context";

async function meetingFor(ctx: ServiceContext, meetingId: string, participantsOnly = false) {
  const a = requireActor(ctx);
  const m = await ctx.repos.meetings.get(meetingId);
  if (!m) throw new AppError("NOT_FOUND", "Meeting not found");
  if (awaitingBundlePayment(m) && a.role !== "ADMIN" && !(m.requestedBy === "EXPORTER" ? a.companyId === m.companyId : a.buyerId === m.buyerId)) throw new AppError("NOT_FOUND", "Meeting not found");
  if (awaitingBundlePayment(m)) throw new AppError("CONFLICT", "결제 확인 후 이용할 수 있습니다.");
  if (participantsOnly) { if (!partyOf(a, m)) throw new AppError("FORBIDDEN", "Participants only"); }
  else assertPartyOrAdmin(a, m);
  return { a, m };
}

// ── Chat ────────────────────────────────────────────────────
export async function listMessages(ctx: ServiceContext, { meetingId }: { meetingId: string }) {
  const { m } = await meetingFor(ctx, meetingId);
  if (awaitingBundlePayment(m)) throw new AppError("CONFLICT", "결제 확인 후 이용할 수 있습니다.");
  return (await ctx.repos.meeting_messages.list({ meetingId })).sort((x, y) => x.createdAt.localeCompare(y.createdAt));
}
export async function sendMessage(ctx: ServiceContext, { meetingId, body }: { meetingId: string; body: string }) {
  const { a, m } = await meetingFor(ctx, meetingId, true);
  if (!chatAvailable(m)) throw new AppError("CONFLICT", "이 미팅에서는 채팅을 이용할 수 없습니다.");
  const to = a.role === "EXPORTER" ? { role: "BUYER" as const, id: m.buyerId } : { role: "EXPORTER" as const, id: m.companyId };
  // Written in Korean → the buyer gets their language; written in English → the exporter gets Korean.
  const translation = await translateFor(ctx, m, to.role, body);
  const saved = await ctx.repos.meeting_messages.insert({ id: newId(), meetingId: m.id, senderRole: a.role, senderName: a.name, body, translation, ...stamp(ctx) });
  // Outside the live call nobody is watching the chat: tell the other side (in-call chat stays quiet).
  if (m.status !== "IN_PROGRESS") {
    const text = (translation?.text ?? body).slice(0, 300);
    await notify(ctx, to, "DEAL_STAGE_CHANGED", { ko: "새 메시지", en: "New message" }, { ko: text, en: text }, `/app/meetings/${m.id}`);
  }
  return saved;
}

// ── Consent ─────────────────────────────────────────────────
export async function listConsents(ctx: ServiceContext, { meetingId }: { meetingId: string }) {
  await meetingFor(ctx, meetingId);
  return ctx.repos.meeting_consents.list({ meetingId });
}
export async function setConsent(ctx: ServiceContext, input: { meetingId: string; transcription: boolean; storeTranscript: boolean; aiSummary: boolean }) {
  const { a, m } = await meetingFor(ctx, input.meetingId, true);
  const role = partyOf(a, m)!;
  const existing = (await ctx.repos.meeting_consents.list({ meetingId: m.id, role }))[0];
  if (existing) return ctx.repos.meeting_consents.update(existing.id, { transcription: input.transcription, storeTranscript: input.storeTranscript, aiSummary: input.aiSummary, userId: a.userId });
  return ctx.repos.meeting_consents.insert({ id: newId(), meetingId: m.id, role, userId: a.userId, transcription: input.transcription, storeTranscript: input.storeTranscript, aiSummary: input.aiSummary, ...stamp(ctx) });
}
export async function consentState(ctx: ServiceContext, meetingId: string) {
  const list = await ctx.repos.meeting_consents.list({ meetingId });
  const ex = list.find((c) => c.role === "EXPORTER");
  const bu = list.find((c) => c.role === "BUYER");
  const both = (k: "transcription" | "storeTranscript" | "aiSummary") => !!ex?.[k] && !!bu?.[k];
  return { exporter: ex ?? null, buyer: bu ?? null, transcription: both("transcription"), storeTranscript: both("storeTranscript"), aiSummary: both("aiSummary") };
}

// ── Glossary for meeting ───────────────────────────────────
export async function getMeetingGlossary(ctx: ServiceContext, { meetingId }: { meetingId: string }): Promise<GlossaryEntry[]> {
  const { m } = await meetingFor(ctx, meetingId);
  const stored = (await ctx.repos.meeting_glossaries.list({ meetingId }))[0];
  if (stored) return stored.terms;
  const [base, company, products] = await Promise.all([ctx.repos.glossary_terms.list(), ctx.repos.companies.get(m.companyId), ctx.repos.products.list({ companyId: m.companyId })]);
  const terms = buildMeetingGlossary(base, company, products.filter((p) => m.productIds.includes(p.id)));
  try {
    await ctx.repos.meeting_glossaries.insert({ id: newId(), meetingId, terms, ...stamp(ctx) });
    return terms;
  } catch (error) {
    // Both listeners may initialize interpretation at once. The unique meeting_id
    // constraint chooses the snapshot; use that winner instead of failing a session.
    const winner = (await ctx.repos.meeting_glossaries.list({ meetingId }))[0];
    if (winner) return winner.terms;
    throw error;
  }
}

// ── Transcripts + verification ─────────────────────────────
export async function listSegments(ctx: ServiceContext, { meetingId }: { meetingId: string }) {
  await meetingFor(ctx, meetingId);
  return (await ctx.repos.transcripts.list({ meetingId }))
    .filter((segment) => !isLikelyVocabularyDump(segment.sourceText))
    .sort(bySpokenOrder);
}

export async function addSegment(ctx: ServiceContext, input: SegmentInput) {
  const { m } = await meetingFor(ctx, input.meetingId, true);
  if (isLikelyVocabularyDump(input.sourceText)) throw new AppError("VALIDATION", "Transcript must contain spoken words");
  if (m.status !== "IN_PROGRESS") throw new AppError("INVALID_TRANSITION", "Meeting is not in progress");
  const consent = await consentState(ctx, m.id);
  if (!consent.transcription) throw new AppError("FORBIDDEN", "Both participants must consent to transcription first");
  const glossary = await getMeetingGlossary(ctx, { meetingId: m.id });
  const result = verifyTranslation(input.sourceText, input.translatedText, input.sourceLang, glossary);
  const seg: TranscriptSegment = {
    id: newId(), meetingId: m.id, speakerRole: input.speakerRole, sourceLang: input.sourceLang, targetLang: input.sourceLang === "ko" ? "en" : "ko",
    sourceText: input.sourceText, translatedText: input.translatedText, correctedText: result.correctedText, offsetMs: input.offsetMs, ...stamp(ctx),
  };
  const issues = result.issues.map((i) => ({ id: newId(), meetingId: m.id, segmentId: seg.id, ...i, status: "OPEN" as const, ...stamp(ctx) }));
  // Without storage consent, segments are verified and returned but NOT persisted.
  if (consent.storeTranscript) {
    await ctx.repos.transcripts.insert(seg);
    for (const i of issues) await ctx.repos.translation_issues.insert(i);
  }
  await logUsage(ctx, "VERIFY", "LOCAL", m.id);
  return { segment: seg, issues, persisted: consent.storeTranscript };
}

export async function listIssues(ctx: ServiceContext, { meetingId }: { meetingId: string }) {
  await meetingFor(ctx, meetingId);
  return ctx.repos.translation_issues.list({ meetingId });
}
export async function setIssueStatus(ctx: ServiceContext, input: { id: string; status: "OPEN" | "CONFIRMED_ERROR" | "DISMISSED" }) {
  const i = await ctx.repos.translation_issues.get(input.id);
  if (!i) throw new AppError("NOT_FOUND", "Issue not found");
  await meetingFor(ctx, i.meetingId, true);
  return ctx.repos.translation_issues.update(i.id, { status: input.status });
}

// ── Trade terms ────────────────────────────────────────────
export async function listTerms(ctx: ServiceContext, { meetingId }: { meetingId: string }) {
  await meetingFor(ctx, meetingId);
  return ctx.repos.extracted_trade_terms.list({ meetingId });
}

export async function extractTerms(ctx: ServiceContext, { meetingId }: { meetingId: string }) {
  await meetingFor(ctx, meetingId, true);
  const [segments, glossary, existing] = await Promise.all([listSegments(ctx, { meetingId }), getMeetingGlossary(ctx, { meetingId }), ctx.repos.extracted_trade_terms.list({ meetingId })]);
  const candidates = extractTradeTerms(segments, glossary);
  for (const c of candidates) {
    const prev = existing.find((e) => e.field === c.field && e.value === c.value);
    if (prev) { await ctx.repos.extracted_trade_terms.update(prev.id, { segmentIds: c.segmentIds }); continue; }
    await ctx.repos.extracted_trade_terms.insert({ id: newId(), meetingId, ...c, confirmation: { exporter: false, buyer: false }, status: "CANDIDATE", ...stamp(ctx) });
  }
  return ctx.repos.extracted_trade_terms.list({ meetingId });
}

export async function confirmTerm(ctx: ServiceContext, input: { id: string; accept: boolean; value?: string }) {
  const t = await ctx.repos.extracted_trade_terms.get(input.id);
  if (!t) throw new AppError("NOT_FOUND", "Term not found");
  const { a, m } = await meetingFor(ctx, t.meetingId, true);
  const role = partyOf(a, m)!;
  if (!input.accept) return ctx.repos.extracted_trade_terms.update(t.id, { status: "REJECTED" });
  const confirmation = { ...t.confirmation, [role === "EXPORTER" ? "exporter" : "buyer"]: true };
  // Editing a value resets the other side's confirmation.
  if (input.value && input.value !== t.value) { confirmation.exporter = role === "EXPORTER"; confirmation.buyer = role === "BUYER"; }
  return ctx.repos.extracted_trade_terms.update(t.id, { value: input.value ?? t.value, confirmation, status: confirmation.exporter && confirmation.buyer ? "CONFIRMED" : "CANDIDATE" });
}

// ── Summaries ──────────────────────────────────────────────
export async function getSummary(ctx: ServiceContext, { meetingId }: { meetingId: string }) {
  await meetingFor(ctx, meetingId);
  return (await ctx.repos.meeting_summaries.list({ meetingId }))[0] ?? null;
}

export async function generateSummary(ctx: ServiceContext, { meetingId }: { meetingId: string }) {
  const { m } = await meetingFor(ctx, meetingId, true);
  if (!["IN_PROGRESS", "COMPLETED"].includes(m.status)) throw new AppError("INVALID_TRANSITION", "Summary is available after the meeting");
  const consent = await consentState(ctx, m.id);
  if (!consent.aiSummary || !consent.storeTranscript) throw new AppError("FORBIDDEN", "Both participants must consent to transcript storage and AI summary");
  if (!ctx.summarizer) throw new AppError("NOT_CONFIGURED", "Summary provider is not configured (OPENAI_API_KEY / OPENAI_SUMMARY_MODEL)");
  if (ctx.mode === "live") await enforceDailyCap(ctx, "SUMMARY", ctx.limits.summaryDaily);
  const segments = await listSegments(ctx, { meetingId });
  if (!segments.length) throw new AppError("VALIDATION", "No transcript to summarize");
  const terms = await extractTerms(ctx, { meetingId });
  const [company, buyer, products] = await Promise.all([ctx.repos.companies.get(m.companyId), ctx.repos.buyers.get(m.buyerId), ctx.repos.products.list({ companyId: m.companyId })]);
  const draft = await ctx.summarizer.summarize({
    segments, terms,
    participants: [`${company?.brandName ?? ""} (${company?.contact.name ?? ""})`, `${buyer?.companyName ?? ""} (${buyer?.contact.name ?? ""})`],
    productNames: products.filter((p) => m.productIds.includes(p.id)).map((p) => p.nameEn),
    heldAt: m.startedAt ?? m.scheduledAt ?? m.createdAt,
  });
  await logUsage(ctx, "SUMMARY", ctx.summarizer.name === "OPENAI" ? "OPENAI" : "DEMO", m.id);
  const existing = (await ctx.repos.meeting_summaries.list({ meetingId }))[0];
  const record: MeetingSummary = { id: existing?.id ?? newId(), meetingId, ...draft, status: "DRAFT", approvedBy: [], ...stamp(ctx) };
  const saved = existing ? await ctx.repos.meeting_summaries.update(existing.id, record) : await ctx.repos.meeting_summaries.insert(record);
  // Post-meeting agent first: it turns the exporter's follow-ups into suggestions/to-dos itself.
  // If it is off or fails, fall back to plain to-dos so nothing from the notes is lost. Never blocks the notes.
  let agentRan = false;
  if (ctx.planner) { try { await runAgent(ctx, { meetingId: m.id }); agentRan = true; } catch { /* re-run from the meeting page */ } }
  // Follow-up tasks from summary (deduplicated by title). Each side reads its own language.
  const deal = (await ctx.repos.deals.list({ companyId: m.companyId, buyerId: m.buyerId })).find((d) => d.stage !== "CLOSED");
  const tasks = await ctx.repos.tasks.list({ meetingId });
  for (const f of draft.followUps.filter((x) => !(agentRan && x.owner === "EXPORTER"))) {
    const title = f.owner === "EXPORTER" ? f.text.ko : f.text.en;
    if (tasks.some((t) => t.title === title || t.title === f.text.en)) continue;
    await ctx.repos.tasks.insert({ id: newId(), meetingId, dealId: deal?.id ?? null, companyId: m.companyId, buyerId: m.buyerId, title, ownerRole: f.owner, dueDate: f.dueDate ?? null, done: false, ...stamp(ctx) });
  }
  for (const r of ["EXPORTER", "BUYER"] as const) {
    await notify(ctx, { role: r, id: r === "EXPORTER" ? m.companyId : m.buyerId }, "SUMMARY_READY", { ko: "AI 회의록 초안 생성", en: "AI meeting notes drafted" }, { ko: "회의록 초안을 검토하고 승인해 주세요.", en: "Please review and approve the draft notes." }, `/app/meetings/${m.id}`);
  }
  return saved;
}

export async function updateSummary(ctx: ServiceContext, input: { id: string; patch: Record<string, unknown> }) {
  const s = await ctx.repos.meeting_summaries.get(input.id);
  if (!s) throw new AppError("NOT_FOUND", "Summary not found");
  await meetingFor(ctx, s.meetingId, true);
  const allowed = ["qa", "buyerInterests", "discussedTerms", "agreed", "open", "followUps", "sampleRequested", "quoteRequested", "followUpMeetingNeeded"];
  const patch = Object.fromEntries(Object.entries(input.patch).filter(([k]) => allowed.includes(k)));
  // Any edit resets approvals.
  return ctx.repos.meeting_summaries.update(s.id, { ...patch, status: "DRAFT", approvedBy: [] } as Partial<MeetingSummary>);
}

export async function approveSummary(ctx: ServiceContext, { id }: { id: string }) {
  const s = await ctx.repos.meeting_summaries.get(id);
  if (!s) throw new AppError("NOT_FOUND", "Summary not found");
  const { a, m } = await meetingFor(ctx, s.meetingId, true);
  const role = partyOf(a, m)!;
  const approvedBy = [...new Set([...s.approvedBy, role])];
  return ctx.repos.meeting_summaries.update(s.id, { approvedBy, status: approvedBy.includes("EXPORTER") && approvedBy.includes("BUYER") ? "APPROVED" : "DRAFT" });
}
