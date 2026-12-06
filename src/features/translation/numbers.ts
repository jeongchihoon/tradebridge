/**
 * Number / quantity / currency parsing for Korean and English trade conversation.
 * Used by the translation verifier and the trade-term extractor.
 */

const KO_UNITS: Record<string, number> = { 십: 10, 백: 100, 천: 1000, 만: 10_000, 억: 100_000_000 };
const KO_DIGITS: Record<string, number> = { 영: 0, 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
const KO_NATIVE: Record<string, number> = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
const EN_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  hundred: 100, thousand: 1000, million: 1_000_000, billion: 1_000_000_000,
};
const KO_COUNT = /^(?:개(?!월)|병|박스|상자|세트|팩|통)/;
const EN_COUNT = /^(?:units?|bottles?|pieces?|pcs|boxes?|packs?|sets?|jars?|tubes?)\b/i;
const KO_MONEY = /^(?:(?:미국|캐나다|미)\s*)?(?:달러|원(?!료|인|칙|가|형)|유로|엔|\b(?:USD|CAD|KRW|JPY|EUR)\b)(?![어음])/i;
const EN_MONEY = /^(?:(?:us|canadian)\s+)?(?:dollars?|won|euros?|yen|USD|CAD|KRW|JPY|EUR)\b/i;
const KO_CENTS = /^센트/;
const EN_CENTS = /^cents?\b/i;
const EN_NUMBER_WORD = `(?:${Object.keys(EN_WORDS).join("|")})`;
const EN_SPOKEN = new RegExp(`\\b${EN_NUMBER_WORD}(?:(?:[ -]+and[ -]+|[ -]+)${EN_NUMBER_WORD})*\\b`, "gi");
const KO_SPOKEN = /(?<![가-힣\d])(?:다섯|여섯|일곱|여덟|아홉|[한두세네열]|[영일이삼사오육칠팔구십백천만억]+(?:\s+[영일이삼사오육칠팔구십백천만억]+)*)(?=\s*(?:개|병|박스|상자|세트|팩|통|달러|센트|유로|원(?!가)|엔|일|주|개월|달|%|퍼센트))/g;

/**
 * Parses a Korean numeral in digits, words, or both: "1만 5천" → 15000,
 * "천오백" → 1500, "2.5만" → 25000. Callers identify the numeral's boundaries.
 */
export function parseKoreanNumber(raw: string): number | null {
  const s = raw.replace(/[,\s]/g, "").replace(/[영일이삼사오육칠팔구]/g, (digit) => String(KO_DIGITS[digit]));
  const tokens = s.match(/\d+(?:\.\d+)?|[십백천만억]/g);
  if (!tokens || tokens.join("") !== s) return null;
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
const EN_NUM = /(\d[\d,]*(?:\.\d+)?)\s*(k\b|thousand\b|million\b|billion\b)?/gi;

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
      if (suf === "billion") v *= 1_000_000_000;
      if (!Number.isNaN(v)) out.push({ value: v, raw: m[0].trim(), index: m.index ?? 0 });
    }
  }
  return out;
}

function extractSpokenNumbers(text: string, lang: "ko" | "en"): NumberMention[] {
  const out: NumberMention[] = [];
  for (const match of text.matchAll(lang === "ko" ? KO_SPOKEN : EN_SPOKEN)) {
    const raw = match[0];
    if (lang === "ko") {
      // One numeral syllable joined to 일 is almost always a word, not "N days": 오일 (oil), 세일 (sale), 한일, 일일.
      if (raw.length === 1 && text[match.index + 1] === "일") continue;
      const value = KO_NATIVE[raw] ?? parseKoreanNumber(raw);
      if (value !== null) out.push({ value, raw, index: match.index });
      continue;
    }
    const words = raw.toLowerCase().split(/[ -]+/).filter((word) => word !== "and");
    const following = text.slice(match.index + raw.length).trimStart();
    if (words.length === 1 && !/^(?:days?|weeks?|months?|percent)\b|^%/i.test(following) && !EN_COUNT.test(following) && !EN_MONEY.test(following) && !EN_CENTS.test(following)) continue;
    let total = 0;
    let group = 0;
    for (const word of words) {
      const value = EN_WORDS[word];
      if (value >= 1000) { total += (group || 1) * value; group = 0; }
      else if (value === 100) group = (group || 1) * 100;
      else group += value;
    }
    out.push({ value: total + group, raw, index: match.index });
  }
  return out;
}

export interface TradeNumber extends NumberMention { kind: "quantity" | "money" | "other" }

/** Compare numbers in their trade context, including compound spoken prices. */
export function extractComparisonNumbers(text: string, lang: "ko" | "en"): TradeNumber[] {
  const digitNumbers = extractNumbers(text, lang);
  const spokenNumbers = extractSpokenNumbers(text, lang).filter((spoken) => !digitNumbers.some((digit) => (
    spoken.index < digit.index + digit.raw.length && digit.index < spoken.index + spoken.raw.length
  )));
  const numbers = [...digitNumbers, ...spokenNumbers].sort((a, b) => a.index - b.index);
  const out: TradeNumber[] = [];
  for (let i = 0; i < numbers.length; i++) {
    const number = numbers[i];
    const end = number.index + number.raw.length;
    const before = text.slice(0, number.index);
    const after = text.slice(end).trimStart();
    const money = after.match(lang === "ko" ? KO_MONEY : EN_MONEY)?.[0];
    const cents = after.match(lang === "ko" ? KO_CENTS : EN_CENTS)?.[0];
    const quantity = (lang === "ko" ? KO_COUNT : EN_COUNT).test(after);
    if (lang === "ko" && number.raw === "한" && /^개\s*(?:당|가격)/.test(after)) continue;
    if (cents) { out.push({ ...number, value: number.value / 100, kind: "money" }); continue; }
    if (money || /(?:[$€¥₩]|\b(?:USD|CAD|KRW|JPY|EUR))\s*$/i.test(before)) {
      const next = numbers[i + 1];
      const moneyEnd = money ? text.indexOf(money, end) + money.length : end;
      const nextCents = next && text.slice(next.index + next.raw.length).trimStart().match(lang === "ko" ? KO_CENTS : EN_CENTS)?.[0];
      if (money && next && nextCents && /^\s*(?:and\s+)?$/i.test(text.slice(moneyEnd, next.index))) {
        out.push({ ...number, value: number.value + next.value / 100, raw: text.slice(number.index, text.indexOf(nextCents, next.index + next.raw.length) + nextCents.length), kind: "money" });
        i++;
        continue;
      }
      out.push({ ...number, kind: "money" });
    } else out.push({ ...number, kind: quantity ? "quantity" : "other" });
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
  for (const { raw, value, index } of extractSpokenNumbers(text, lang)) {
    const unitMatch = text.slice(index + raw.length).match(lang === "ko" ? /^\s*(일|주|개월|달(?!러))(?!(?:\s*일|\s*월))/ : /^\s*(days?|weeks?|months?)\b/i);
    if (!unitMatch) continue;
    const unit = /주|week/i.test(unitMatch[1]) ? "week" : /개월|달|month/i.test(unitMatch[1]) ? "month" : "day";
    out.push({ days: value * (unit === "week" ? 7 : unit === "month" ? 30 : 1), raw: raw + unitMatch[0], unit });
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
