/**
 * Post-meeting AI agent (same code in DEMO and LIVE).
 * After the notes are drafted it reads the meeting, plans follow-ups with the planner, keeps only
 * actions backed by real files/products, runs internal ones at once (to-dos, reminders) and asks the
 * exporter before anything reaches the buyer. It never confirms orders or agrees terms.
 */
import { bySpokenOrder } from "@/features/translation/segment-order";
import type { AgentSuggestion, QuotationRequest } from "@/types/domain";
import { AppError } from "@/lib/errors";
import { TERMINAL_STATUSES } from "@/features/meetings/state-machine";
import { newId } from "@/lib/utils";
import { collectDocs, dedupe, validateProposal, type AgentWorld, type Bi } from "@/features/agent/plan";
import { audit, isAdmin, logUsage, notify, ownsCompany, requireActor, requireRole, stamp, type ServiceContext } from "./context";
import { advanceDeal, ensureDealForMeeting } from "./deals";
import { requestMeeting } from "./meetings";
import { respondQuote } from "./requests";
import { translateFor } from "./message-translation";
import { hasHangul } from "@/features/meetings/message-lang";

export async function buildWorld(ctx: ServiceContext, meetingId: string): Promise<AgentWorld | null> {
  const meeting = await ctx.repos.meetings.get(meetingId);
  if (!meeting) throw new AppError("NOT_FOUND", "Meeting not found");
  const summary = (await ctx.repos.meeting_summaries.list({ meetingId }))[0];
  if (!summary) return null;
  const [company, buyer, products, segments, terms, quotes, samples, tasks, deals] = await Promise.all([
    ctx.repos.companies.get(meeting.companyId), ctx.repos.buyers.get(meeting.buyerId), ctx.repos.products.list({ companyId: meeting.companyId }),
    ctx.repos.transcripts.list({ meetingId }), ctx.repos.extracted_trade_terms.list({ meetingId }),
    ctx.repos.quotation_requests.list({ companyId: meeting.companyId, buyerId: meeting.buyerId }),
    ctx.repos.sample_requests.list({ companyId: meeting.companyId, buyerId: meeting.buyerId }),
    ctx.repos.tasks.list({ companyId: meeting.companyId, buyerId: meeting.buyerId }),
    ctx.repos.deals.list({ companyId: meeting.companyId, buyerId: meeting.buyerId }),
  ]);
  if (!company || !buyer) return null;
  const others = await ctx.repos.meetings.list({ companyId: meeting.companyId, buyerId: meeting.buyerId });
  return {
    now: ctx.now(), meeting, company, buyer, deal: deals.find((d) => d.stage !== "CLOSED") ?? null, products,
    docs: collectDocs(company, products), quotes, samples, tasks, summary, terms,
    segments: segments.sort(bySpokenOrder),
    hasOpenMeeting: others.some((x) => x.id !== meeting.id && !TERMINAL_STATUSES.includes(x.status) && x.status !== "IN_PROGRESS"),
  };
}

/**
 * Plans follow-ups for a meeting. Called right after the notes are drafted (by either party), and
 * again on "다시 살펴보기". Re-runs replace unanswered suggestions and never repeat answered ones.
 */
export async function runAgent(ctx: ServiceContext, { meetingId }: { meetingId: string }) {
  requireActor(ctx);
  if (!ctx.planner) return [];
  const world = await buildWorld(ctx, meetingId);
  if (!world) return [];
  const before = await ctx.repos.agent_suggestions.list({ meetingId });
  for (const p of before.filter((x) => x.status === "PROPOSED")) await ctx.repos.agent_suggestions.remove(p.id);
  const kept = before.filter((x) => x.status !== "PROPOSED");

  const raw = await ctx.planner.plan(world);
  await logUsage(ctx, "AGENT", ctx.planner.name === "OPENAI" ? "OPENAI" : "DEMO", meetingId);
  const openTasks = world.tasks.filter((t) => !t.done).map((t) => t.title);
  const drafts = dedupe(raw.flatMap((r) => validateProposal(r, world)), kept, openTasks);

  const created: AgentSuggestion[] = [];
  for (const d of drafts) {
    let s: AgentSuggestion = { ...d, id: newId(), status: "PROPOSED", result: null, provider: ctx.planner.name, ...stamp(ctx) };
    if (!d.needsConfirm) {
      // Internal and reversible: put it on the exporter's to-do list now.
      await ctx.repos.tasks.insert({
        id: newId(), meetingId, dealId: world.deal?.id ?? null, companyId: world.company.id, buyerId: world.buyer.id,
        title: d.title.ko,
        ownerRole: "EXPORTER", dueDate: (d.payload.dueDate as string | null) ?? null, done: false, ...stamp(ctx),
      });
      s = { ...s, status: "DONE", result: { ko: "할 일에 넣었습니다", en: "Added to your to-dos" } };
    }
    created.push(await ctx.repos.agent_suggestions.insert(s));
  }
  const asks = created.filter((x) => x.status === "PROPOSED").length;
  if (created.length) {
    await notify(ctx, { role: "EXPORTER", id: world.company.id }, "AGENT_SUGGESTIONS",
      { ko: asks ? `AI 비서가 다음 할 일 ${asks}건을 준비했습니다` : "AI 비서가 할 일을 정리했습니다", en: asks ? `Your assistant prepared ${asks} next steps` : "Your assistant organized your to-dos" },
      { ko: `${world.buyer.companyName} 미팅 내용을 보고 준비했습니다. 홈에서 '보내기'만 누르시면 됩니다.`, en: `Based on the meeting with ${world.buyer.companyName}. Tap 'Send' on Home to go ahead.` },
      "/app/dashboard");
  }
  return created;
}

/** "다시 살펴보기": the exporter (or admin) re-plans a meeting they are part of, once notes exist. */
export async function rerunAgent(ctx: ServiceContext, { meetingId }: { meetingId: string }) {
  const a = requireActor(ctx);
  const m = await ctx.repos.meetings.get(meetingId);
  if (!m) throw new AppError("NOT_FOUND", "Meeting not found");
  if (!isAdmin(a) && !ownsCompany(a, m.companyId)) throw new AppError("FORBIDDEN", "Exporter only");
  if (!(await ctx.repos.meeting_summaries.list({ meetingId })).length) throw new AppError("VALIDATION", "Create the meeting notes first");
  return runAgent(ctx, { meetingId });
}

/** The exporter's suggestions (optionally for one meeting). Admins see all. */
export async function listSuggestions(ctx: ServiceContext, input: { meetingId?: string }) {
  const a = requireActor(ctx);
  if (a.role === "BUYER") return [];
  const rows = isAdmin(a)
    ? await ctx.repos.agent_suggestions.list(input.meetingId ? { meetingId: input.meetingId } : undefined)
    : a.companyId ? await ctx.repos.agent_suggestions.list({ companyId: a.companyId, ...(input.meetingId ? { meetingId: input.meetingId } : {}) }) : [];
  return rows.sort((x, y) => y.createdAt.localeCompare(x.createdAt));
}

export interface SuggestionEdits { messageEn?: string; messageKo?: string; unitPrice?: number; quantity?: number; slots?: string[] }

/** Exporter answers a suggestion: run it ("accept", optionally edited) or dismiss it. */
export async function actOnSuggestion(ctx: ServiceContext, input: { id: string; decision: "accept" | "dismiss"; edits?: SuggestionEdits }) {
  const a = requireRole(ctx, "EXPORTER");
  const s = await ctx.repos.agent_suggestions.get(input.id);
  if (!s) throw new AppError("NOT_FOUND", "Suggestion not found");
  if (!ownsCompany(a, s.companyId)) throw new AppError("FORBIDDEN", "Not your suggestion");
  if (s.status !== "PROPOSED" && s.status !== "FAILED") throw new AppError("CONFLICT", "Already handled");
  if (input.decision === "dismiss") return ctx.repos.agent_suggestions.update(s.id, { status: "DISMISSED" });

  const payload = { ...s.payload, ...clean(input.edits) };
  try {
    const result = await execute(ctx, s, payload);
    await audit(ctx, "agent.accept", "agent_suggestion", s.id, s.kind);
    return ctx.repos.agent_suggestions.update(s.id, { status: "DONE", payload, result });
  } catch (e) {
    const msg = e instanceof AppError ? e.message : "failed";
    const ko = e instanceof AppError && e.code === "CONFLICT" && s.kind === "PROPOSE_MEETING"
      ? "이 바이어와 이미 잡혀 있거나 요청한 미팅이 있어요. 그 미팅을 먼저 마치거나 취소해 주세요."
      : `보내지 못했어요: ${msg}`;
    await ctx.repos.agent_suggestions.update(s.id, { status: "FAILED", payload, result: { ko, en: `Could not send: ${msg}` } });
    throw e;
  }
}

function clean(e: SuggestionEdits | undefined): Record<string, unknown> {
  if (!e) return {};
  const out: Record<string, unknown> = {};
  if (typeof e.messageEn === "string" && e.messageEn.trim()) {
    out.messageEn = e.messageEn.trim().slice(0, 2000);
    out.messageKo = ""; // the prepared Korean no longer matches; translate the edited text instead
  }
  if (typeof e.messageKo === "string") out.messageKo = e.messageKo.trim().slice(0, 2000);
  if (typeof e.unitPrice === "number" && e.unitPrice > 0) { out.unitPrice = e.unitPrice; out.priceSource = "USER"; }
  if (typeof e.quantity === "number" && e.quantity > 0) out.quantity = Math.round(e.quantity);
  if (Array.isArray(e.slots) && e.slots.length) out.slots = e.slots.slice(0, 5);
  return out;
}

async function postToBuyer(ctx: ServiceContext, s: AgentSuggestion, body: string, title: Bi, link?: string, ko?: string) {
  const a = requireActor(ctx);
  if (body) {
    // The buyer reads `body`; the exporter reads the Korean version (prepared by the assistant, or translated).
    const translation = hasHangul(body)
      ? await translateFor(ctx, s, "BUYER", body)
      : ko?.trim() ? { lang: "ko", text: ko.trim() } : await translateFor(ctx, s, "EXPORTER", body);
    await ctx.repos.meeting_messages.insert({ id: newId(), meetingId: s.meetingId, senderRole: "EXPORTER", senderName: a.name, body, translation, ...stamp(ctx) });
    const forBuyer = translation && translation.lang !== "ko" ? translation.text : body;
    await notify(ctx, { role: "BUYER", id: s.buyerId }, "DEAL_STAGE_CHANGED", title, { ko: forBuyer, en: forBuyer }, link ?? `/app/meetings/${s.meetingId}`);
    return;
  }
  await notify(ctx, { role: "BUYER", id: s.buyerId }, "DEAL_STAGE_CHANGED", title, { ko: title.en, en: title.en }, link ?? `/app/meetings/${s.meetingId}`);
}

async function execute(ctx: ServiceContext, s: AgentSuggestion, p: Record<string, unknown>): Promise<Bi> {
  const meeting = await ctx.repos.meetings.get(s.meetingId);
  if (!meeting) throw new AppError("NOT_FOUND", "Meeting not found");
  const msg = String(p.messageEn ?? "");
  const msgKo = String(p.messageKo ?? "").trim();
  const withKo = (extraKo: string) => (msgKo ? `${msgKo}${extraKo ? `\n\n${extraKo}` : ""}` : undefined);
  switch (s.kind) {
    case "SEND_DOCUMENTS": {
      const [company, products] = await Promise.all([ctx.repos.companies.get(s.companyId), ctx.repos.products.list({ companyId: s.companyId })]);
      if (!company) throw new AppError("NOT_FOUND", "Company not found");
      const docs = collectDocs(company, products).filter((d) => ((p.docKeys as string[]) ?? []).includes(d.key));
      if (!docs.length) throw new AppError("NOT_FOUND", "The files are no longer registered");
      const deal = await ensureDealForMeeting(ctx, meeting);
      const have = new Set(deal.files.map((f) => f.url));
      await ctx.repos.deals.update(deal.id, { files: [...deal.files, ...docs.map((d) => d.file).filter((f) => !have.has(f.url))] });
      await ctx.repos.deal_activities.insert({ id: newId(), dealId: deal.id, actorRole: "EXPORTER", actorName: ctx.actor?.name ?? "", type: "FILE", body: `Shared with buyer: ${docs.map((d) => d.fileName).join(", ")}`, fromStage: null, toStage: null, ...stamp(ctx) });
      await postToBuyer(ctx, s, `${msg}\n\nFiles: ${docs.map((d) => d.fileName).join(", ")}`.trim(), { ko: "새 자료가 도착했습니다", en: "New documents shared" }, `/app/deals/${deal.id}`, withKo(`파일: ${docs.map((d) => d.fileName).join(", ")}`));
      return { ko: "바이어에게 자료를 보냈습니다", en: "Files sent to the buyer" };
    }
    case "SEND_QUOTE": {
      const unitPrice = Number(p.unitPrice);
      if (!(unitPrice > 0)) throw new AppError("VALIDATION", "단가를 입력해 주세요 / Enter a unit price");
      const product = await ctx.repos.products.get(String(p.productId));
      if (!product || product.companyId !== s.companyId) throw new AppError("NOT_FOUND", "Product not found");
      const requestId = p.quoteRequestId as string | null;
      const existing = requestId ? await ctx.repos.quotation_requests.get(requestId) : null;
      if (existing && existing.status === "REQUESTED") {
        await respondQuote(ctx, { id: existing.id, status: "QUOTED", quotedUnitPrice: unitPrice, quotedLeadTimeDays: product.leadTimeDays, validUntil: new Date(ctx.now().getTime() + 30 * 86400_000).toISOString() });
      } else {
        const deal = await ensureDealForMeeting(ctx, meeting);
        const q: QuotationRequest = {
          id: newId(), dealId: deal.id, productId: product.id, companyId: s.companyId, buyerId: s.buyerId,
          quantity: Number(p.quantity) || product.moq, targetPrice: null, currency: product.currency, incoterm: (p.incoterm as QuotationRequest["incoterm"]) ?? "FOB",
          destination: String(p.destination ?? ""), note: "Offer from exporter (prepared by assistant, sent by exporter)", status: "QUOTED",
          quotedUnitPrice: unitPrice, quotedLeadTimeDays: product.leadTimeDays, validUntil: new Date(ctx.now().getTime() + 30 * 86400_000).toISOString(), ...stamp(ctx),
        };
        await ctx.repos.quotation_requests.insert(q);
        await advanceDeal(ctx, deal.id, "QUOTE_SENT", `Quote sent: ${unitPrice} ${product.currency}/unit × ${q.quantity}`);
        await postToBuyer(ctx, s, `${msg}\n\n${product.nameEn}: ${unitPrice} ${product.currency}/unit × ${q.quantity.toLocaleString("en-US")} (${q.incoterm} ${q.destination}), lead time ${product.leadTimeDays} days.`.trim(), { ko: "견적이 도착했습니다", en: "Quotation received" }, `/app/deals/${deal.id}`,
          withKo(`${product.name}: 개당 ${unitPrice} ${product.currency} × ${q.quantity.toLocaleString("ko-KR")}개 (${q.incoterm} ${q.destination}), 납기 ${product.leadTimeDays}일`));
        return { ko: "바이어에게 견적을 보냈습니다", en: "Quote sent to the buyer" };
      }
      if (msg) await postToBuyer(ctx, s, msg, { ko: "견적이 도착했습니다", en: "Quotation received" }, undefined, withKo(""));
      return { ko: "바이어에게 견적을 보냈습니다", en: "Quote sent to the buyer" };
    }
    case "SEND_MESSAGE": {
      if (!msg) throw new AppError("VALIDATION", "Message is empty");
      await postToBuyer(ctx, s, msg, { ko: "새 메시지", en: "New message" }, undefined, withKo(""));
      return { ko: "바이어에게 메시지를 보냈습니다", en: "Message sent to the buyer" };
    }
    case "PROPOSE_MEETING": {
      const now = ctx.now();
      const slots = ((p.slots as string[]) ?? []).filter((x) => new Date(x) > now);
      if (!slots.length) throw new AppError("VALIDATION", "제안할 시간이 지났어요. '다시 살펴보기'를 눌러 주세요.");
      const followup = await requestMeeting(ctx, {
        companyId: s.companyId, buyerId: s.buyerId, productIds: meeting.productIds,
        message: msg || "Follow-up meeting", proposals: slots.map((startsAt) => ({ startsAt, durationMin: Number(p.durationMin) || 30 })),
      });
      return followup.bundlePayment === "PENDING"
        ? { ko: "후속 미팅 신청을 저장했습니다. 결제 확인 후 상대에게 전달됩니다.", en: "Follow-up request saved. It reaches the other party after payment verification." }
        : { ko: "후속 미팅을 제안했습니다", en: "Follow-up meeting proposed" };
    }
    default:
      return { ko: "완료했습니다", en: "Done" };
  }
}
