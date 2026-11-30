/**
 * AI profile auto-fill: shared types, allowed fields, and a sanitizer that keeps only values
 * the app understands AND that come with a quote from the source (no quote → unknown).
 * Pure module (no I/O) so DEMO, LIVE and tests share it.
 */
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, CHANNEL_LABELS, COMPANY_BUSINESS_TYPE_LABELS, COUNTRIES } from "@/config/catalog";

export type ExtractKind = "company" | "buyer";

export const COMPANY_FIELDS = [
  "name", "nameEn", "brandName", "website", "description", "descriptionEn", "productCategories", "targetCountries",
  "currentExportCountries", "targetChannels", "certifications", "businessType", "sampleAvailable", "moqNegotiable",
  "monthlyCapacityUnits", "salesTrackRecord",
] as const;
export const BUYER_FIELDS = [
  "companyName", "website", "buyerType", "description", "distributionCountries", "channels", "brandsCarried",
  "preferredCategories", "purchasesDirectly", "importTrackRecord",
] as const;
export type CompanyField = (typeof COMPANY_FIELDS)[number];
export type BuyerField = (typeof BUYER_FIELDS)[number];

/** Korean/English field pairs: one side may be an AI translation of the other (which needs a quote). */
export const TRANSLATION_PAIRS: Record<string, string> = { description: "descriptionEn", descriptionEn: "description", name: "nameEn", nameEn: "name" };
export const TRANSLATED_FIELDS = new Set(Object.keys(TRANSLATION_PAIRS));
export const TRANSLATION_EVIDENCE = "TRANSLATION";

export interface ExtractedField { field: string; value: unknown; evidence: string; translated: boolean }
export interface ExtractedProduct {
  name: string; nameEn: string; category: string | null; keyIngredients: string[]; differentiators: string[];
  volume: string | null; unitPrice: number | null; currency: string | null; moq: number | null; evidence: string;
}
export interface ExtractionResult {
  kind: ExtractKind;
  source: string;
  provider: "DEMO_SAMPLE" | "OPENAI";
  fields: ExtractedField[];
  /** Allowed fields the source did not state (left for the user). */
  unknown: string[];
  products: ExtractedProduct[];
  notes: string[];
}

const ENUMS = {
  category: new Set(Object.keys(CATEGORY_LABELS)),
  channel: new Set(Object.keys(CHANNEL_LABELS)),
  country: new Set(Object.keys(COUNTRIES)),
  buyerType: new Set(Object.keys(BUYER_TYPE_LABELS)),
  businessType: new Set(Object.keys(COMPANY_BUSINESS_TYPE_LABELS)),
};
const str = (v: unknown, max = 2000) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const list = (v: unknown, allowed?: Set<string>, upper = false) =>
  Array.isArray(v) ? [...new Set(v.map((x) => (typeof x === "string" ? (upper ? x.trim().toUpperCase() : x.trim()) : "")).filter((x) => x && (!allowed || allowed.has(x))))].slice(0, 50) : [];
const bool = (v: unknown) => (typeof v === "boolean" ? v : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

/** Normalizes one raw value for a field; returns null when unusable. */
function normalize(field: string, v: unknown): unknown {
  switch (field) {
    case "productCategories": case "preferredCategories": { const x = list(v, ENUMS.category, true); return x.length ? x : null; }
    case "targetCountries": case "currentExportCountries": case "distributionCountries": { const x = list(v, ENUMS.country, true); return x.length ? x : null; }
    case "targetChannels": case "channels": { const x = list(v, ENUMS.channel, true); return x.length ? x : null; }
    case "certifications": case "brandsCarried": { const x = list(v).map((s) => s.slice(0, 100)); return x.length ? x : null; }
    case "buyerType": { const s = str(v)?.toUpperCase(); return s && ENUMS.buyerType.has(s) ? s : null; }
    case "businessType": { const s = str(v)?.toUpperCase(); return s && ENUMS.businessType.has(s) ? s : null; }
    case "sampleAvailable": case "moqNegotiable": case "purchasesDirectly": return bool(v);
    case "monthlyCapacityUnits": { const n = num(v); return n == null ? null : Math.round(n); }
    case "website": { const s = str(v, 300); return s && /^https?:\/\/[^\s]+$/i.test(s) ? s : null; }
    case "name": case "nameEn": case "brandName": case "companyName": return str(v, 200);
    default: return str(v);
  }
}

/**
 * Keeps a field only if (a) it is allowed for the kind, (b) its value is valid for the app,
 * and (c) it has a source quote — or it is a translation of another kept field.
 */
export function sanitizeExtraction(
  kind: ExtractKind,
  raw: { values: Record<string, unknown>; evidence: Record<string, unknown>; products?: unknown[]; notes?: unknown[] },
  meta: { source: string; provider: ExtractionResult["provider"] },
): ExtractionResult {
  const allowed: readonly string[] = kind === "company" ? COMPANY_FIELDS : BUYER_FIELDS;
  const fields: ExtractedField[] = [];
  const quoted = (f: string) => { const e = str(raw.evidence?.[f], 240); return !!e && e.toUpperCase() !== TRANSLATION_EVIDENCE && normalize(f, raw.values?.[f]) != null; };
  for (const f of allowed) {
    const value = normalize(f, raw.values?.[f]);
    if (value == null) continue;
    const ev = str(raw.evidence?.[f], 240) ?? "";
    const isTranslation = ev.toUpperCase() === TRANSLATION_EVIDENCE;
    // A translation is only kept when its counterpart field was found with a real quote.
    const translated = isTranslation && TRANSLATED_FIELDS.has(f) && allowed.includes(TRANSLATION_PAIRS[f]) && quoted(TRANSLATION_PAIRS[f]);
    if (!ev || (isTranslation && !translated)) continue; // no quote → unknown
    fields.push({ field: f, value, evidence: translated ? "" : ev, translated });
  }
  const products: ExtractedProduct[] = kind === "company"
    ? (raw.products ?? []).flatMap((p) => {
        const o = (p ?? {}) as Record<string, unknown>;
        const name = str(o.name, 200);
        const evidence = str(o.evidence, 240);
        if (!name || !evidence) return [];
        const cat = str(o.category)?.toUpperCase() ?? null;
        return [{
          name, nameEn: str(o.nameEn, 200) ?? name, category: cat && ENUMS.category.has(cat) ? cat : null,
          keyIngredients: list(o.keyIngredients).slice(0, 15), differentiators: list(o.differentiators).slice(0, 10),
          volume: str(o.volume, 60), unitPrice: num(o.unitPrice), currency: str(o.currency, 3)?.toUpperCase() ?? null,
          moq: num(o.moq) == null ? null : Math.round(num(o.moq)!), evidence,
        }];
      }).slice(0, 30)
    : [];
  const kept = new Set(fields.map((x) => x.field));
  return {
    kind, source: meta.source, provider: meta.provider, fields,
    unknown: allowed.filter((f) => !kept.has(f)),
    products,
    notes: (raw.notes ?? []).map((n) => str(n, 300)).filter((n): n is string => !!n).slice(0, 10),
  };
}

/** DEMO: a fixed, clearly-labelled sample. DEMO never calls external services, so nothing is really analysed. */
export function demoSampleExtraction(kind: ExtractKind, source: string): ExtractionResult {
  const company = {
    values: {
      brandName: "SAMPLE BRAND", description: "병풀 추출물 기반의 민감 피부 진정 스킨케어 브랜드입니다.", descriptionEn: "A soothing skincare brand for sensitive skin built on Centella Asiatica extract.",
      productCategories: ["SKINCARE"], targetCountries: ["US", "JP"], certifications: ["CGMP", "Vegan"], businessType: "BRAND_OWNER", sampleAvailable: true,
    },
    evidence: {
      brandName: "SAMPLE BRAND (예시 표지)", description: "‘민감 피부를 위한 병풀 진정 라인’ (예시)", descriptionEn: TRANSLATION_EVIDENCE,
      productCategories: "‘스킨케어 라인업’ (예시)", targetCountries: "‘미국·일본 진출 준비’ (예시)", certifications: "‘CGMP 인증, 비건 인증’ (예시)", businessType: "‘자사 브랜드 운영’ (예시)", sampleAvailable: "‘샘플 제공 가능’ (예시)",
    },
    products: [{ name: "시카 진정 크림", nameEn: "Cica Calming Cream", category: "SKINCARE", keyIngredients: ["Centella Asiatica", "Panthenol"], differentiators: ["Fragrance-free"], volume: "50ml", unitPrice: null, currency: null, moq: 1000, evidence: "‘시카 진정 크림 50ml, MOQ 1,000개’ (예시)" }],
  };
  const buyer = {
    values: { description: "A distributor of Korean skincare to drugstores (sample).", channels: ["DRUGSTORE"], preferredCategories: ["SKINCARE"], brandsCarried: ["Sample Brand A"], buyerType: "DISTRIBUTOR" },
    evidence: { description: "“We distribute K-beauty to drugstores” (sample)", channels: "“drugstore chains” (sample)", preferredCategories: "“skincare focus” (sample)", brandsCarried: "“Brands: Sample Brand A” (sample)", buyerType: "“distributor” (sample)" },
  };
  const r = sanitizeExtraction(kind, kind === "company" ? company : buyer, { source, provider: "DEMO_SAMPLE" });
  return { ...r, notes: ["DEMO: 실제 분석이 아닌 예시 결과입니다. LIVE에서는 올린 자료를 AI가 읽어 채웁니다. / Sample only — LIVE reads your actual file or page."] };
}
