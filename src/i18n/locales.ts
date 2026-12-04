/**
 * Screen languages. Data stays Korean/English (`Locale` in types/domain.ts); Japanese is a screen
 * language for buyers, built from the English text via the dictionary in ./ja.ts.
 * Client-safe (no server imports).
 */
import { JA, JA_PATTERNS } from "./ja";

export const UI_LOCALES = ["ko", "en", "ja"] as const;
export type UiLocale = (typeof UI_LOCALES)[number];
export const isUiLocale = (v: unknown): v is UiLocale => typeof v === "string" && (UI_LOCALES as readonly string[]).includes(v);

/** Text in both data languages, optionally with Japanese written at the call site. */
export type Localized = { ko: string; en: string; ja?: string };

/** BCP 47 tag for Intl date/number formatting. */
export const intlLocale = (locale: string) => (locale === "ko" ? "ko-KR" : locale === "ja" ? "ja-JP" : "en-US");

const escape = (s: string) => s.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
const PATTERNS = JA_PATTERNS.map(([en, ja]) => ({
  re: new RegExp("^" + escape(en).replace(/\{(\d)\}/g, "(.+?)") + "$"),
  order: [...en.matchAll(/\{(\d)\}/g)].map((m) => Number(m[1])),
  ja,
}));

/** Japanese for an English UI string, or the English itself if there is none. */
export function toJa(en: string): string {
  const hit = JA[en];
  if (hit !== undefined) return hit;
  for (const p of PATTERNS) {
    const m = p.re.exec(en);
    if (!m) continue;
    const vals: string[] = [];
    p.order.forEach((idx, i) => { vals[idx] = m[i + 1]; });
    return p.ja.replace(/\{(\d)\}/g, (_, i) => { const v = vals[Number(i)] ?? ""; return JA[v] ?? v; });
  }
  return en;
}

/** Pick the text for the screen language. Japanese falls back to the dictionary, then English. */
export function localize(l: Localized, locale: string): string {
  if (locale === "ko") return typeset(l.ko, "ko");
  if (locale === "ja") return l.ja ?? toJa(l.en);
  return typeset(l.en, "en");
}

const NBSP = "\u00A0";
/**
 * Line-break care for sentences (user directive 2026-12-04): a line must never end on a word that belongs to the next one.
 * Korean: dependent nouns stay with the word after them ("할 수 있습니다", "볼 것을"), so "수" never sits alone at a line end.
 * Korean and English: a sentence's last word is joined to the one before it, so no line holds a single word.
 * Only sentences (text ending in . ? ! or …) are touched; names, labels and values are left as they are.
 * CSS `text-wrap: pretty` (globals.css) does the rest where the browser supports it.
 */
export function typeset(text: string, lang: "ko" | "en"): string {
  if (!/[.?!…)]$/.test(text) || text.length < 24) return text;
  let t = text;
  if (lang === "ko") t = t.replace(/(^|\s)(수|것|줄|뿐|때문|만큼|대로) (?=\S)/g, `$1$2${NBSP}`);
  // Join the last word of each sentence to the word before it.
  return t.replace(/ (\S{1,14}[.?!…)]+)(?=\s|$)/g, `${NBSP}$1`);
}
