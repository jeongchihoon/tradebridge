/**
 * Deterministic meeting summary built ONLY from transcript text and extracted candidates.
 * It never invents prices, quantities or agreements: every item links to source segment ids.
 */
import { TRADE_TERM_LABELS } from "@/config/catalog";
import type { ExtractedTradeTerm, MeetingSummary, SummaryItem, TradeTermField, TranscriptSegment } from "@/types/domain";

export type SummaryDraft = Omit<MeetingSummary, "id" | "meetingId" | "createdAt" | "updatedAt" | "status" | "approvedBy">;

const bi = (s: TranscriptSegment): { ko: string; en: string } => {
  const translated = s.correctedText ?? s.translatedText;
  return s.sourceLang === "ko" ? { ko: s.sourceText, en: translated } : { ko: translated, en: s.sourceText };
};

const isQuestion = (s: TranscriptSegment) => /\?|까요|나요|습니까|인가요|있나요/.test(s.sourceText);
const AGREE = /(agreed|we can accept|works for us|that's fine|sounds good|합의|좋습니다|가능합니다|진행하겠습니다|동의)/i;
const INTEREST = /(interested|looking for|we need|our customers|관심|찾고|필요)/i;

/**
 * Distinct values of one term for display. Document lists from several lines merge into one list without repeats;
 * a vague "discussed" is dropped when a more specific value ("discussed (Canada)") exists.
 */
function termValues(field: TradeTermField, list: ExtractedTradeTerm[]): string[] {
  const values = [...new Set(list.map((l) => l.value))];
  if (field === "requiredDocuments") return [...new Set(values.flatMap((v) => v.split(",").map((x) => x.trim()).filter(Boolean)))];
  return values.filter((v) => !values.some((o) => o !== v && o.startsWith(`${v} (`)));
}

export function buildRuleSummary(input: {
  segments: TranscriptSegment[];
  terms: ExtractedTradeTerm[];
  participants: string[];
  productNames: string[];
  heldAt: string;
}): SummaryDraft {
  const { segments, terms } = input;
  const qa: SummaryItem[] = [];
  segments.forEach((s, i) => {
    if (!isQuestion(s)) return;
    const answer = segments.slice(i + 1).find((n) => n.speakerRole !== s.speakerRole);
    if (!answer) return;
    const q = bi(s);
    const a = bi(answer);
    qa.push({ text: { ko: `Q. ${q.ko}\nA. ${a.ko}`, en: `Q. ${q.en}\nA. ${a.en}` }, segmentIds: [s.id, answer.id] });
  });

  const buyerInterests = segments.filter((s) => s.speakerRole === "BUYER" && INTEREST.test(s.sourceText)).map((s) => ({ text: bi(s), segmentIds: [s.id] }));

  const discussedTerms: SummaryDraft["discussedTerms"] = {};
  const byField = new Map<TradeTermField, ExtractedTradeTerm[]>();
  for (const t of terms.filter((x) => x.status !== "REJECTED")) byField.set(t.field, [...(byField.get(t.field) ?? []), t]);
  for (const [field, list] of byField) {
    const values = termValues(field, list).join(field === "requiredDocuments" ? ", " : " / ");
    const label = TRADE_TERM_LABELS[field];
    discussedTerms[field] = { text: { ko: `${label.ko}: ${values}`, en: `${label.en}: ${values}` }, segmentIds: list.flatMap((l) => l.segmentIds) };
  }

  const agreedSegs = segments.filter((s) => AGREE.test(s.sourceText));
  const agreed: SummaryItem[] = terms
    .filter((t) => t.status === "CONFIRMED")
    .map((t) => ({ text: { ko: `${TRADE_TERM_LABELS[t.field].ko}: ${t.value} (양측 확인)`, en: `${TRADE_TERM_LABELS[t.field].en}: ${t.value} (confirmed by both)` }, segmentIds: t.segmentIds }));
  // One line per open term (several mentions of the same term are merged, like the discussed list).
  const openByField = new Map<TradeTermField, ExtractedTradeTerm[]>();
  for (const t of terms.filter((x) => x.status === "CANDIDATE")) openByField.set(t.field, [...(openByField.get(t.field) ?? []), t]);
  const open: SummaryItem[] = [...openByField].map(([field, list]) => {
    const v = termValues(field, list).join(field === "requiredDocuments" ? ", " : " / ");
    return { text: { ko: `${TRADE_TERM_LABELS[field].ko}: ${v} — 당사자 확인 필요`, en: `${TRADE_TERM_LABELS[field].en}: ${v} — needs confirmation` }, segmentIds: list.flatMap((l) => l.segmentIds) };
  });
  for (const s of agreedSegs) if (!agreed.length) open.push({ text: { ko: `구두 동의 표현 (확정 아님): ${bi(s).ko}`, en: `Verbal agreement (not confirmed): ${bi(s).en}` }, segmentIds: [s.id] });

  const has = (f: TradeTermField) => byField.has(f);
  const quoteMentioned = segments.some((s) => /견적|quotation|quote|proforma|PI\b/i.test(s.sourceText));
  const followMeeting = segments.some((s) => /다음\s*미팅|추가\s*미팅|follow[- ]up (meeting|call)|next (meeting|call)/i.test(s.sourceText));
  const followUps: SummaryDraft["followUps"] = [];
  if (has("sampleRequested")) followUps.push({ text: { ko: "요청된 샘플 발송", en: "Ship requested samples" }, owner: "EXPORTER", dueDate: null });
  if (quoteMentioned) followUps.push({ text: { ko: "견적서(PI) 전달", en: "Send quotation / proforma invoice" }, owner: "EXPORTER", dueDate: null });
  if (has("requiredDocuments")) { const docs = termValues("requiredDocuments", byField.get("requiredDocuments")!).join(", "); followUps.push({ text: { ko: `필요 서류 공유: ${docs}`, en: `Share documents: ${docs}` }, owner: "EXPORTER", dueDate: null }); }
  if (open.length) followUps.push({ text: { ko: "미확정 거래조건 양측 확인", en: "Confirm open trade terms with both parties" }, owner: "BUYER", dueDate: null });
  if (followMeeting) followUps.push({ text: { ko: "후속 미팅 일정 조율", en: "Schedule follow-up meeting" }, owner: "EXPORTER", dueDate: null });

  return {
    provider: "DEMO_RULES",
    participants: input.participants,
    heldAt: input.heldAt,
    products: input.productNames,
    qa,
    buyerInterests,
    discussedTerms,
    agreed,
    open,
    sampleRequested: has("sampleRequested") ? true : null,
    quoteRequested: quoteMentioned ? true : null,
    followUpMeetingNeeded: followMeeting ? true : null,
    followUps,
  };
}
