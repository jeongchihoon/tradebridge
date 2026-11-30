/**
 * Post-meeting AI agent — pure logic shared by DEMO, LIVE and tests (no I/O).
 *
 * The agent knows what it has (registered files, product prices, buyer availability, open requests)
 * and what it can do (the tools below). A planner — rules in DEMO, OpenAI tool calls in LIVE — proposes
 * tool calls; `validateProposal` turns each into a suggestion using only real IDs and values.
 * Anything the agent cannot do itself (ship samples, upload a missing certificate) becomes a reminder.
 */
import type {
  AgentActionKind, AgentSuggestion, Buyer, Company, Deal, ExtractedTradeTerm, FileRef, Incoterm, Meeting, MeetingSummary,
  Product, QuotationRequest, SampleRequest, Task, TranscriptSegment,
} from "@/types/domain";

export type Bi = { ko: string; en: string };

/** A file the agent may share. `key` is what the planner refers to. */
export interface AgentDoc { key: string; label: string; fileName: string; productId?: string; file: FileRef }

export interface AgentWorld {
  now: Date;
  meeting: Meeting;
  company: Company;
  buyer: Buyer;
  deal: Deal | null;
  products: Product[];
  docs: AgentDoc[];
  quotes: QuotationRequest[];
  samples: SampleRequest[];
  tasks: Task[];
  summary: MeetingSummary;
  terms: ExtractedTradeTerm[];
  segments: TranscriptSegment[];
  /** Another meeting with this buyer is already requested/scheduled (a new request would be refused). */
  hasOpenMeeting?: boolean;
}

/** One tool call from a planner. Args follow the tool schemas below. */
export interface RawProposal { tool: AgentToolName; args: Record<string, unknown> }

export type SuggestionDraft = Omit<AgentSuggestion, "id" | "createdAt" | "updatedAt" | "provider" | "status" | "result">;

/** Kinds that reach the buyer need the exporter's OK; the rest run at once. */
export const NEEDS_CONFIRM: Record<AgentActionKind, boolean> = {
  SEND_DOCUMENTS: true, SEND_QUOTE: true, SEND_MESSAGE: true, PROPOSE_MEETING: true, CREATE_TASK: false, REMIND: false,
};

// ─── Inventory (what the agent has) ───────────────────────────────────

/** Files the exporter has registered: company catalog + each product's documents. */
export function collectDocs(company: Company, products: Product[]): AgentDoc[] {
  const docs: AgentDoc[] = [];
  if (company.catalogFile) docs.push({ key: "catalog", label: "카탈로그 / Catalog", fileName: company.catalogFile.name, file: company.catalogFile });
  for (const p of products) {
    p.documents.forEach((f, i) => docs.push({ key: `p:${p.id}:${i}`, label: `${p.name} — ${f.name}`, fileName: f.name, productId: p.id, file: f }));
  }
  return docs;
}

const hourIn = (d: Date, tz: string) => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", weekday: "short", hourCycle: "h23" }).formatToParts(d);
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.find((p) => p.type === "weekday")?.value ?? "");
  return { weekday: wd, hour: Number(parts.find((p) => p.type === "hour")?.value ?? 0) };
};
const safeTz = (tz: string | undefined, fallback: string) => {
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return tz || fallback; } catch { return fallback; }
};

/**
 * Up to `count` start times (whole hours, on different days, 2–14 days ahead) inside the buyer's
 * availability and Korean business hours (09–19 KST, Mon–Fri). Falls back to Korean hours only.
 */
export function meetingSlots(buyer: Pick<Buyer, "availability" | "timezone">, now: Date, count = 3): string[] {
  const tz = safeTz(buyer.timezone, "UTC");
  const start = new Date(now.getTime() + 48 * 3600_000);
  start.setUTCMinutes(0, 0, 0);
  const okKorea = (d: Date) => { const k = hourIn(d, "Asia/Seoul"); return k.weekday >= 1 && k.weekday <= 5 && k.hour >= 9 && k.hour < 19; };
  const pick = (fitsBuyer: (d: Date) => boolean) => {
    const out: string[] = [];
    const days = new Set<string>();
    for (let h = 0; h < 24 * 12 && out.length < count; h++) {
      const d = new Date(start.getTime() + h * 3600_000);
      const day = d.toISOString().slice(0, 10);
      if (days.has(day) || !okKorea(d) || !fitsBuyer(d)) continue;
      days.add(day);
      out.push(d.toISOString());
    }
    return out;
  };
  const windows = buyer.availability ?? [];
  const inWindow = (d: Date) => { const b = hourIn(d, tz); return windows.some((w) => w.weekday === b.weekday && b.hour >= w.startHour && b.hour < w.endHour); };
  const slots = windows.length ? pick(inWindow) : [];
  return slots.length ? slots : pick(() => true);
}

/** Text the LIVE planner reads: what happened, what we have, what already exists. No contact details. */
export function worldBrief(w: AgentWorld): string {
  const meetingProducts = w.products.filter((p) => w.meeting.productIds.includes(p.id));
  const lines: string[] = [];
  lines.push(`EXPORTER: ${w.company.brandName} (${w.company.nameEn}). Certifications on profile: ${w.company.certifications.join(", ") || "none"}. Samples: ${w.company.sampleAvailable === false ? "not offered" : "offered"}.`);
  lines.push(`BUYER: ${w.buyer.companyName} (${w.buyer.country}, ${w.buyer.buyerType}). Language: ${w.buyer.language}. Accepting meetings: ${w.buyer.acceptingMeetings}.`);
  lines.push(`DEAL STAGE: ${w.deal?.stage ?? "none"}.`);
  lines.push(`ANOTHER MEETING WITH THIS BUYER ALREADY REQUESTED/SCHEDULED: ${w.hasOpenMeeting ? "yes (do not propose a new one)" : "no"}.`);
  lines.push("PRODUCTS (id | name | price | MOQ | lead time | sample | certifications):");
  for (const p of w.products) {
    lines.push(`- ${p.id} | ${p.nameEn}${meetingProducts.includes(p) ? " [discussed]" : ""} | ${p.unitPrice != null ? `${p.unitPrice} ${p.currency}` : "no price set"}${p.priceNegotiable ? " (negotiable)" : ""} | MOQ ${p.moq} | ${p.leadTimeDays} days | ${p.sampleAvailable ? "sample ok" : "no sample"} | ${p.certifications.join(", ") || "-"} | incoterms ${p.tradeTerms.incoterms.join("/") || "-"}`);
  }
  lines.push("REGISTERED FILES (key | what):");
  if (!w.docs.length) lines.push("- none");
  for (const d of w.docs) lines.push(`- ${d.key} | ${d.label}`);
  lines.push(`ALREADY SHARED WITH BUYER: ${(w.deal?.files ?? []).map((f) => f.name).join(", ") || "nothing"}`);
  lines.push("OPEN QUOTE REQUESTS: " + (w.quotes.filter((q) => q.status === "REQUESTED").map((q) => `${q.productId} × ${q.quantity} ${q.incoterm} ${q.destination}`).join("; ") || "none"));
  lines.push("SAMPLE REQUESTS: " + (w.samples.map((s) => `${s.productId} × ${s.quantity} ${s.status}`).join("; ") || "none"));
  lines.push("EXISTING TO-DOS: " + (w.tasks.filter((t) => !t.done).map((t) => t.title).join("; ") || "none"));
  lines.push("TRADE TERMS HEARD (candidates, not agreed): " + (w.terms.filter((t) => t.status !== "REJECTED").map((t) => `${t.field}=${t.value}`).join("; ") || "none"));
  lines.push(`SUMMARY FLAGS: sampleRequested=${w.summary.sampleRequested} quoteRequested=${w.summary.quoteRequested} followUpMeetingNeeded=${w.summary.followUpMeetingNeeded}`);
  lines.push("FOLLOW-UPS IN NOTES: " + (w.summary.followUps.map((f) => `${f.owner}: ${f.text.en}`).join("; ") || "none"));
  lines.push("TRANSCRIPT ([segment id] speaker: original → translation):");
  for (const s of w.segments) lines.push(`[${s.id}] ${s.speakerRole}: ${s.sourceText} → ${s.correctedText ?? s.translatedText}`);
  return lines.join("\n");
}

// ─── Tools (what the agent can do) ────────────────────────────────────

const str = { type: "string" } as const;
const common = {
  reason_ko: { type: "string", description: "Why, in plain Korean for the exporter (one sentence, cite what was said)." },
  reason_en: { type: "string", description: "Same reason in English." },
  quote: { type: "string", description: "Verbatim words from the transcript that triggered this." },
  segment_ids: { type: "array", items: str, description: "Transcript segment ids used." },
} as const;
const commonReq = ["reason_ko", "reason_en", "quote", "segment_ids"] as const;
const tool = (name: string, description: string, properties: Record<string, unknown>, required: string[]) => ({
  type: "function" as const, name, description, strict: true,
  parameters: { type: "object", additionalProperties: false, properties: { ...properties, ...common }, required: [...required, ...commonReq] },
});

export const AGENT_TOOLS = [
  tool("send_documents", "Share registered files (certificates, catalog, test reports, product documents) with the buyer. Use only keys from REGISTERED FILES. List documents the buyer asked for that are NOT registered in `missing` (the exporter will be reminded to upload them).",
    { doc_keys: { type: "array", items: str }, missing: { type: "array", items: str, description: "Short names of requested documents not in REGISTERED FILES, e.g. 'CPNP', 'MSDS', 'COA', 'INCI' (no product names)." }, message_en: str, message_ko: str },
    ["doc_keys", "missing", "message_en", "message_ko"]),
  tool("send_quote", "Send a price offer for one product. unit_price null = use the registered price. Use only product ids from PRODUCTS.",
    { product_id: str, quantity: { type: ["integer", "null"] }, unit_price: { type: ["number", "null"] }, incoterm: { type: ["string", "null"], enum: ["EXW", "FOB", "CIF", "DDP", "DAP", "CFR", null] }, destination: { type: ["string", "null"] }, message_en: str, message_ko: str },
    ["product_id", "quantity", "unit_price", "incoterm", "destination", "message_en", "message_ko"]),
  tool("send_message", "Send a short message to the buyer (thanks, a question, asking for a shipping address or missing information). Write message_en in the buyer's language and message_ko as its Korean translation for the exporter.",
    { title_ko: str, title_en: str, message_en: str, message_ko: str }, ["title_ko", "title_en", "message_en", "message_ko"]),
  tool("propose_meeting", "Propose a follow-up meeting. The app picks times that fit the buyer's availability.",
    { message_en: str, message_ko: str, duration_min: { type: "integer", enum: [30, 45, 60] } }, ["message_en", "message_ko", "duration_min"]),
  tool("create_task", "Add a to-do for the exporter that the app cannot do itself but that is simple (e.g. check ingredient data).",
    { title_ko: { type: "string", description: "Imperative Korean, e.g. '전성분표 확인하기'." }, title_en: str, due_in_days: { type: ["integer", "null"] } }, ["title_ko", "title_en", "due_in_days"]),
  tool("remind", "Remind the exporter of a physical or offline step only a person can do (ship samples, sign a contract, register with an authority), with a short checklist.",
    { title_ko: str, title_en: str, checklist_ko: { type: "array", items: str }, due_in_days: { type: ["integer", "null"] } }, ["title_ko", "title_en", "checklist_ko", "due_in_days"]),
];
export type AgentToolName = "send_documents" | "send_quote" | "send_message" | "propose_meeting" | "create_task" | "remind";

export const AGENT_SYSTEM_PROMPT = `You are the follow-up assistant of a Korean cosmetics exporter. A meeting with an overseas buyer just ended.
Decide what should happen next and call one tool per action (several calls are fine; 0 is fine if nothing is needed).
Rules:
- Base every action on what was actually said in the TRANSCRIPT; cite a verbatim quote and segment ids.
- Know what you have: share only REGISTERED FILES by key. If the buyer asked for a document that is not registered, put it in "missing" — never pretend to have it.
- Prices come only from PRODUCTS (unit_price null) unless the exporter stated a different price in the meeting. Never invent quantities or prices.
- Do not repeat what already exists (EXISTING TO-DOS, ALREADY SHARED, OPEN QUOTE REQUESTS).
- Physical steps (shipping samples, signing, paying) are reminders, not actions.
- Never confirm an order or agree terms on anyone's behalf.
- Messages to the buyer: polite, short, business English (or the buyer's language). Korean texts: plain, polite 해요체.`;

// ─── Validation (planner output → suggestion) ─────────────────────────

const s = (v: unknown, max = 2000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim()) : []);
const intOrNull = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : null);
const INCOTERMS: Incoterm[] = ["EXW", "FOB", "CIF", "DDP", "DAP", "CFR"];
const due = (now: Date, days: unknown) => { const n = intOrNull(days); return n ? new Date(now.getTime() + Math.min(n, 90) * 86400_000).toISOString() : null; };

function base(w: AgentWorld, args: Record<string, unknown>) {
  const ids = new Set(w.segments.map((x) => x.id));
  return {
    meetingId: w.meeting.id, dealId: w.deal?.id ?? null, companyId: w.company.id, buyerId: w.buyer.id,
    reason: { ko: s(args.reason_ko, 400), en: s(args.reason_en, 400) },
    evidence: { quote: s(args.quote, 300), segmentIds: arr(args.segment_ids).filter((id) => ids.has(id)).slice(0, 10) },
  };
}

/** "CPNP certificate/document for Cica Cream" → "CPNP". Unknown names are trimmed, not guessed. */
export function shortDocName(raw: string): string {
  for (const d of DOC_WORDS) if (d.re.test(raw)) return d.label === "catalog" ? "카탈로그" : d.label;
  return raw.replace(/\s*(certificate|document|file|for .*)$/gi, "").trim().slice(0, 40) || raw.slice(0, 40);
}

/** Turns one tool call into zero or more suggestions, keeping only real files/products and sane values. */
export function validateProposal(raw: RawProposal, w: AgentWorld): SuggestionDraft[] {
  const a = raw.args ?? {};
  const b = base(w, a);
  const make = (kind: AgentActionKind, title: Bi, payload: Record<string, unknown>): SuggestionDraft => ({ ...b, kind, title, payload, needsConfirm: NEEDS_CONFIRM[kind] });
  switch (raw.tool) {
    case "send_documents": {
      const shared = new Set((w.deal?.files ?? []).map((f) => f.url));
      const docs = [...new Set(arr(a.doc_keys))].map((k) => w.docs.find((d) => d.key === k)).filter((d): d is AgentDoc => !!d && !shared.has(d.file.url));
      const out: SuggestionDraft[] = [];
      if (docs.length) {
        const names = docs.map((d) => d.fileName).join(", ");
        out.push(make("SEND_DOCUMENTS", { ko: `등록된 ${names} 파일을 바이어에게 보낼까요?`, en: `Send ${names} to the buyer?` },
          { docKeys: docs.map((d) => d.key), fileNames: docs.map((d) => d.fileName), messageEn: s(a.message_en), messageKo: s(a.message_ko) }));
      }
      const missing = [...new Set(arr(a.missing).map(shortDocName))].slice(0, 5);
      if (missing.length) {
        const names = missing.join("·");
        out.push(make("REMIND", { ko: `${names} 파일을 올려 주세요`, en: `Upload ${missing.join(", ")}` },
          { checklist: [`${names} 파일 준비`, "우리 회사 > 제품 > 서류에 올리기", "올리시면 AI 비서가 바로 바이어에게 보내 드려요"], missing, dueDate: due(w.now, 3) }));
      }
      return out;
    }
    case "send_quote": {
      const p = w.products.find((x) => x.id === s(a.product_id));
      if (!p) return [];
      if (w.quotes.some((q) => q.productId === p.id && q.status === "QUOTED")) return [];
      const unitPrice = typeof a.unit_price === "number" && a.unit_price > 0 ? a.unit_price : p.unitPrice ?? null;
      const quantity = intOrNull(a.quantity) ?? p.moq;
      const incoterm = INCOTERMS.includes(a.incoterm as Incoterm) ? (a.incoterm as Incoterm) : p.tradeTerms.incoterms[0] ?? "FOB";
      const request = w.quotes.find((q) => q.productId === p.id && q.status === "REQUESTED");
      return [make("SEND_QUOTE", { ko: `${p.name} 견적을 보낼까요?`, en: `Send a quote for ${p.nameEn}?` }, {
        productId: p.id, productName: p.name, productNameEn: p.nameEn, quantity, unitPrice, currency: p.currency, incoterm,
        destination: s(a.destination, 120) || request?.destination || w.buyer.country, leadTimeDays: p.leadTimeDays,
        priceSource: unitPrice == null ? "MISSING" : typeof a.unit_price === "number" ? "MEETING" : "PRODUCT",
        quoteRequestId: request?.id ?? null, messageEn: s(a.message_en), messageKo: s(a.message_ko),
      })];
    }
    case "send_message": {
      const en = s(a.message_en);
      if (!en) return [];
      return [make("SEND_MESSAGE", { ko: s(a.title_ko, 120) || "바이어에게 메시지를 보낼까요?", en: s(a.title_en, 120) || "Send a message to the buyer?" }, { messageEn: en, messageKo: s(a.message_ko) })];
    }
    case "propose_meeting": {
      if (!w.buyer.acceptingMeetings || w.hasOpenMeeting) return [];
      const slots = meetingSlots(w.buyer, w.now);
      if (!slots.length) return [];
      const durationMin = [30, 45, 60].includes(Number(a.duration_min)) ? Number(a.duration_min) : 30;
      return [make("PROPOSE_MEETING", { ko: "후속 미팅을 제안할까요?", en: "Propose a follow-up meeting?" }, { slots, durationMin, messageEn: s(a.message_en), messageKo: s(a.message_ko) })];
    }
    case "create_task":
    case "remind": {
      const ko = s(a.title_ko, 120);
      if (!ko) return [];
      const kind: AgentActionKind = raw.tool === "remind" ? "REMIND" : "CREATE_TASK";
      return [make(kind, { ko, en: s(a.title_en, 120) || ko }, { checklist: arr(a.checklist_ko).slice(0, 8), dueDate: due(w.now, a.due_in_days) })];
    }
    default:
      return [];
  }
}

/** Stable key for "same suggestion" (dedupe across re-runs and against existing to-dos). */
export function suggestionKey(x: Pick<AgentSuggestion, "kind" | "title" | "payload">): string {
  const p = x.payload as Record<string, unknown>;
  if (x.kind === "SEND_DOCUMENTS") return `${x.kind}:${[...((p.docKeys as string[]) ?? [])].sort().join(",")}`;
  if (x.kind === "SEND_QUOTE") return `${x.kind}:${p.productId}`;
  if (x.kind === "PROPOSE_MEETING") return x.kind;
  return `${x.kind}:${x.title.ko.replace(/\s+/g, "")}`;
}

/** Drops duplicates and anything already covered by an existing suggestion or open to-do. */
export function dedupe(drafts: SuggestionDraft[], existing: Pick<AgentSuggestion, "kind" | "title" | "payload">[], openTaskTitles: string[]): SuggestionDraft[] {
  const seen = new Set(existing.map(suggestionKey));
  const tasks = new Set(openTaskTitles.map((t) => t.replace(/\s+/g, "")));
  return drafts.filter((d) => {
    const k = suggestionKey(d);
    if (seen.has(k)) return false;
    if ((d.kind === "CREATE_TASK" || d.kind === "REMIND") && tasks.has(d.title.ko.replace(/\s+/g, ""))) return false;
    seen.add(k);
    return true;
  }).slice(0, 8);
}

// ─── DEMO planner (rules) ─────────────────────────────────────────────

const DOC_WORDS: { re: RegExp; label: string }[] = [
  { re: /CPNP/i, label: "CPNP" }, { re: /CGMP|GMP/i, label: "GMP" }, { re: /ISO\s*22716/i, label: "ISO 22716" },
  { re: /MSDS|SDS/i, label: "MSDS" }, { re: /COA|성적서|분석\s*증명|certificate of analysis/i, label: "COA" },
  { re: /FDA|MoCRA/i, label: "FDA" }, { re: /비건|vegan/i, label: "Vegan" }, { re: /전성분|INCI|ingredient list/i, label: "INCI" },
  { re: /카탈로그|catalog/i, label: "catalog" },
];

/** Rule-based planner for DEMO and as a fallback: no model, only what the notes and transcript state. */
export function rulePlan(w: AgentWorld): RawProposal[] {
  const out: RawProposal[] = [];
  const buyerSegs = w.segments.filter((x) => x.speakerRole === "BUYER");
  const quoteOf = (re: RegExp) => buyerSegs.find((x) => re.test(x.sourceText) || re.test(x.translatedText));
  const cite = (seg: TranscriptSegment | undefined, ko: string, en: string) => ({ reason_ko: ko, reason_en: en, quote: seg?.sourceText ?? "", segment_ids: seg ? [seg.id] : [] });

  // Documents the buyer mentioned → registered ones are sent, the rest are reminders.
  const asked = DOC_WORDS.filter((d) => quoteOf(d.re) || w.terms.some((t) => t.field === "requiredDocuments" && d.re.test(t.value)));
  if (asked.length) {
    const keys: string[] = [];
    const missing: string[] = [];
    for (const d of asked) {
      const hit = w.docs.filter((doc) => d.re.test(doc.fileName) || d.re.test(doc.label) || (d.label === "catalog" && doc.key === "catalog"));
      if (hit.length) keys.push(...hit.map((h) => h.key)); else missing.push(d.label === "catalog" ? "카탈로그" : d.label);
    }
    const seg = asked.map((d) => quoteOf(d.re)).find(Boolean);
    out.push({ tool: "send_documents", args: {
      doc_keys: keys, missing,
      message_en: `Thank you for the meeting. As requested, please find the attached documents.`,
      message_ko: "미팅 감사합니다. 요청하신 서류를 첨부해 드립니다.",
      ...cite(seg, "바이어가 미팅에서 서류를 요청했어요.", "The buyer asked for documents in the meeting."),
    } });
  }

  // Quote: notes say a quote was requested, or the buyer asked about price.
  const priceSeg = quoteOf(/견적|가격|단가|price|quot|cost/i);
  if (w.summary.quoteRequested || priceSeg) {
    const product = w.products.find((p) => w.meeting.productIds.includes(p.id)) ?? w.products[0];
    if (product) {
      const qty = w.terms.find((t) => t.field === "quantity" && t.status !== "REJECTED")?.value.replace(/[^\d]/g, "");
      out.push({ tool: "send_quote", args: {
        product_id: product.id, quantity: qty ? Number(qty) : null, unit_price: null, incoterm: null, destination: null,
        message_en: `Please find our quotation for ${product.nameEn} below. Let us know if you have any questions.`,
        message_ko: `${product.name} 견적을 보내 드립니다. 궁금한 점은 말씀해 주세요.`,
        ...cite(priceSeg, "바이어가 가격·견적을 물어봤어요.", "The buyer asked about price or a quote."),
      } });
    }
  }

  // Samples: physical — remind, and ask for the shipping address.
  const sampleSeg = quoteOf(/샘플|sample/i);
  if (w.summary.sampleRequested || sampleSeg) {
    const why = cite(sampleSeg, "바이어가 샘플을 원했어요. 실물 발송은 직접 해 주셔야 해요.", "The buyer wants samples. Shipping must be done by you.");
    out.push({ tool: "remind", args: { title_ko: "샘플 발송 준비하기", title_en: "Prepare sample shipment", checklist_ko: ["보낼 제품과 수량 정하기", "포장·성분표 동봉", "택배(국제특송) 접수", "운송장 번호를 거래 화면에 입력"], due_in_days: 5, ...why } });
    if (!w.samples.some((x) => x.shippingAddress)) {
      out.push({ tool: "send_message", args: { title_ko: "샘플 받을 주소를 바이어에게 물어볼까요?", title_en: "Ask the buyer for the sample address?", message_en: "Thank you for your interest in our samples. Could you share the shipping address and the recipient's name and phone number?", message_ko: "샘플에 관심 가져 주셔서 감사합니다. 받으실 주소와 받는 분 성함·전화번호를 알려 주시겠어요?", ...why } });
    }
  }

  // Follow-up meeting.
  const nextSeg = w.segments.find((x) => /다음\s*미팅|추가\s*미팅|follow[- ]up|next (meeting|call)/i.test(x.sourceText));
  if (w.summary.followUpMeetingNeeded || nextSeg) {
    out.push({ tool: "propose_meeting", args: { message_en: "Thank you for today. We'd like to continue our discussion — would one of these times work for you?", message_ko: "오늘 감사했습니다. 이어서 이야기 나누고 싶은데, 아래 시간 중 괜찮으신 때가 있을까요?", duration_min: 30, ...cite(nextSeg, "다음 미팅 이야기가 나왔어요.", "A follow-up meeting came up.") } });
  }

  // Exporter's own promises from the notes → to-dos.
  for (const f of w.summary.followUps.filter((x) => x.owner === "EXPORTER")) {
    if (/샘플|견적|서류|미팅|sample|quot|document|meeting/i.test(f.text.ko + f.text.en)) continue; // covered above
    out.push({ tool: "create_task", args: { title_ko: f.text.ko, title_en: f.text.en, due_in_days: 3, reason_ko: "회의록에 우리가 하기로 한 일로 적혀 있어요.", reason_en: "The notes list this as our follow-up.", quote: "", segment_ids: [] } });
  }
  return out;
}

/** Plain-language label for each kind (cards, help, notifications). */
export const AGENT_KIND_LABELS: Record<AgentActionKind, Bi> = {
  SEND_DOCUMENTS: { ko: "자료 보내기", en: "Send files" },
  SEND_QUOTE: { ko: "견적 보내기", en: "Send quote" },
  SEND_MESSAGE: { ko: "메시지 보내기", en: "Send message" },
  PROPOSE_MEETING: { ko: "후속 미팅 제안", en: "Propose meeting" },
  CREATE_TASK: { ko: "할 일 추가", en: "To-do added" },
  REMIND: { ko: "직접 하실 일", en: "For you to do" },
};
