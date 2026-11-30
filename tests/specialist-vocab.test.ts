import { describe, expect, it } from "vitest";
import { BASE_VOCAB, buildAsrPrompt, buildGlossaryText } from "@/features/translation/specialist-vocab";

const glossary = [
  { ko: "병풀", en: "Centella Asiatica", aliases: ["시카"], category: "INGREDIENT" as const, avoid: ["disease grass"] },
  { ko: "최소 주문 수량", en: "MOQ", aliases: [], category: "TRADE" as const },
];

describe("specialist vocabulary", () => {
  it("puts meeting names first and stays within the recognizer prompt budget", () => {
    const p = buildAsrPrompt(glossary, ["HANUL LAB", "Cica Barrier Cream"], 300);
    expect(p.startsWith("HANUL LAB, Cica Barrier Cream")).toBe(true);
    expect(p.length).toBeLessThanOrEqual(300);
    expect(p).toContain("병풀");
  });

  it("includes common cosmetics words the recognizer got wrong in the live test, under the API limit", () => {
    const names = Array.from({ length: 20 }, (_, i) => `Product Name Number ${i}`);
    const p = buildAsrPrompt(glossary, names);
    expect(p.length).toBeLessThanOrEqual(1024);
    const base = buildAsrPrompt([], []);
    expect(base.length).toBeLessThanOrEqual(1024);
    for (const w of ["세럼", "나이아신아마이드", "올리브영", "MOQ", "FOB"]) expect(base).toContain(w);
  });

  it("lists glossary pairs with known mistranslations to avoid", () => {
    const g = buildGlossaryText(glossary);
    expect(g.split("\n")[0]).toBe("병풀 = Centella Asiatica (also: 시카) [never: disease grass]");
    expect(g).toContain("세럼 = serum");
    expect(new Set(BASE_VOCAB.map(([ko]) => ko)).size).toBe(BASE_VOCAB.length);
  });
});
