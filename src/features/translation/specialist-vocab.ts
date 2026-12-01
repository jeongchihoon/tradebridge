/**
 * Cosmetics B2B vocabulary for the specialist translator.
 * - Translation glossary: preferred KO↔EN renderings, merged with the meeting's own glossary.
 * - ASR transcript guard: catches repeated vocabulary-list hallucinations without feeding the list to ASR.
 * Pure module — shared by the server routes and tests.
 */
import type { MeetingGlossary } from "@/types/domain";

type Term = MeetingGlossary["terms"][number];

/** Product types, ingredients, claims, trade and channel words that come up in buyer meetings. */
export const BASE_VOCAB: [ko: string, en: string][] = [
  ["세럼", "serum"], ["앰플", "ampoule"], ["에센스", "essence"], ["토너", "toner"], ["스킨", "toner"], ["로션", "lotion"], ["크림", "cream"],
  ["클렌저", "cleanser"], ["클렌징 폼", "cleansing foam"], ["클렌징 오일", "cleansing oil"], ["선크림", "sunscreen"], ["선스틱", "sun stick"],
  ["마스크팩", "sheet mask"], ["패드", "toner pad"], ["쿠션", "cushion compact"], ["립틴트", "lip tint"], ["아이크림", "eye cream"], ["미스트", "mist"],
  ["나이아신아마이드", "niacinamide"], ["병풀 추출물", "Centella Asiatica extract"], ["시카", "cica"], ["마데카소사이드", "madecassoside"],
  ["히알루론산", "hyaluronic acid"], ["세라마이드", "ceramide"], ["레티놀", "retinol"], ["펩타이드", "peptide"], ["판테놀", "panthenol"],
  ["비타민C", "vitamin C"], ["아젤라산", "azelaic acid"], ["살리실산", "salicylic acid"], ["티트리", "tea tree"], ["어성초", "houttuynia cordata"],
  ["달팽이 점액", "snail mucin"], ["프로폴리스", "propolis"], ["쌀 추출물", "rice extract"], ["녹차", "green tea"],
  ["미백", "brightening"], ["주름 개선", "anti-wrinkle"], ["진정", "soothing"], ["보습", "hydrating"], ["저자극", "hypoallergenic"], ["무향", "fragrance-free"],
  ["비건", "vegan"], ["크루얼티 프리", "cruelty-free"], ["기능성 화장품", "functional cosmetics"], ["피부 장벽", "skin barrier"], ["민감 피부", "sensitive skin"],
  ["MOQ", "MOQ"], ["최소 주문 수량", "minimum order quantity"], ["단가", "unit price"], ["공급가", "supply price"], ["견적", "quotation"], ["샘플", "sample"],
  ["납기", "lead time"], ["리드타임", "lead time"], ["선적", "shipment"], ["FOB", "FOB"], ["CIF", "CIF"], ["EXW", "EXW"], ["DDP", "DDP"], ["인코텀즈", "Incoterms"],
  ["T/T", "T/T"], ["선금", "advance payment"], ["L/C", "L/C"], ["독점 유통", "exclusive distribution"], ["총판", "master distributor"],
  ["OEM", "OEM"], ["ODM", "ODM"], ["CGMP", "CGMP"], ["ISO 22716", "ISO 22716"], ["CPNP", "CPNP"], ["FDA", "FDA"], ["MoCRA", "MoCRA"], ["할랄", "halal"],
  ["성분표", "ingredient list"], ["전성분", "full ingredient list"], ["유통기한", "shelf life"], ["용량", "volume"], ["밀리리터", "ml"],
  ["올리브영", "Olive Young"], ["쿠팡", "Coupang"], ["아마존", "Amazon"], ["세포라", "Sephora"], ["큐텐", "Qoo10"], ["쇼피", "Shopee"], ["라자다", "Lazada"],
  ["드럭스토어", "drugstore"], ["면세점", "duty-free"], ["홈쇼핑", "TV home shopping"], ["바이어", "buyer"], ["유통사", "distributor"], ["수입사", "importer"],
];

/**
 * A long comma-separated ASR prompt was copied into live transcripts as if spoken.
 * Discard only unusually long lists with repeated entries; normal speech is preserved.
 */
export function isLikelyVocabularyDump(text: string): boolean {
  const items = text.split(/[,;\n]/).map((item) => item.trim().toLocaleLowerCase()).filter(Boolean);
  if (items.length < 12) return false;
  const repeated = items.length - new Set(items).size;
  return repeated >= 3 && repeated / items.length >= 0.15;
}

/**
 * Sound-alikes the recognizer produced for real cosmetics words (observed in the 2026-11-30 live test and
 * common Korean ASR slips). The translator may repair these; anything else garbled is marked [?].
 */
export const KNOWN_MISHEARINGS: Record<string, string[]> = {
  "세럼": ["대럼", "때럼", "데럼", "떼럼", "세렴", "때려먹", "대려먹"],
  "나이아신아마이드": ["나이어마이디", "나이아신아마이디", "나이아신 마이드", "나이어신아마이드"],
  "앰플": ["엠플", "앵플", "앰풀"],
  "병풀": ["벙풀", "병플"],
  "MOQ": ["엠오큐", "에모키", "엠오케이"],
  "FOB": ["에프오비", "포브"],
  "올리브영": ["올리브 영", "올리부영"],
  "토너": ["터너", "토나"],
};

/** Translator glossary lines "ko = en", meeting terms first; known mistranslations listed to avoid. */
export function buildGlossaryText(glossary: Term[], maxLines = 160): string {
  const lines: string[] = [];
  const seen = new Set<string>();
  for (const g of glossary) {
    const k = `${g.ko}=${g.en}`.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    lines.push(`${g.ko} = ${g.en}${g.aliases?.length ? ` (also: ${g.aliases.join(", ")})` : ""}${g.avoid?.length ? ` [never: ${g.avoid.join(", ")}]` : ""}`);
  }
  for (const [ko, en] of BASE_VOCAB) {
    const k = `${ko}=${en}`.toLowerCase();
    if (!seen.has(k)) { seen.add(k); lines.push(`${ko} = ${en}`); }
  }
  const misheard = Object.entries(KNOWN_MISHEARINGS).map(([term, alts]) => `${term} ← often mis-heard as: ${alts.join(", ")}`);
  return [...lines.slice(0, maxLines), "", "Known speech-recognition slips (repair ONLY these):", ...misheard].join("\n");
}

/**
 * Context hint for the speech recognizer: ONE plain sentence, never a word list.
 * A comma-separated term list leaked into transcripts (a quiet "음..." came out as "세럼").
 * Measured 2026-12-01 on 40 cosmetics sentences with ~15 dB noise (benchmarks/term-accuracy in agent memory):
 * recognition 86% with no hint → 95% with this sentence, and no list words appeared in leak tests.
 */
export const ASR_CONTEXT_PROMPT =
  "This is a business meeting between a Korean cosmetics brand and an overseas buyer. They speak Korean or English about skincare products, ingredients, prices, MOQ and shipping terms.";

/**
 * OPENAI_SPECIALIST_ASR_PROMPT: "none" (default) sends no hint; "context" sends the sentence above.
 * Default changed 2026-12-01: in real meetings the hint made the recognizer invent whole cosmetics sentences
 * during silence ("이 보습 크림은 천연 성분으로 만들어졌습니다"). A wrong word is fixable in translation;
 * an invented sentence is not.
 */
export function asrPromptFor(mode: string | undefined): string | undefined {
  return mode === "context" ? ASR_CONTEXT_PROMPT : undefined;
}

/**
 * True when a recognized line is clearly in the other language than this speaker uses (Korean exporter ↔
 * English buyer). Such a line is the other person's voice leaking into this mic, or the recognizer guessing;
 * either way it was not said by this speaker. Mixed lines (Korean with MOQ, FOB, brand names) are kept.
 */
export function isOtherLanguage(text: string, expected: "ko" | "en"): boolean {
  const hangul = (text.match(/[\uAC00-\uD7A3\u3130-\u318F]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  if (hangul + latin < 2) return false;
  const koShare = hangul / (hangul + latin / 2.5); // ~2.5 Latin letters ≈ one Hangul syllable
  return expected === "en" ? koShare > 0.5 : koShare < 0.2;
}

/**
 * Deterministic guard after translation: an English translation must not contain Korean script
 * (except this meeting's brand/product names). The model sometimes copies an unrecognized word
 * ("뱅크르 extract"); that is shown as [?] instead so the listener knows a word was not understood.
 */
export function scrubUntranslated(translation: string, targetLang: "ko" | "en", names: string[] = []): string {
  if (targetLang !== "en") return translation;
  const keep = names.filter((n) => /[\uAC00-\uD7A3]/.test(n));
  return translation.replace(/[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3][\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3\w]*/g, (m) => (keep.some((n) => n.includes(m) || m.includes(n)) ? m : "[?]"));
}

/**
 * Text the recognizer produces when nobody is really speaking: fillers, the context hint itself,
 * and the well-known "subtitle credit" phrases speech models invent from silence or noise.
 * Ordinary short replies ("네", "Yes", "감사합니다") are kept.
 */
const PHANTOM_PATTERNS = [
  /thank(s| you)( so much)? for watching/i, /please (like and )?subscribe/i, /see you (in the )?next (video|time)/i,
  /시청해\s*주셔서\s*감사/, /구독(과|,|\s)*좋아요/, /(MBC|KBS|SBS|YTN)\s*뉴스/, /자막\s*(제공|by|:)/i, /subtitles? by/i,
  /korean cosmetics brand and an overseas buyer/i, /business meeting between a korean/i,
];
export function isLikelyPhantom(text: string): boolean {
  const t = text.trim();
  const core = t.replace(/[\s.,!?…~·'"()[\]\-]/g, "");
  if (!core) return true;
  if (/^(음+|어+|아+|으+|흠+|응+|uh+|um+|hm+|mm+|ah+|oh+|eh+)+$/i.test(core)) return true;
  // A lone "You" / "Bye" is the recognizer's typical output for a breath or a click (seen 2026-12-01).
  if (/^(you|bye|the|so|and)$/i.test(core)) return true;
  return PHANTOM_PATTERNS.some((r) => r.test(t));
}

const words = (s: string) => s.toLocaleLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
/**
 * The counterpart's microphone can pick up the translated voice their device just played (speakers, two devices
 * in one room). That audio comes back to us as "their" speech. Treat it as an echo when it matches something we
 * recently produced as a translation.
 */
export function isEchoOf(text: string, recent: string[]): boolean {
  const a = words(text);
  if (!a.length) return false;
  const joined = a.join("");
  for (const r of recent) {
    const b = words(r);
    if (!b.length) continue;
    if (joined.length >= 4 && b.join("").includes(joined)) return true;
    const set = new Set(b);
    const hit = a.filter((w) => set.has(w)).length;
    if (a.length >= 3 && hit / a.length >= 0.6) return true;
  }
  return false;
}

/**
 * Splits a translation into short pieces for speech and on-screen subtitles (each piece its own request,
 * same voice). Sentences first; a sentence longer than `max` is cut again at a comma. Very short pieces
 * are joined so the voice does not stop after every few words. One long request drifted in voice and sped up.
 */
export function speechParts(text: string, min = 30, max = 90): string[] {
  const sentences = text.split(/(?<=[.!?。？！])\s+/).map((p) => p.trim()).filter(Boolean);
  const pieces: string[] = [];
  for (const s of sentences) {
    if (s.length <= max) { pieces.push(s); continue; }
    let cur = "";
    for (const c of s.split(/(?<=[,，、])\s+/)) {
      if (cur && (cur + " " + c).length > max) { pieces.push(cur); cur = c; } else cur = cur ? `${cur} ${c}` : c;
    }
    if (cur) pieces.push(cur);
  }
  const out: string[] = [];
  for (const p of pieces) {
    if (out.length && out[out.length - 1].length < min) out[out.length - 1] += ` ${p}`;
    else out.push(p);
  }
  if (out.length > 1 && out[out.length - 1].length < min) out[out.length - 2] += ` ${out.pop()}`;
  return out.length ? out : [text];
}

/**
 * The translator may repair mis-heard words in the original, but never rewrite it. If its "corrected" original
 * shares too little with what was actually heard, the heard text is kept (a rewritten line would put words in
 * someone's mouth). Character-pair overlap, so spacing and small spelling repairs still pass.
 */
export function keepRepair(heard: string, corrected: string): string {
  const c = corrected.trim();
  if (!c) return heard;
  const pairs = (s: string) => {
    const t = s.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const m = new Map<string, number>();
    for (let i = 0; i < t.length - 1; i++) m.set(t.slice(i, i + 2), (m.get(t.slice(i, i + 2)) ?? 0) + 1);
    return { m, n: Math.max(0, t.length - 1) };
  };
  const a = pairs(heard), b = pairs(c);
  if (a.n < 2 || b.n < 2) return c;
  let common = 0;
  for (const [k, v] of a.m) common += Math.min(v, b.m.get(k) ?? 0);
  return (2 * common) / (a.n + b.n) >= 0.5 ? c : heard;
}
