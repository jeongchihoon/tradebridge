/**
 * Rule-based buyer ↔ exporter matching. Pure functions, no I/O.
 *
 * Rules:
 *  1. Hard requirements (buyer.mustHave) are checked BEFORE scoring. A failure makes the
 *     pair ineligible (still shown with reasons, never silently hidden).
 *  2. Missing data is NOT a mismatch: it scores 0 for that component, is labelled "missing",
 *     and reduces `coverage` (share of total weight that could actually be evaluated).
 *  3. New buyers without request history get no invented response rate.
 *  4. Clear conflicts (e.g. every buyer market is under the exporter's existing exclusive
 *     distribution) are hard failures; conditions the exporter marked negotiable become
 *     "check" (needs negotiation) instead of mismatches.
 *  5. The buyer's CURRENT demand (buyer_demands, ACTIVE) is matched separately from the
 *     profile; stale demand (not re-confirmed for STALE_DEMAND_DAYS) is flagged for follow-up.
 */
import { APPROX_USD_RATE, DEFAULT_MATCHING_WEIGHTS } from "@/config/matching";
import type { Buyer, BuyerDemand, Company, MatchReason, MatchingWeights, Product } from "@/types/domain";
import { orderQuantityFit } from "./order-quantity";

/** Demand not re-confirmed for this long is shown as "needs follow-up". */
export const STALE_DEMAND_DAYS = 90;

/** Extra inputs that are not part of the profiles themselves. */
export interface MatchContext {
  /** ACTIVE/PAUSED/CLOSED demands of the buyer being scored (others are ignored). */
  demands?: BuyerDemand[];
  now?: Date;
}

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

/** Countries the buyer actually sells in. */
export const buyerMarkets = (buyer: Buyer) => [...new Set([buyer.country, ...buyer.distributionCountries])];

export function checkHardRequirements(buyer: Buyer, company: Company, product: Product | null, demand: BuyerDemand | null = null): MatchReason[] {
  const fails: MatchReason[] = [];
  const exclusive = new Set((company.exclusiveTerritories ?? []).map((t) => t.country));
  const markets = buyerMarkets(buyer);
  if (exclusive.size > 0 && markets.length > 0 && markets.every((c) => exclusive.has(c))) {
    fails.push(r("HARD_EXCLUSIVE", "mismatch", `바이어 판매 국가(${markets.join(", ")})가 모두 기존 독점 유통 지역`, `All buyer markets (${markets.join(", ")}) are under an existing exclusive distribution`));
  }
  const certs = lower([...(product?.certifications ?? []), ...company.certifications]);
  for (const c of buyer.mustHave.certifications ?? []) {
    if (!certs.includes(c.toLowerCase())) fails.push(r(`HARD_CERT_${c}`, "mismatch", `필수 인증 미보유: ${c}`, `Required certification missing: ${c}`));
  }
  if (product && demand?.orderPurpose === "TRIAL" && orderQuantityFit(product, demand) === "exclude") {
    fails.push(r("HARD_TRIAL", "mismatch", "소량 시험 주문 조건이 명확히 맞지 않음", "Trial order conditions clearly do not fit"));
  }
  if (product && demand?.orderPurpose === "SAMPLE" && !product.sampleAvailable) {
    fails.push(r("HARD_SAMPLE", "mismatch", "샘플 제공 불가", "Samples unavailable"));
  }
  if (product && demand?.orderPurpose !== "SAMPLE" && demand?.orderPurpose !== "TRIAL" && buyer.mustHave.maxMoq != null && product.moq > buyer.mustHave.maxMoq && company.moqNegotiable !== true) {
    fails.push(r("HARD_MOQ", "mismatch", `MOQ ${product.moq}개가 바이어 최대 허용치(${buyer.mustHave.maxMoq}개) 초과`, `MOQ ${product.moq} exceeds buyer's maximum (${buyer.mustHave.maxMoq})`));
  }
  const samples = product ? product.sampleAvailable : company.sampleAvailable;
  if (demand?.orderPurpose !== "TRIAL" && buyer.mustHave.sampleRequired && samples === false && !fails.some((f) => f.code === "HARD_SAMPLE")) {
    fails.push(r("HARD_SAMPLE", "mismatch", "바이어가 샘플 제공을 필수로 요구", "Buyer requires samples; not available"));
  }
  return fails;
}

export function computeMatch(
  buyer: Buyer,
  company: Company,
  product: Product | null,
  weightsIn: MatchingWeights = DEFAULT_MATCHING_WEIGHTS,
  context: MatchContext = {},
): MatchResult {
  const w = normalizeWeights(weightsIn);
  const reasons: MatchReason[] = [];
  const now = context.now ?? new Date();
  // Current demand: the ACTIVE demand that best fits this exporter's categories (if any).
  const exporterCatsForDemand = product ? [product.category] : company.productCategories;
  const active = (context.demands ?? []).filter((d) => d.buyerId === buyer.id && d.status === "ACTIVE");
  const demand = active.find((d) => d.categories.length === 0 || intersects(d.categories, exporterCatsForDemand)) ?? null;
  // A matched demand's own price / quantity take precedence over the profile's general ranges.
  const priceRange = demand && (demand.priceRange.min != null || demand.priceRange.max != null) ? demand.priceRange : buyer.priceRange;
  const qtyMax = demand && !demand.quantityUndecided && demand.quantity.max != null ? demand.quantity.max : buyer.moqRange.max;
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
  const { min: pMin, max: pMax, currency: pCur } = priceRange;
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
    else if (product.priceNegotiable) { priceFrac = 0.5; reasons.push(r("PRICE_NEGOTIATE", "check", "희망 가격대 밖이지만 공급가 협의 가능", "Outside target price, but the brand will negotiate")); }
    else { priceFrac = 0; reasons.push(r("PRICE_OUT", "mismatch", "희망 가격대 벗어남", "Outside target price range")); }
  }
  let moqFrac: number | null = null;
  if (product && demand?.orderPurpose === "SAMPLE") {
    moqFrac = product.sampleAvailable ? 1 : 0;
    reasons.push(r("SAMPLE_SEPARATE", product.sampleAvailable ? "match" : "mismatch", "샘플은 일반 주문 최소 수량과 별도로 확인", "Samples checked separately from regular minimum order"));
  } else if (product && demand?.orderPurpose === "TRIAL") {
    const fit = orderQuantityFit(product, demand);
    moqFrac = fit === "fit" ? 1 : fit === "check" ? 0.5 : 0;
    reasons.push(r("TRIAL_SUPPLY", fit === "fit" ? "match" : fit === "check" ? "check" : "mismatch", fit === "fit" ? "소량 시험 주문 수량이 맞음" : fit === "check" ? "소량 시험 주문 수량·조건 협의 필요" : "소량 시험 주문 조건 불일치", fit === "fit" ? "Trial order quantity fits" : fit === "check" ? "Check trial order quantity and terms" : "Trial order conditions do not fit"));
  } else if (!product || qtyMax == null) {
    reasons.push(demand?.quantityUndecided
      ? r("MOQ_QTY_UNDECIDED", "check", "바이어 예상 주문량 미정 – 미팅에서 확인", "Buyer's order quantity not decided – confirm in meeting")
      : r("MOQ_MISSING", "missing", "MOQ 비교 정보 부족", "Not enough MOQ data to compare"));
  } else if (product.moq <= qtyMax) {
    moqFrac = 1; reasons.push(r("MOQ_FIT", "match", "MOQ 조건 충족", "MOQ fits buyer's range"));
  } else if (company.moqNegotiable === true) {
    moqFrac = 0.5; reasons.push(r("MOQ_NEGOTIATE", "check", `MOQ ${product.moq}개는 바이어 예상(${qtyMax}개)보다 많지만 협의 가능`, `MOQ ${product.moq} is above the buyer's ${qtyMax}, but the brand will negotiate`));
  } else if (product.moq <= qtyMax * 1.5) {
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

  // 7) Reason-only checks (not scored): demand, exclusivity overlap, registration, buyer type.
  if (active.length === 0) {
    reasons.push(r("DEMAND_NONE", "missing", "현재 구매 수요 미등록", "No current sourcing demand registered"));
  } else if (!demand) {
    reasons.push(r("DEMAND_OTHER", "partial", "현재 구매 수요는 다른 제품군", "Current demand is for other categories"));
  } else {
    const ageDays = Math.floor((now.getTime() - new Date(demand.lastConfirmedAt).getTime()) / 86_400_000);
    reasons.push(ageDays > STALE_DEMAND_DAYS
      ? r("DEMAND_STALE", "check", `구매 수요 '${demand.title}'는 ${ageDays}일 전에 확인됐습니다. 다시 확인이 필요합니다`, `Demand '${demand.title}' was last confirmed ${ageDays} days ago. Check it again`)
      : r("DEMAND_MATCH", "match", `현재 구매 수요 일치: ${demand.title}`, `Matches current demand: ${demand.title}`));
  }
  const exclusive = (company.exclusiveTerritories ?? []).map((t) => t.country);
  const markets = buyerMarkets(buyer);
  const overlap = markets.filter((c) => exclusive.includes(c));
  if (overlap.length > 0 && overlap.length < markets.length) {
    reasons.push(r("EXCLUSIVE_PARTIAL", "check", `일부 판매 국가(${overlap.join(", ")})는 기존 독점 유통 지역입니다. 판매 지역 협의가 필요합니다`, `Some markets (${overlap.join(", ")}) are under existing exclusivity. Agree on territory`));
  }
  const readiness = (company.registrationReadiness ?? []).find((x) => x.country === buyer.country);
  if (readiness) {
    reasons.push(readiness.status === "READY"
      ? r("REG_READY", "match", `${buyer.country} 제품 등록·인증 완료`, `Registered/certified for ${buyer.country}`)
      : r(`REG_${readiness.status}`, "check", `${buyer.country} 제품 등록·인증 ${readiness.status === "IN_PROGRESS" ? "준비 중" : readiness.status === "NOT_STARTED" ? "필요" : "상태 모름"}`, `${buyer.country} registration ${readiness.status.toLowerCase().replace("_", " ")}`));
  } else if ((company.registrationReadiness ?? []).length > 0) {
    reasons.push(r("REG_UNKNOWN", "missing", `${buyer.country} 제품 등록 상태 미입력`, `Registration status for ${buyer.country} not provided`));
  }
  const wantTypes = company.preferredBuyerTypes ?? [];
  if (wantTypes.length > 0) {
    reasons.push(wantTypes.includes(buyer.buyerType)
      ? r("BUYER_TYPE_MATCH", "match", "희망 바이어 유형 일치", "Preferred buyer type")
      : r("BUYER_TYPE_OTHER", "partial", "희망 바이어 유형과 다름", "Not a preferred buyer type"));
  }
  if (buyer.purchasesDirectly === false) {
    reasons.push(r("BUYER_NOT_DIRECT", "check", `직접 매입하지 않음${buyer.orderingEntity ? ` (발주 주체: ${buyer.orderingEntity})` : ""}`, `Does not buy directly${buyer.orderingEntity ? ` (orders via ${buyer.orderingEntity})` : ""}`));
  }
  if (product && demand?.orderPurpose !== "TRIAL" && demand?.orderPurpose !== "SAMPLE" && buyer.mustHave.maxMoq != null && product.moq > buyer.mustHave.maxMoq && company.moqNegotiable === true) {
    reasons.push(r("HARD_MOQ_NEGOTIABLE", "check", `바이어 최대 MOQ(${buyer.mustHave.maxMoq}개)를 넘지만 MOQ 협의 가능`, `Above the buyer's max MOQ (${buyer.mustHave.maxMoq}), but the brand will negotiate`));
  }

  const hardFailures = checkHardRequirements(buyer, company, product, demand);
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
export function bestMatchForCompany(buyer: Buyer, company: Company, products: Product[], weights?: MatchingWeights, context?: MatchContext): MatchResult {
  const candidates = products.length ? products.map((p) => computeMatch(buyer, company, p, weights, context)) : [computeMatch(buyer, company, null, weights, context)];
  return candidates.sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score)[0];
}

export function rankBuyers(buyers: Buyer[], company: Company, products: Product[], weights?: MatchingWeights, context?: MatchContext): MatchResult[] {
  return buyers
    .map((b) => bestMatchForCompany(b, company, products, weights, context))
    .sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score);
}
