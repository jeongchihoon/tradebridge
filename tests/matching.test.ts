import { describe, expect, it } from "vitest";
import { computeMatch, normalizeWeights, rankBuyers } from "@/features/matching/engine";
import { createSeed } from "@/lib/demo/seed";
import type { Buyer, Company, Product } from "@/types/domain";

const seed = createSeed(new Date("2026-12-01T00:00:00Z"));
const hanul = seed.companies[0] as Company;
const cica = seed.products[0] as Product;
const maple = seed.buyers[0] as Buyer;

describe("matching engine", () => {
  it("scores a strong fit high and explains why", () => {
    const r = computeMatch(maple, hanul, cica);
    expect(r.eligible).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(85);
    const codes = r.reasons.map((x) => x.code);
    expect(codes).toContain("CATEGORY_MATCH");
    expect(codes).toContain("COUNTRY_MATCH");
    expect(codes).toContain("MOQ_FIT");
    expect(r.score).toBeLessThanOrEqual(100);
  });

  it("weights sum to 100 by default and are normalized when they don't", () => {
    const w = normalizeWeights({ category: 60, country: 40, priceMoq: 40, channel: 30, engagement: 20, certification: 10 });
    expect(Object.values(w).reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    expect(w.category).toBeCloseTo(30);
  });

  it("checks hard requirements before scoring", () => {
    const strict: Buyer = { ...maple, mustHave: { certifications: ["Halal"], maxMoq: 500, sampleRequired: false } };
    const r = computeMatch(strict, hanul, cica);
    expect(r.eligible).toBe(false);
    expect(r.hardFailures.map((f) => f.code)).toEqual(expect.arrayContaining(["HARD_CERT_Halal", "HARD_MOQ"]));
  });

  it("treats missing data as missing, not as a mismatch", () => {
    const blank: Buyer = { ...maple, preferredCategories: [], priceRange: { currency: "USD", min: null, max: null }, moqRange: { min: null, max: null } };
    const r = computeMatch(blank, hanul, cica);
    const kinds = Object.fromEntries(r.reasons.map((x) => [x.code, x.kind]));
    expect(kinds.CATEGORY_MISSING).toBe("missing");
    expect(kinds.MOQ_MISSING).toBe("missing");
    expect(r.coverage).toBeLessThan(1);
    expect(r.reasons.some((x) => x.code === "CATEGORY_MISMATCH")).toBe(false);
  });

  it("does not invent engagement for new buyers", () => {
    const fresh: Buyer = { ...maple, stats: { requestsReceived: 0, responded: 0, meetingsHeld: 0, noShows: 0 } };
    const r = computeMatch(fresh, hanul, cica);
    const eng = r.components.find((c) => c.key === "engagement")!;
    expect(eng.points).toBe(0);
    expect(eng.share).toBe(0);
    expect(r.reasons.find((x) => x.code === "ENGAGEMENT_NEW")?.kind).toBe("missing");
  });

  it("penalises category mismatch", () => {
    const other: Buyer = { ...maple, preferredCategories: ["FRAGRANCE"] };
    expect(computeMatch(other, hanul, cica).score).toBeLessThan(computeMatch(maple, hanul, cica).score - 25);
  });

  it("flags price-on-request products for confirmation", () => {
    const r = computeMatch(maple, hanul, { ...cica, unitPrice: null, priceNegotiable: true });
    expect(r.reasons.find((x) => x.code === "PRICE_NEGOTIABLE")?.kind).toBe("check");
  });

  it("uses admin-adjusted weights", () => {
    const heavyCert = computeMatch(maple, hanul, cica, { category: 0, country: 0, priceMoq: 0, channel: 0, engagement: 0, certification: 100 });
    expect(heavyCert.score).toBe(100);
  });

  it("ranks eligible buyers first", () => {
    const ranked = rankBuyers(seed.buyers as Buyer[], hanul, (seed.products as Product[]).filter((p) => p.companyId === hanul.id));
    const firstIneligible = ranked.findIndex((r) => !r.eligible);
    if (firstIneligible >= 0) expect(ranked.slice(firstIneligible).every((r) => !r.eligible)).toBe(true);
    expect(ranked[0].eligible).toBe(true);
  });
});
