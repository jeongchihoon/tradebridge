/**
 * Terminology & trade-term verification pipeline.
 *
 * gpt-realtime-translate does NOT support custom prompts or glossaries (per OpenAI docs),
 * so domain accuracy is enforced AFTER translation by comparing source vs translated text.
 * Every finding is a CANDIDATE error for the participants to confirm, never a verdict.
 */
import type { GlossaryTerm, IssueType, Locale } from "@/types/domain";
import { detectCurrencies, detectIncoterms, extractComparisonNumbers, extractDates, extractDurations, stripDatesAndDurations, type TradeNumber } from "./numbers";

export type GlossaryEntry = Pick<GlossaryTerm, "ko" | "en" | "aliases" | "category" | "avoid">;

export interface IssueCandidate {
  type: IssueType;
  severity: "HIGH" | "MEDIUM" | "LOW";
  sourceValue: string;
  translatedValue: string;
  suggestion?: string;
  message: { ko: string; en: string };
}

export interface VerifyResult {
  issues: IssueCandidate[];
  /** Translation with known mistranslations replaced by glossary terms (null if unchanged). */
  correctedText: string | null;
}

const fmt = (n: number) => n.toLocaleString("en-US");
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const containsTerm = (text: string, term: string) =>
  // Edges are "not a letter or digit" (not \b), so terms ending in a symbol such as "SPF50+" still match before "." or a space.
  /^[\x00-\x7F]+$/.test(term) ? new RegExp(`(?<![A-Za-z0-9])${escapeRe(term)}(?![A-Za-z0-9])`, "i").test(text) : text.includes(term);

function compareNumbers(source: string, target: string, srcLang: Locale, tgtLang: Locale): IssueCandidate[] {
  const src = extractComparisonNumbers(stripDatesAndDurations(source, srcLang), srcLang);
  const tgt = extractComparisonNumbers(stripDatesAndDurations(target, tgtLang), tgtLang);
  const compatible = (a: TradeNumber, b: TradeNumber) => a.kind === b.kind || a.kind === "other" || b.kind === "other";
  const same = (a: TradeNumber, b: TradeNumber) => compatible(a, b) && Math.abs(a.value - b.value) < 1e-9;
  const missing = src.filter((s) => !tgt.some((t) => same(s, t)));
  const extra = tgt.filter((t) => !src.some((s) => same(s, t)));
  const issues: IssueCandidate[] = [];
  const usedExtra = new Set<number>();
  for (const expected of missing) {
    const v = expected.value;
    const moneyInPlaceOfQuantity = expected.kind === "quantity" && tgt.some((number) => number.kind === "money" && Math.abs(number.value - v) < 1e-9);
    if (moneyInPlaceOfQuantity) {
      issues.push({ type: "NUMBER_MISMATCH", severity: "HIGH", sourceValue: fmt(v), translatedValue: fmt(v),
        message: { ko: `원문의 수량 ${fmt(v)}이 번역에서 금액으로 표시됐습니다. 상대방과 다시 확인해 주세요.`, en: `The source quantity of ${fmt(v)} was translated as a price. Confirm it with the other person.` } });
      continue;
    }
    // Pair with the closest unmatched extra number (by order of magnitude).
    let best: number | null = null;
    let bestDist = Infinity;
    extra.forEach((candidate, i) => {
      if (usedExtra.has(i) || !compatible(expected, candidate)) return;
      const d = v === 0 || candidate.value === 0 ? Infinity : Math.abs(Math.log10(candidate.value / v));
      if (d < bestDist) { bestDist = d; best = i; }
    });
    const paired = best != null ? extra[best].value : null;
    if (best != null) usedExtra.add(best);
    const magnitude = paired != null && v > 0 ? paired / v : null;
    const digitSlip = magnitude != null && [10, 100, 0.1, 0.01].some((m) => Math.abs(magnitude - m) < 1e-9);
    issues.push({
      type: "NUMBER_MISMATCH",
      severity: "HIGH",
      sourceValue: fmt(v),
      translatedValue: paired != null ? fmt(paired) : "(missing)",
      suggestion: fmt(v),
      message: digitSlip
        ? { ko: `수치 자릿수 불일치 후보: 원문 ${fmt(v)} ↔ 번역 ${fmt(paired!)}. 재확인이 필요합니다.`, en: `Possible digit error: source ${fmt(v)} vs translation ${fmt(paired!)}. Please re-confirm.` }
        : paired != null
          ? { ko: `수치 불일치 후보: 원문 ${fmt(v)} ↔ 번역 ${fmt(paired)}`, en: `Number mismatch candidate: source ${fmt(v)} vs translation ${fmt(paired)}` }
          : { ko: `번역문에 원문 수치 ${fmt(v)}가 누락되었습니다`, en: `Number ${fmt(v)} from the source is missing in the translation` },
    });
  }
  return issues;
}

export function verifyTranslation(
  source: string,
  translated: string,
  sourceLang: Locale,
  glossary: GlossaryEntry[] = [],
): VerifyResult {
  const targetLang: Locale = sourceLang === "ko" ? "en" : "ko";
  const issues: IssueCandidate[] = [];
  if (!source.trim() || !translated.trim()) return { issues, correctedText: null };

  // Numbers inside a product's own name ("핸드크림 3종" ↔ "Hand Cream Trio") are names, not quantities to compare.
  const productNames = glossary.filter((g) => g.category === "PRODUCT").flatMap((g) => [g.ko, g.en, ...g.aliases]).filter(Boolean).sort((a, b) => b.length - a.length);
  const withoutNames = (t: string) => productNames.reduce((acc, name) => acc.split(name).join(" "), t);
  issues.push(...compareNumbers(withoutNames(source), withoutNames(translated), sourceLang, targetLang));

  // Currency
  const sc = detectCurrencies(source);
  const tc = detectCurrencies(translated);
  if (sc.length && tc.length && sc.join() !== tc.join()) {
    issues.push({ type: "CURRENCY_MISMATCH", severity: "HIGH", sourceValue: sc.join(", "), translatedValue: tc.join(", "), suggestion: sc.join(", "),
      message: { ko: `통화 불일치 후보: ${sc.join(", ")} ↔ ${tc.join(", ")}`, en: `Currency mismatch candidate: ${sc.join(", ")} vs ${tc.join(", ")}` } });
  } else if (sc.length && !tc.length) {
    issues.push({ type: "CURRENCY_MISMATCH", severity: "MEDIUM", sourceValue: sc.join(", "), translatedValue: "(missing)", suggestion: sc.join(", "),
      message: { ko: `번역문에 통화(${sc.join(", ")}) 표기가 없습니다`, en: `Currency (${sc.join(", ")}) missing in translation` } });
  }

  // Incoterms
  const si = detectIncoterms(source);
  const ti = detectIncoterms(translated);
  if (si.length && si.join() !== ti.join()) {
    issues.push({ type: "INCOTERM_MISMATCH", severity: "HIGH", sourceValue: si.join(", "), translatedValue: ti.join(", ") || "(missing)", suggestion: si.join(", "),
      message: { ko: `인코텀즈 불일치 후보: ${si.join(", ")} ↔ ${ti.join(", ") || "없음"}`, en: `Incoterm mismatch candidate: ${si.join(", ")} vs ${ti.join(", ") || "none"}` } });
  }

  // Durations (lead time units: days vs weeks)
  const sd = extractDurations(source, sourceLang);
  const td = extractDurations(translated, targetLang);
  for (const d of sd) {
    if (!td.some((t) => t.days === d.days)) {
      const near = td[0];
      issues.push({ type: "UNIT_MISMATCH", severity: "HIGH", sourceValue: d.raw, translatedValue: near?.raw ?? "(missing)",
        message: { ko: `기간 불일치 후보: 원문 "${d.raw}" ↔ 번역 "${near?.raw ?? "없음"}"`, en: `Duration mismatch candidate: "${d.raw}" vs "${near?.raw ?? "missing"}"` } });
    }
  }

  // Dates
  const sDates = extractDates(source, sourceLang);
  const tDates = extractDates(translated, targetLang);
  for (const d of sDates) {
    if (!tDates.some((t) => t.month === d.month && t.day === d.day)) {
      issues.push({ type: "DATE_MISMATCH", severity: "HIGH", sourceValue: d.raw, translatedValue: tDates[0]?.raw ?? "(missing)",
        message: { ko: `날짜 불일치 후보: "${d.raw}" ↔ "${tDates[0]?.raw ?? "없음"}"`, en: `Date mismatch candidate: "${d.raw}" vs "${tDates[0]?.raw ?? "missing"}"` } });
    }
  }

  // Glossary terms
  let corrected = translated;
  for (const term of glossary) {
    const srcForms = sourceLang === "ko" ? [term.ko, ...term.aliases] : [term.en, ...term.aliases];
    // Korean output may legitimately keep the English form (MOQ, FOB, CPNP, INCI names).
    const tgtForms = targetLang === "en" ? [term.en, ...term.aliases] : [term.ko, term.en, ...term.aliases];
    const inSource = srcForms.some((f) => f && containsTerm(source, f));
    if (!inSource) continue;
    const inTarget = tgtForms.some((f) => f && containsTerm(translated, f));
    const wanted = targetLang === "en" ? term.en : term.ko;
    const avoidHit = (term.avoid ?? []).find((a) => containsTerm(translated, a));
    if (avoidHit) {
      corrected = corrected.replace(new RegExp(escapeRe(avoidHit), "gi"), wanted);
      issues.push({ type: "TERM_MISSING", severity: "MEDIUM", sourceValue: sourceLang === "ko" ? term.ko : term.en, translatedValue: avoidHit, suggestion: wanted,
        message: { ko: `전문 용어 오역 후보: "${avoidHit}" → "${wanted}"`, en: `Terminology candidate: "${avoidHit}" should be "${wanted}"` } });
    } else if (!inTarget) {
      issues.push({ type: "TERM_MISSING", severity: "LOW", sourceValue: sourceLang === "ko" ? term.ko : term.en, translatedValue: "(not found)", suggestion: wanted,
        message: { ko: `번역문에서 용어 "${wanted}"를 찾지 못했습니다`, en: `Expected term "${wanted}" not found in translation` } });
    }
  }

  return { issues, correctedText: corrected !== translated ? corrected : null };
}
