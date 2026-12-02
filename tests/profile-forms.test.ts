import { describe, expect, it } from "vitest";
import { companyToInput } from "@/features/companies/company-form";
import { buyerToInput } from "@/features/buyers/buyer-profile";
import { buyerUpdateSchema, companyUpdateSchema } from "@/lib/validation/schemas";
import { normalizeUrl } from "@/lib/utils";
import { createSeed } from "@/lib/demo/seed";

// LIVE rows come back with null in columns that were never filled (e.g. field_origins). The edit forms
// must still validate, otherwise "Save" silently does nothing (reported 2026-12-02).
const nulled = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === undefined ? null : v])) as T;

describe("profile edit forms", () => {
  const seed = createSeed();
  it("company loaded with empty optional columns can be saved", () => {
    const c = { ...seed.companies[0], fieldOrigins: null, visibility: null, salesTrackRecord: null, catalogUrl: null } as never;
    expect(companyUpdateSchema.safeParse(companyToInput(nulled(c))).success).toBe(true);
  });
  it("buyer loaded with empty optional columns can be saved", () => {
    const b = { ...seed.buyers[0], fieldOrigins: null, visibility: null, orderingEntity: null, importTrackRecord: null } as never;
    expect(buyerUpdateSchema.safeParse(buyerToInput(nulled(b))).success).toBe(true);
  });
  it("accepts a web address typed without https://", () => {
    expect(normalizeUrl(" www.brand.co.kr ")).toBe("https://www.brand.co.kr");
    expect(normalizeUrl("http://a.com")).toBe("http://a.com");
    expect(normalizeUrl("")).toBe("");
  });
});
