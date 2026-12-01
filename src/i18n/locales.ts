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
  if (locale === "ko") return l.ko;
  if (locale === "ja") return l.ja ?? toJa(l.en);
  return l.en;
}
