import { describe, expect, it } from "vitest";
import { verifyTranslation, type GlossaryEntry } from "@/features/translation/verify";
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

  it("uses the original spoken MOQ and combined price instead of a later duration or mistranslation", () => {
    const sourceText = "최소 주문 수량은 천오백 개입니다. 납품까지 4주가 걸립니다. 제품 한 개 가격은 3달러 50센트입니다.";
    const translatedText = "The minimum order is 1.5 billion units. Delivery takes four weeks. Each product costs $3.50.";
    const actual = extractTradeTerms([{ ...segs[0], sourceText, translatedText }]);
    expect(actual.map(({ field, value }) => [field, value])).toEqual([["moq", "1,500 units"], ["unitPrice", "3.50"], ["currency", "USD"], ["leadTime", "28 days"]]);
  });
});

describe("verification regressions", () => {
  it("does not compare numbers inside a product name", () => {
    const glossary = [{ ko: "핸드크림 3종", en: "Hand Cream Trio", aliases: [], category: "PRODUCT" }] as GlossaryEntry[];
    expect(verifyTranslation("오늘 핸드크림 3종을 소개합니다.", "Today we introduce our Hand Cream Trio.", "ko", glossary).issues).toEqual([]);
    expect(verifyTranslation("핸드크림 3종을 1,500개 보냅니다.", "We send 15,000 Hand Cream Trio sets.", "ko", glossary).issues.map((i) => i.type)).toContain("NUMBER_MISMATCH");
  });
  it("does not read 오일 (oil) or 세일 (sale) as a number of days", () => {
    expect(verifyTranslation("핵심 성분은 호호바 오일입니다.", "The key ingredient is jojoba oil.", "ko").issues).toEqual([]);
    expect(verifyTranslation("이번 달 세일 가격입니다.", "This is the sale price for this month.", "ko").issues).toEqual([]);
    expect(verifyTranslation("리드타임은 오 일입니다.", "Lead time is 7 days.", "ko").issues.map((i) => i.type)).toContain("UNIT_MISMATCH");
  });
  it("treats spoken durations and split currency amounts as equivalent across languages", () => {
    const ko = "최소 주문 수량은 천오백 개입니다. 납품까지 4주가 걸립니다. 제품 한 개 가격은 삼달러 오십 센트입니다.";
    const en = "The minimum order quantity is 1,500 units. It takes four weeks to deliver. The price is $3.50 per product.";
    expect(verifyTranslation(ko, en, "ko").issues).toEqual([]);
    expect(verifyTranslation(en, ko, "en").issues).toEqual([]);
  });

  it("flags the actual spoken order quantity when the translation changes it to a billion-scale number", () => {
    const r = verifyTranslation("계속 주문 수량은 천오백개입니다. 납품까지 4주가 걸립니다. 제품 한 개 가격은 3달러 50센트입니다.", "If the order quantity is 1.5 billion units, it takes four weeks for delivery. The price per product is $3.50.", "ko");
    expect(r.issues).toMatchObject([{ type: "NUMBER_MISMATCH", sourceValue: "1,500", translatedValue: "1,500,000,000" }]);
    expect(r.issues).toHaveLength(1);
  });

  it("distinguishes a spoken bottle count from a translated price with the same number", () => {
    const en = "We can order fifteen hundred bottles. The delivery time is four weeks. Our target price is three dollars and fifty cents.";
    const ko = "우리는 1,500병까지 주문할 수 있습니다. 납기 시간은 4주입니다. 우리 목표 가격은 3달러 50센트입니다.";
    expect(verifyTranslation(en, ko, "en").issues).toEqual([]);
    const r = verifyTranslation(en, ko.replace("1,500병까지", "1,500달러짜리 병을"), "en");
    expect(r.issues).toHaveLength(1);
    expect(r.issues[0]).toMatchObject({ type: "NUMBER_MISMATCH", sourceValue: "1,500" });
    expect(r.issues[0].message.en).toContain("translated as a price");
  });

  it("warns when a spoken duration changes units", () => {
    const r = verifyTranslation("It takes four weeks", "납품까지 나흘 걸립니다. 즉 4일입니다.", "en");
    expect(r.issues).toMatchObject([{ type: "UNIT_MISMATCH", sourceValue: "four weeks", translatedValue: "4일" }]);
  });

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
