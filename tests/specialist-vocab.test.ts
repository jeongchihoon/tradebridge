import { describe, expect, it } from "vitest";
import { BASE_VOCAB, buildGlossaryText, isLikelyVocabularyDump } from "@/features/translation/specialist-vocab";

const glossary = [
  { ko: "병풀", en: "Centella Asiatica", aliases: ["시카"], category: "INGREDIENT" as const, avoid: ["disease grass"] },
  { ko: "최소 주문 수량", en: "MOQ", aliases: [], category: "TRADE" as const },
];

describe("specialist vocabulary", () => {
  it("rejects repeated vocabulary dumps but keeps ordinary speech and short product lists", () => {
    const dump = BASE_VOCAB.slice(0, 8).flatMap(([ko, en]) => [ko, en, en]).join(", ");
    expect(isLikelyVocabularyDump(dump)).toBe(true);
    expect(isLikelyVocabularyDump("We can discuss the MOQ, unit price, and sample shipment next week.")).toBe(false);
    expect(isLikelyVocabularyDump("Hanul Lab, Maple Glow Distribution, and Cica Barrier Cream.")).toBe(false);
  });

  it("lists glossary pairs with known mistranslations to avoid", () => {
    const g = buildGlossaryText(glossary);
    expect(g.split("\n")[0]).toBe("병풀 = Centella Asiatica (also: 시카) [never: disease grass]");
    expect(g).toContain("세럼 = serum");
    expect(new Set(BASE_VOCAB.map(([ko]) => ko)).size).toBe(BASE_VOCAB.length);
  });
});
