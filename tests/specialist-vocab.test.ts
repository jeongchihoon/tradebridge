import { describe, expect, it } from "vitest";
import { ASR_CONTEXT_PROMPT, asrPromptFor, BASE_VOCAB, buildGlossaryText, isLikelyVocabularyDump, scrubUntranslated } from "@/features/translation/specialist-vocab";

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

describe("recognizer context hint", () => {
  it("is one plain sentence, not a word list, and can be switched off", () => {
    expect(asrPromptFor(undefined)).toBe(ASR_CONTEXT_PROMPT);
    expect(asrPromptFor("context")).toBe(ASR_CONTEXT_PROMPT);
    expect(asrPromptFor("none")).toBeUndefined();
    expect(ASR_CONTEXT_PROMPT.split(",").length).toBeLessThanOrEqual(4);
    expect(ASR_CONTEXT_PROMPT.length).toBeLessThan(1024);
    for (const w of ["세럼", "나이아신아마이드", "올리브영", "CPNP"]) expect(ASR_CONTEXT_PROMPT).not.toContain(w);
  });
});

describe("untranslated Korean guard", () => {
  it("replaces Korean left in an English translation with [?] but keeps meeting names", () => {
    expect(scrubUntranslated("This ampoule's main ingredient is 뱅크르 extract.", "en")).toBe("This ampoule's main ingredient is [?] extract.");
    expect(scrubUntranslated("We sell 한울랩 products.", "en", ["한울랩", "HANUL LAB"])).toBe("We sell 한울랩 products.");
    expect(scrubUntranslated("세럼을 좋아합니다", "ko")).toBe("세럼을 좋아합니다");
    expect(scrubUntranslated("MOQ is 1,500 units at USD 3.20.", "en")).toBe("MOQ is 1,500 units at USD 3.20.");
  });
});
