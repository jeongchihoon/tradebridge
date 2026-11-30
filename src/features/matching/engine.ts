/**
 * Rule-based buyer ↔ exporter matching. Pure functions, no I/O.
 *
 * Rules:
 *  1. Hard requirements (buyer.mustHave) are checked BEFORE scoring. A failure makes the
 *     pair ineligible (still shown with reasons, never silently hidden).
 *  2. Missing data is NOT a mismatch: it scores 0 for that component, is labelled "missing",
 *     and reduces `coverage` (share of total weight that could actually be evaluated).
 *  3. New buyers without request history get no invented response rate.
 */
import { APPROX_USD_RATE, DEFAULT_MATCHING_WEIGHTS } from "@/config/matching";
import type { Buyer, Company, MatchReason, MatchingWeights, Product } from "@/types/domain";

export type ComponentKey = keyof MatchingWeights;

export interface ComponentResult {
  key: ComponentKey;
  weight: number;
  points: number;
  /** 0..1 share of this component that could be evaluated (missing data lowers it). */
  share: number;
}

export interface MatchResult {
  buyerId: string;
  companyId: string;
  productId: string | null;
  eligible: boolean;
  score: number;
  coverage: number;
  components: ComponentResult[];
  reasons: MatchReason[];
  hardFailures: MatchReason[];
}

const r = (code: string, kind: MatchReason["kind"], ko: string, en: string): MatchReason => ({ code, kind, label: { ko, en } });

export function normalizeWeights(w: MatchingWeights = DEFAULT_MATCHING_WEIGHTS): MatchingWeights {
  const vals = Object.values(w).map((v) => Math.max(0, Number(v) || 0));
  const sum = vals.reduce((a, b) => a + b, 0);
  if (sum === 0) return { ...DEFAULT_MATCHING_WEIGHTS };
  const k = 100 / sum;
  return Object.fromEntries(Object.entries(w).map(([key, v]) => [key, Math.max(0, Number(v) || 0) * k])) as unknown as MatchingWeights;
}

const toUsd = (amount: number, currency: string) => amount * (APPROX_USD_RATE[currency] ?? 1);
const lower = (a: string[]) => a.map((s) => s.toLowerCase());
const intersects = (a: string[], b: string[]) => { const s = new Set(lower(b)); return lower(a).some((x) => s.has(x)); };

export function checkHardRequirements(buyer: Buyer, company: Company, product: Product | null): MatchReason[] {
  const fails: MatchReason[] = [];
  const certs = lower([...(product?.certifications ?? []), ...company.certifications]);
  for (const c of buyer.mustHave.certifications ?? []) {
    if (!certs.includes(c.toLowerCase())) fails.push(r(`HARD_CERT_${c}`, "mismatch", `필수 인증 미보유: ${c}`, `Required certification missing: ${c}`));
  }
  if (product && buyer.mustHave.maxMoq != null && product.moq > buyer.mustHave.maxMoq) {
    fails.push(r("HARD_MOQ", "mismatch", `MOQ ${product.moq}개가 바이어 최대 허용치(${buyer.mustHave.maxMoq}개) 초과`, `MOQ ${product.moq} exceeds buyer's maximum (${buyer.mustHave.maxMoq})`));
  }
  if (product && buyer.mustHave.sampleRequired && !product.sampleAvailable) {
    fails.push(r("HARD_SAMPLE", "mismatch", "바이어가 샘플 제공을 필수로 요구", "Buyer requires samples; not available"));
  }
  return fails;
}

export function computeMatch(
  buyer: Buyer,
  company: Company,
  product: Product | null,
  weightsIn: MatchingWeights = DEFAULT_MATCHING_WEIGHTS,
): MatchResult {
  const w = normalizeWeights(weightsIn);
  const reasons: MatchReason[] = [];
  const components: ComponentResult[] = [];
  const add = (key: ComponentKey, fraction: number | null) => {
    components.push({ key, weight: w[key], points: fraction == null ? 0 : w[key] * fraction, share: fraction == null ? 0 : 1 });
  };

  // 1) Category
  const exporterCats = product ? [product.category] : company.productCategories;
  if (buyer.preferredCategories.length === 0 || exporterCats.length === 0) {
    add("category", null);
    reasons.push(r("CATEGORY_MISSING", "missing", "제품군 정보 없음", "Category preference not provided"));
  } else if (intersects(exporterCats, buyer.preferredCategories)) {
    add("category", 1);
    reasons.push(r("CATEGORY_MATCH", "match", "희망 제품군 일치", "Sources this product category"));
  } else {
    add("category", 0);
    reasons.push(r("CATEGORY_MISMATCH", "mismatch", "희망 제품군 불일치", "Category not in buyer's sourcing list"));
  }

  // 2) Country
  const targets = [...new Set([...(product?.targetCountries ?? []), ...company.targetCountries])];
  if (targets.length === 0) {
    add("country", null);
    reasons.push(r("COUNTRY_MISSING", "missing", "희망 수출 국가 미입력", "Target export countries not set"));
  } else if (targets.includes(buyer.country)) {
    add("country", 1);
    reasons.push(r("COUNTRY_MATCH", "match", "희망 수출 국가 일치", "Buyer is in a target export country"));
  } else if (intersects(targets, buyer.distributionCountries)) {
    add("country", 0.75);
    reasons.push(r("COUNTRY_DISTRIBUTION", "partial", "바이어 유통 지역에 희망 국가 포함", "Buyer distributes into a target country"));
  } else {
    add("country", 0);
    reasons.push(r("COUNTRY_MISMATCH", "mismatch", "희망 수출 국가 불일치", "Not in target export markets"));
  }

  // 3) Price + MOQ (each half)
  let priceFrac: number | null = null;
  const { min: pMin, max: pMax, currency: pCur } = buyer.priceRange;
  if (!product || product.unitPrice == null || (pMin == null && pMax == null)) {
    reasons.push(product && product.unitPrice == null
      ? r("PRICE_NEGOTIABLE", "check", "공급가 협의 필요 – 가격 확인 필요", "Price on request – needs confirmation")
      : r("PRICE_MISSING", "missing", "가격 비교 정보 부족", "Not enough price data to compare"));
  } else {
    const price = toUsd(product.unitPrice, product.currency);
    const lo = pMin != null ? toUsd(pMin, pCur) : -Infinity;
    const hi = pMax != null ? toUsd(pMax, pCur) : Infinity;
    if (price >= lo && price <= hi) { priceFrac = 1; reasons.push(r("PRICE_FIT", "match", "희망 가격대 충족", "Within target price range")); }
    else if (price >= lo * 0.85 && price <= hi * 1.15) { priceFrac = 0.5; reasons.push(r("PRICE_NEAR", "partial", "희망 가격대 근접 (±15%)", "Close to target price range (±15%)")); }
    else { priceFrac = 0; reasons.push(r("PRICE_OUT", "mismatch", "희망 가격대 벗어남", "Outside target price range")); }
  }
  let moqFrac: number | null = null;
  if (!product || buyer.moqRange.max == null) {
    reasons.push(r("MOQ_MISSING", "missing", "MOQ 비교 정보 부족", "Not enough MOQ data to compare"));
  } else if (product.moq <= buyer.moqRange.max) {
    moqFrac = 1; reasons.push(r("MOQ_FIT", "match", "MOQ 조건 충족", "MOQ fits buyer's range"));
  } else if (product.moq <= buyer.moqRange.max * 1.5) {
    moqFrac = 0.5; reasons.push(r("MOQ_NEAR", "partial", "MOQ 소폭 초과 – 협의 가능성", "MOQ slightly above range – negotiable"));
  } else {
    moqFrac = 0; reasons.push(r("MOQ_OUT", "mismatch", "MOQ 조건 불충족", "MOQ above buyer's range"));
  }
  if (priceFrac == null && moqFrac == null) add("priceMoq", null);
  else {
    // Only evaluated halves count toward coverage.
    const evaluatedShare = (priceFrac != null ? 0.5 : 0) + (moqFrac != null ? 0.5 : 0);
    const points = ((priceFrac ?? 0) * 0.5 + (moqFrac ?? 0) * 0.5) * w.priceMoq;
    components.push({ key: "priceMoq", weight: w.priceMoq, points, share: evaluatedShare });
  }

  // 4) Channel
  if (company.targetChannels.length === 0 || buyer.channels.length === 0) {
    add("channel", null);
    reasons.push(r("CHANNEL_MISSING", "missing", "유통채널 정보 없음", "Channel data missing"));
  } else if (intersects(company.targetChannels, buyer.channels)) {
    add("channel", 1);
    reasons.push(r("CHANNEL_MATCH", "match", "희망 유통채널 일치", "Channel fit"));
  } else {
    add("channel", 0);
    reasons.push(r("CHANNEL_MISMATCH", "mismatch", "유통채널 불일치", "Different sales channels"));
  }

  // 5) Engagement (real history only)
  const s = buyer.stats;
  if (s.requestsReceived === 0) {
    add("engagement", null);
    reasons.push(r("ENGAGEMENT_NEW", "missing", "응답 이력 없음 (신규 바이어)", "No response history yet (new buyer)"));
  } else {
    const responseRate = Math.min(1, s.responded / s.requestsReceived);
    const attended = s.meetingsHeld + s.noShows;
    const attendance = attended > 0 ? s.meetingsHeld / attended : responseRate;
    add("engagement", 0.7 * responseRate + 0.3 * attendance);
    reasons.push(responseRate >= 0.7
      ? r("ENGAGEMENT_HIGH", "match", `응답률 ${Math.round(responseRate * 100)}% (${s.responded}/${s.requestsReceived})`, `Response rate ${Math.round(responseRate * 100)}% (${s.responded}/${s.requestsReceived})`)
      : r("ENGAGEMENT_LOW", "partial", `응답률 ${Math.round(responseRate * 100)}% (${s.responded}/${s.requestsReceived})`, `Response rate ${Math.round(responseRate * 100)}% (${s.responded}/${s.requestsReceived})`));
  }

  // 6) Soft certification requirements
  const have = lower([...(product?.certifications ?? []), ...company.certifications]);
  const req = buyer.requiredCertifications;
  if (req.length === 0) {
    add("certification", 1);
    reasons.push(r("CERT_NONE_REQUIRED", "match", "추가 요구 인증 없음", "No extra certifications required"));
  } else if (have.length === 0) {
    add("certification", null);
    reasons.push(r("CERT_CHECK", "check", "요구 인증 추가 확인 필요", "Certifications need to be confirmed"));
  } else {
    const ok = req.filter((c) => have.includes(c.toLowerCase()));
    add("certification", ok.length / req.length);
    const missing = req.filter((c) => !have.includes(c.toLowerCase()));
    reasons.push(missing.length === 0
      ? r("CERT_FIT", "match", "요구 인증 보유", "Has required certifications")
      : r("CERT_PARTIAL", "check", `요구 인증 추가 확인 필요: ${missing.join(", ")}`, `Check certifications: ${missing.join(", ")}`));
  }

  const hardFailures = checkHardRequirements(buyer, company, product);
  const score = Math.round(components.reduce((a, c) => a + c.points, 0));
  const evaluatedWeight = components.reduce((a, c) => a + c.weight * c.share, 0);
  return {
    buyerId: buyer.id,
    companyId: company.id,
    productId: product?.id ?? null,
    eligible: hardFailures.length === 0,
    score: Math.min(score, 100),
    coverage: Math.round(evaluatedWeight) / 100,
    components,
    reasons,
    hardFailures,
  };
}

/** Best match across a company's products (or company-level if no products). */
export function bestMatchForCompany(buyer: Buyer, company: Company, products: Product[], weights?: MatchingWeights): MatchResult {
  const candidates = products.length ? products.map((p) => computeMatch(buyer, company, p, weights)) : [computeMatch(buyer, company, null, weights)];
  return candidates.sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score)[0];
}

export function rankBuyers(buyers: Buyer[], company: Company, products: Product[], weights?: MatchingWeights): MatchResult[] {
  return buyers
    .map((b) => bestMatchForCompany(b, company, products, weights))
    .sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score);
}
