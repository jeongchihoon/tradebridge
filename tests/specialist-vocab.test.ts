import { describe, expect, it } from "vitest";
import { ASR_CONTEXT_PROMPT, asrPromptFor, BASE_VOCAB, buildGlossaryText, isLikelyVocabularyDump, scrubUntranslated, isLikelyPhantom, isEchoOf, speechParts, isOtherLanguage, keepRepair } from "@/features/translation/specialist-vocab";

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
    expect(asrPromptFor(undefined)).toBeUndefined();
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

describe("phantom and echo guards", () => {
  it("drops fillers, invented subtitle credits and the context hint", () => {
    for (const t of ["음...", "  ", "Uh.", "시청해 주셔서 감사합니다.", "Thank you for watching!", "MBC 뉴스 김철수입니다.", "This is a business meeting between a Korean cosmetics brand and an overseas buyer."]) {
      expect(isLikelyPhantom(t), t).toBe(true);
    }
  });
  it("keeps real short replies and normal speech", () => {
    for (const t of ["네", "Yes.", "감사합니다.", "세럼 MOQ는 1,000개입니다.", "Can you ship FOB Busan?"]) expect(isLikelyPhantom(t), t).toBe(false);
  });
  it("recognizes the counterpart device's translated voice coming back", () => {
    const played = ["The MOQ for the serum is 1,000 units."];
    expect(isEchoOf("the MOQ for the serum is 1000 units", played)).toBe(true);
    expect(isEchoOf("serum is 1,000 units", played)).toBe(true);
    expect(isEchoOf("Can we lower the MOQ to 500?", played)).toBe(false);
    expect(isEchoOf("네", [])).toBe(false);
  });
});

describe("lone breath words", () => {
  it("drops a lone 'You' but keeps real sentences", () => {
    expect(isLikelyPhantom("You")).toBe(true);
    expect(isLikelyPhantom("You can ship it.")).toBe(false);
  });
});

describe("speech parts", () => {
  it("speaks long translations sentence by sentence, joining short ones", () => {
    const t = "When we export, the minimum order quantity is 1,000 units. So 100 units would be difficult. OK? Please match at least 1,000 units so we can ship.";
    expect(speechParts(t)).toEqual([
      "When we export, the minimum order quantity is 1,000 units.",
      "So 100 units would be difficult.",
      "OK? Please match at least 1,000 units so we can ship.",
    ]);
    expect(speechParts("Yes, hello.")).toEqual(["Yes, hello."]);
    expect(speechParts("네. 좋습니다.")).toEqual(["네. 좋습니다."]);
  });
});

describe("wrong-language lines (other person's voice leaking in)", () => {
  it("drops lines that are not in this speaker's language (real lines from 2026-12-01)", () => {
    // Buyer (English) track: the recognizer produced Korean nobody said.
    expect(isOtherLanguage("마침 좋은 시간에 연결된 것 같습니다.", "en")).toBe(true);
    expect(isOtherLanguage("오케이", "en")).toBe(true);
    // Exporter (Korean) track: the buyer's English leaked into the exporter's mic.
    expect(isOtherLanguage("We're looking for your product.", "ko")).toBe(true);
  });
  it("keeps real speech, including Korean with trade abbreviations and brand names", () => {
    expect(isOtherLanguage("최소 주문 수량이 천 개입니다.", "ko")).toBe(false);
    expect(isOtherLanguage("MOQ는 1,000개이고 FOB 부산 기준입니다.", "ko")).toBe(false);
    expect(isOtherLanguage("닥터지 토너가 Olive Young에서 제일 잘 나가요.", "ko")).toBe(false);
    expect(isOtherLanguage("Can you send me 100 soothing toners?", "en")).toBe(false);
    expect(isOtherLanguage("Is Dr.G 토너 available?", "en")).toBe(false);
    expect(isOtherLanguage("네", "ko")).toBe(false);
  });
});

describe("original-text repair limits", () => {
  it("accepts word repairs", () => {
    expect(keepRepair("때럼 MOQ는 천 개입니다", "세럼 MOQ는 천 개입니다")).toBe("세럼 MOQ는 천 개입니다");
    expect(keepRepair("나이어마이디 10% 세럼이요", "나이아신아마이드 10% 세럼이요")).toBe("나이아신아마이드 10% 세럼이요");
  });
  it("refuses a rewritten sentence and keeps what was heard", () => {
    expect(keepRepair("음 네 그", "이 보습 크림은 천연 성분으로 만들어졌습니다.")).toBe("음 네 그");
    expect(keepRepair("네 안녕하세요", "이 크림은 항노화 효과가 있고 주름을 줄여줍니다.")).toBe("네 안녕하세요");
  });
});

describe("echo rule keeps real answers (missed buyer lines, 2026-12-01)", () => {
  const played = ["Could you let us know what product you would like to import?"];
  it("keeps answers that reuse the question's words", () => {
    expect(isEchoOf("I would like to import your toner products.", played)).toBe(false);
    expect(isEchoOf("I'd like to import toner and essence.", played)).toBe(false);
    expect(isEchoOf("Yes, I want to know your products.", played)).toBe(false);
  });
  it("still drops the played voice coming back", () => {
    expect(isEchoOf("what product you would like to import", played)).toBe(true);
  });
  it("drops Chinese/Japanese filler on a Korean or English speaker", () => {
    expect(isOtherLanguage("嗯.", "ko")).toBe(true);
    expect(isOtherLanguage("嗯.", "en")).toBe(true);
  });
});
