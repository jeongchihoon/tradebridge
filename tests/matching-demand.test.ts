import { describe, expect, it } from "vitest";
import { computeMatch, STALE_DEMAND_DAYS } from "@/features/matching/engine";
import { createSeed } from "@/lib/demo/seed";
import type { Buyer, BuyerDemand, Company, Product } from "@/types/domain";

const NOW = new Date("2026-12-01T00:00:00Z");
const seed = createSeed(NOW);
const hanul = seed.companies[0] as Company;
const cica = seed.products[0] as Product;
const maple = seed.buyers[0] as Buyer;
const codes = (r: { reasons: { code: string }[] }) => r.reasons.map((x) => x.code);

const demand = (over: Partial<BuyerDemand> = {}): BuyerDemand => ({
  id: "d1", buyerId: maple.id, title: "Barrier creams for drugstores", categories: [cica.category], countries: [], channels: [],
  priceRange: { currency: "USD" }, quantity: {}, quantityUndecided: false, timing: "WITHIN_3M", requiredCertifications: [], notes: "",
  status: "ACTIVE", lastConfirmedAt: NOW.toISOString(), createdAt: NOW.toISOString(), updatedAt: NOW.toISOString(), ...over,
});

describe("matching: exclusivity, negotiable terms, demand", () => {
  it("makes it a hard failure when every buyer market is under existing exclusivity", () => {
    const markets = [maple.country, ...maple.distributionCountries];
    const r = computeMatch(maple, { ...hanul, exclusiveTerritories: markets.map((country) => ({ country })) }, cica);
    expect(r.eligible).toBe(false);
    expect(r.hardFailures.map((x) => x.code)).toContain("HARD_EXCLUSIVE");
  });

  it("asks for territory negotiation when only some markets overlap", () => {
    const b: Buyer = { ...maple, distributionCountries: ["US"] };
    const r = computeMatch(b, { ...hanul, exclusiveTerritories: [{ country: "US" }] }, cica);
    expect(r.eligible).toBe(true);
    expect(codes(r)).toContain("EXCLUSIVE_PARTIAL");
  });

  it("turns a buyer max-MOQ conflict into negotiation when the exporter can negotiate MOQ", () => {
    const strict: Buyer = { ...maple, mustHave: { maxMoq: Math.max(1, cica.moq - 1) } };
    expect(computeMatch(strict, hanul, cica).eligible).toBe(false);
    const r = computeMatch(strict, { ...hanul, moqNegotiable: true }, cica);
    expect(r.eligible).toBe(true);
    expect(codes(r)).toContain("HARD_MOQ_NEGOTIABLE");
  });

  it("marks out-of-range price as negotiation when the product price is negotiable", () => {
    const pricey: Product = { ...cica, unitPrice: 999, currency: "USD", priceNegotiable: true };
    expect(codes(computeMatch(maple, hanul, pricey))).toContain("PRICE_NEGOTIATE");
    expect(codes(computeMatch(maple, hanul, { ...pricey, priceNegotiable: false }))).toContain("PRICE_OUT");
  });

  it("does not drop a buyer just because demand is missing, but says so", () => {
    const r = computeMatch(maple, hanul, cica, undefined, { demands: [], now: NOW });
    expect(r.eligible).toBe(true);
    expect(r.reasons.find((x) => x.code === "DEMAND_NONE")?.kind).toBe("missing");
  });

  it("uses an active demand and flags stale ones for re-confirmation", () => {
    expect(codes(computeMatch(maple, hanul, cica, undefined, { demands: [demand()], now: NOW }))).toContain("DEMAND_MATCH");
    const old = new Date(NOW.getTime() - (STALE_DEMAND_DAYS + 5) * 86_400_000).toISOString();
    expect(codes(computeMatch(maple, hanul, cica, undefined, { demands: [demand({ lastConfirmedAt: old })], now: NOW }))).toContain("DEMAND_STALE");
    expect(codes(computeMatch(maple, hanul, cica, undefined, { demands: [demand({ status: "CLOSED" })], now: NOW }))).toContain("DEMAND_NONE");
  });

  it("uses the demand's quantity instead of the profile range, and treats 'undecided' as a check", () => {
    const small = computeMatch(maple, hanul, cica, undefined, { demands: [demand({ quantity: { max: 1 } })], now: NOW });
    expect(codes(small)).toContain("MOQ_OUT");
    const undecided = computeMatch({ ...maple, moqRange: {} }, hanul, cica, undefined, { demands: [demand({ quantityUndecided: true })], now: NOW });
    expect(codes(undecided)).toContain("MOQ_QTY_UNDECIDED");
  });

  it("reports per-country registration readiness for the buyer's country", () => {
    const r = computeMatch(maple, { ...hanul, registrationReadiness: [{ country: maple.country, status: "IN_PROGRESS" }] }, cica);
    expect(r.reasons.find((x) => x.code === "REG_IN_PROGRESS")?.kind).toBe("check");
  });
});
