import { describe, expect, it } from "vitest";
import { verifyTranslation } from "@/features/translation/verify";
import { parseKoreanNumber, extractNumbers, detectCurrencies } from "@/features/translation/numbers";
import { extractTradeTerms } from "@/features/translation/extract";
import { DEMO_SCENARIO } from "@/lib/demo/scenario";
import type { TranscriptSegment } from "@/types/domain";

const glossary = [
  { ko: "병풀", en: "Centella Asiatica", aliases: ["Cica"], category: "INGREDIENT" as const, avoid: ["disease grass"] },
  { ko: "최소 주문 수량", en: "MOQ", aliases: ["minimum order quantity"], category: "TRADE" as const },
  { ko: "시카 배리어 크림", en: "Cica Barrier Cream", aliases: [], category: "PRODUCT" as const },
];

describe("korean number parsing", () => {
  it.each([["1,500", 1500], ["1만 5천", 15000], ["5백만", 5_000_000], ["2.5만", 25000], ["3천", 3000]])("%s → %d", (raw, v) => {
    expect(parseKoreanNumber(raw)).toBe(v);
  });
  it("does not read words like 천연 or 만나서 as numbers", () => {
    expect(extractNumbers("천연 성분으로 만나서 반갑습니다", "ko")).toEqual([]);
  });
  it("detects currencies", () => {
    expect(detectCurrencies("개당 3.20달러")).toEqual(["USD"]);
    expect(detectCurrencies("3.20 Canadian dollars")).toEqual(["CAD"]);
  });
});

describe("translation verification", () => {
  it("flags the MOQ digit slip from the spec example", () => {
    const r = verifyTranslation("최소 주문 수량은 1,500개입니다.", "The minimum order quantity is 15,000 units.", "ko", glossary);
    const n = r.issues.find((i) => i.type === "NUMBER_MISMATCH")!;
    expect(n).toBeTruthy();
    expect(n.sourceValue).toBe("1,500");
    expect(n.translatedValue).toBe("15,000");
    expect(n.severity).toBe("HIGH");
    expect(n.message.ko).toMatch(/자릿수/);
  });
  it("passes a correct translation", () => {
    const r = verifyTranslation("최소 주문 수량은 1,500개이고 개당 3.20달러입니다.", "The MOQ is 1,500 units at 3.20 dollars each.", "ko", glossary);
    expect(r.issues).toEqual([]);
  });
  it("corrects known terminology mistranslations", () => {
    const r = verifyTranslation("병풀 추출물 40%", "40% disease grass extract", "ko", glossary);
    expect(r.correctedText).toBe("40% Centella Asiatica extract");
    expect(r.issues[0].type).toBe("TERM_MISSING");
  });
  it("flags duration unit errors", () => {
    const r = verifyTranslation("리드타임은 4주입니다.", "Lead time is 4 days.", "ko");
    expect(r.issues.map((i) => i.type)).toContain("UNIT_MISMATCH");
  });
  it("flags incoterm and currency changes", () => {
    const r = verifyTranslation("FOB 기준 3달러", "3 euros CIF", "ko");
    expect(r.issues.map((i) => i.type)).toEqual(expect.arrayContaining(["INCOTERM_MISMATCH", "CURRENCY_MISMATCH"]));
  });
  it("flags date mismatches", () => {
    const r = verifyTranslation("3월 15일까지 선적", "ship by May 15", "ko");
    expect(r.issues.map((i) => i.type)).toContain("DATE_MISMATCH");
  });
  it("finds exactly the planted errors in the demo scenario", () => {
    const all = DEMO_SCENARIO.flatMap((l) => verifyTranslation(l.source, l.translated, l.lang, glossary).issues.map((i) => i.type));
    expect(all.filter((t) => t === "NUMBER_MISMATCH")).toHaveLength(1);
    expect(all).toContain("UNIT_MISMATCH");
    expect(all).toContain("TERM_MISSING");
  });
});

describe("trade term extraction", () => {
  const segs: TranscriptSegment[] = DEMO_SCENARIO.map((l, i) => ({ id: `s${i}`, meetingId: "m", speakerRole: l.speaker, sourceLang: l.lang, targetLang: l.lang === "ko" ? "en" : "ko", sourceText: l.source, translatedText: l.translated, offsetMs: i, createdAt: "", updatedAt: "" }));
  const terms = extractTradeTerms(segs, glossary);
  const get = (f: string) => terms.filter((t) => t.field === f).map((t) => t.value);
  it("extracts values from the ORIGINAL speech, not the faulty translation", () => {
    expect(get("moq")).toContain("1,500 units");
    expect(get("moq")).not.toContain("15,000 units");
  });
  it("extracts price, incoterm, lead time, payment, sample, docs, exclusivity", () => {
    expect(get("unitPrice")).toContain("3.20");
    expect(get("currency")).toContain("USD");
    expect(get("incoterms")).toContain("FOB");
    expect(get("leadTime")).toContain("28 days");
    expect(get("deliveryDate")).toContain("03-15");
    expect(get("paymentTerms").join()).toMatch(/30%/);
    expect(get("sampleRequested")).toContain("yes");
    expect(get("quantity")).toContain("3,000 units");
    expect(get("requiredDocuments").join()).toMatch(/CPNP/);
    expect(get("exclusivity").join()).toMatch(/Canada/);
    expect(get("product")).toContain("Cica Barrier Cream");
  });
  it("links every term to source segments", () => {
    for (const t of terms) expect(t.segmentIds.length).toBeGreaterThan(0);
  });
});

describe("verification regressions", () => {
  it("accepts English acronyms kept inside Korean output", () => {
    const r = verifyTranslation("What is your MOQ?", "MOQ가 어떻게 되나요?", "en", glossary);
    expect(r.issues).toEqual([]);
  });
  it("meeting glossary keeps ingredient terms not in the meeting's products", async () => {
    const { buildMeetingGlossary } = await import("@/features/glossary/build");
    const { createSeed } = await import("@/lib/demo/seed");
    const seed = createSeed(new Date("2026-12-01T00:00:00Z"));
    const ampoule = { ...seed.products[1], keyIngredients: ["Panthenol"], fullIngredients: "" };
    const g = buildMeetingGlossary(seed.glossary_terms, seed.companies[0], [ampoule]);
    const r = verifyTranslation("병풀 추출물 40%", "40% disease grass extract", "ko", g);
    expect(r.correctedText).toContain("Centella Asiatica");
  });
});
