import { describe, expect, it } from "vitest";
import { demoSampleExtraction, sanitizeExtraction, TRANSLATION_EVIDENCE } from "@/features/profiles/extraction";
import { extractProfile } from "@/lib/services/profiles";
import { demoProfileExtractor } from "@/lib/providers/demo";
import { makeWorld } from "./helpers";

const meta = { source: "catalog.pdf", provider: "OPENAI" as const };

describe("profile extraction sanitizer", () => {
  it("keeps only values that come with a source quote", () => {
    const r = sanitizeExtraction("company", {
      values: { brandName: "HANUL", description: "진정 크림 브랜드", certifications: ["CGMP"], monthlyCapacityUnits: 50000 },
      evidence: { brandName: "HANUL LAB", description: "", certifications: "CGMP 인증 획득" },
    }, meta);
    expect(r.fields.map((f) => f.field).sort()).toEqual(["brandName", "certifications"]);
    expect(r.unknown).toContain("description");
    expect(r.unknown).toContain("monthlyCapacityUnits");
  });

  it("drops values outside the app's allowed options", () => {
    const r = sanitizeExtraction("company", {
      values: { productCategories: ["SKINCARE", "PERFUME"], targetCountries: ["us", "Mars"], businessType: "SUPPLIER", website: "javascript:alert(1)" },
      evidence: { productCategories: "skincare", targetCountries: "US", businessType: "supplier", website: "site" },
    }, meta);
    const by = Object.fromEntries(r.fields.map((f) => [f.field, f.value]));
    expect(by.productCategories).toEqual(["SKINCARE"]);
    expect(by.targetCountries).toEqual(["US"]);
    expect(by.businessType).toBeUndefined();
    expect(by.website).toBeUndefined();
  });

  it("keeps a translation only when its counterpart was quoted", () => {
    const orphan = sanitizeExtraction("company", { values: { descriptionEn: "Cream brand" }, evidence: { descriptionEn: TRANSLATION_EVIDENCE } }, meta);
    expect(orphan.fields).toHaveLength(0);
    const fromEn = sanitizeExtraction("company", { values: { description: "크림 브랜드", descriptionEn: "Cream brand" }, evidence: { description: TRANSLATION_EVIDENCE, descriptionEn: "Cream brand" } }, meta);
    expect(fromEn.fields.find((f) => f.field === "description")?.translated).toBe(true);
  });

  it("allows a translation only for translation fields, not as a fake quote", () => {
    const r = sanitizeExtraction("company", {
      values: { description: "병풀 크림", descriptionEn: "Centella cream", salesTrackRecord: "Sold 1M units" },
      evidence: { description: "병풀 크림 브랜드", descriptionEn: TRANSLATION_EVIDENCE, salesTrackRecord: TRANSLATION_EVIDENCE },
    }, meta);
    const en = r.fields.find((f) => f.field === "descriptionEn");
    expect(en?.translated).toBe(true);
    expect(r.fields.find((f) => f.field === "salesTrackRecord")).toBeUndefined();
  });

  it("keeps products only with a name and a quote, never inventing price or MOQ", () => {
    const r = sanitizeExtraction("company", { values: {}, evidence: {}, products: [
      { name: "Cica Cream", nameEn: "Cica Cream", category: "SKINCARE", keyIngredients: [], differentiators: [], volume: "50ml", unitPrice: null, currency: null, moq: null, evidence: "Cica Cream 50ml" },
      { name: "No Quote", evidence: "" },
    ] }, meta);
    expect(r.products).toHaveLength(1);
    expect(r.products[0].unitPrice).toBeNull();
    expect(r.products[0].moq).toBeNull();
  });

  it("labels the DEMO result as a sample", () => {
    const r = demoSampleExtraction("company", "x.pdf");
    expect(r.provider).toBe("DEMO_SAMPLE");
    expect(r.notes.join(" ")).toMatch(/예시|Sample/);
  });
});

describe("extract service", () => {
  it("lets exporters extract company profiles only", async () => {
    const w = makeWorld();
    await expect(extractProfile({ ...w.buyer(), extractor: demoProfileExtractor }, { kind: "company", url: "https://example.com" })).rejects.toThrow();
    const r = await extractProfile({ ...w.exporter(), extractor: demoProfileExtractor }, { kind: "company", url: "https://example.com" });
    expect(r.fields.length).toBeGreaterThan(0);
    await expect(extractProfile({ ...w.exporter(), extractor: null }, { kind: "company", url: "https://example.com" })).rejects.toThrow(/설정/);
  });
});
