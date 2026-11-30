/**
 * Number / quantity / currency parsing for Korean and English trade conversation.
 * Used by the translation verifier and the trade-term extractor.
 */

const KO_UNITS: Record<string, number> = { 십: 10, 백: 100, 천: 1000, 만: 10_000, 억: 100_000_000 };

/**
 * Parses Korean mixed numerals with Arabic digits: "1만 5천" → 15000, "5백만" → 5,000,000,
 * "2.5만" → 25000, "1,500" → 1500. Bare unit words ("천연", "만나서") are never numbers.
 */
export function parseKoreanNumber(raw: string): number | null {
  const s = raw.replace(/[,\s]/g, "");
  const tokens = s.match(/\d+(?:\.\d+)?|[십백천만억]/g);
  if (!tokens || !/\d/.test(s)) return null;
  let total = 0;
  let section = 0;
  let cur: number | null = null;
  for (const t of tokens) {
    if (/\d/.test(t)) cur = Number(t);
    else if (t === "만" || t === "억") {
      section += cur ?? 0;
      total += (section || 1) * KO_UNITS[t];
      section = 0;
      cur = null;
    } else {
      section += (cur ?? 1) * KO_UNITS[t];
      cur = null;
    }
  }
  return total + section + (cur ?? 0);
}

export interface NumberMention { value: number; raw: string; index: number }

const KO_NUM = /\d[\d,]*(?:\.\d+)?(?:\s*[십백천만억]+(?:\s*\d[\d,]*(?:\.\d+)?)?)*/g;
const EN_NUM = /(\d[\d,]*(?:\.\d+)?)\s*(k\b|thousand|million)?/gi;

export function extractNumbers(text: string, lang: "ko" | "en"): NumberMention[] {
  const out: NumberMention[] = [];
  if (lang === "ko") {
    for (const m of text.matchAll(KO_NUM)) {
      const v = parseKoreanNumber(m[0]);
      if (v != null) out.push({ value: v, raw: m[0].trim(), index: m.index ?? 0 });
    }
  } else {
    for (const m of text.matchAll(EN_NUM)) {
      let v = Number(m[1].replace(/,/g, ""));
      const suf = m[2]?.toLowerCase();
      if (suf === "k" || suf === "thousand") v *= 1000;
      if (suf === "million") v *= 1_000_000;
      if (!Number.isNaN(v)) out.push({ value: v, raw: m[0].trim(), index: m.index ?? 0 });
    }
  }
  return out;
}

export type CurrencyCode = "USD" | "KRW" | "JPY" | "EUR" | "CAD" | "AED" | "VND";
const CURRENCY_PATTERNS: [CurrencyCode, RegExp][] = [
  ["CAD", /\bCAD\b|캐나다\s*달러|canadian dollars?/i],
  ["USD", /\$|\bUSD\b|미\s*달러|(?<!캐나다\s*)달러|\bdollars?\b|US dollars?/i],
  ["KRW", /\bKRW\b|₩|\d\s*원(?![가-힣])|\bwon\b/i],
  ["JPY", /\bJPY\b|¥|엔화|\byen\b/i],
  ["EUR", /\bEUR\b|€|유로|\beuros?\b/i],
  ["AED", /\bAED\b|디르함|dirhams?/i],
  ["VND", /\bVND\b|동화|\bdong\b/i],
];

export function detectCurrencies(text: string): CurrencyCode[] {
  const found = CURRENCY_PATTERNS.filter(([, re]) => re.test(text)).map(([c]) => c);
  // "Canadian dollars" also matches the generic dollar pattern; prefer CAD.
  return found.includes("CAD") ? found.filter((c) => c !== "USD") : found;
}

const INCOTERMS = ["EXW", "FOB", "CIF", "DDP", "DAP", "CFR", "FCA", "CPT"];
const KO_INCOTERM: Record<string, string> = { 본선인도: "FOB", 공장인도: "EXW", 운임보험료포함: "CIF", 관세지급인도: "DDP" };

export function detectIncoterms(text: string): string[] {
  const found = new Set<string>();
  for (const t of INCOTERMS) if (new RegExp(`\\b${t}\\b`, "i").test(text)) found.add(t);
  for (const [k, v] of Object.entries(KO_INCOTERM)) if (text.includes(k)) found.add(v);
  return [...found].sort();
}

export interface DurationMention { days: number; raw: string; unit: "day" | "week" | "month" }
export function extractDurations(text: string, lang: "ko" | "en"): DurationMention[] {
  const out: DurationMention[] = [];
  const re = lang === "ko" ? /(?<![\d.,])(\d+)\s*(일|주|개월|달(?!러))(?!\s*(?:월|일))/g : /(?<![\d.,])(\d+)\s*(days?|weeks?|months?)\b/gi;
  for (const m of text.matchAll(re)) {
    const n = Number(m[1]);
    const u = m[2].toLowerCase();
    const unit: DurationMention["unit"] = /주|week/.test(u) ? "week" : /개월|달|month/.test(u) ? "month" : "day";
    // Korean "15일" right after "월" is a date, handled elsewhere.
    if (lang === "ko" && unit === "day" && /월\s*$/.test(text.slice(0, m.index ?? 0))) continue;
    out.push({ days: n * (unit === "week" ? 7 : unit === "month" ? 30 : 1), raw: m[0], unit });
  }
  return out;
}

const EN_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export interface DateMention { month: number; day: number; raw: string }
export function extractDates(text: string, lang: "ko" | "en"): DateMention[] {
  const out: DateMention[] = [];
  if (lang === "ko") {
    for (const m of text.matchAll(/(\d{1,2})월\s*(\d{1,2})일/g)) out.push({ month: Number(m[1]), day: Number(m[2]), raw: m[0] });
  } else {
    for (const m of text.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/gi)) {
      out.push({ month: EN_MONTHS.indexOf(m[1].toLowerCase()) + 1, day: Number(m[2]), raw: m[0] });
    }
    for (const m of text.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/gi)) {
      out.push({ month: EN_MONTHS.indexOf(m[2].toLowerCase()) + 1, day: Number(m[1]), raw: m[0] });
    }
  }
  return out;
}

/** Removes date and duration substrings so that plain number comparison doesn't double count. */
export function stripDatesAndDurations(text: string, lang: "ko" | "en") {
  let t = text;
  for (const d of extractDates(text, lang)) t = t.replace(d.raw, " ");
  for (const d of extractDurations(t, lang)) t = t.replace(d.raw, " ");
  return t;
}
