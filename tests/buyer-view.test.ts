import { describe, expect, it } from "vitest";
import { reasonLabelFor } from "@/features/matching/viewer-labels";
import { DEMO_SCENARIO, scenarioFor } from "@/lib/demo/scenario";
import { demoTranslate } from "@/lib/demo/translations";
import { extractTradeTerms } from "@/features/translation/extract";
import { buildRuleSummary } from "@/features/summaries/rules";
import { createSeed } from "@/lib/demo/seed";
import type { ExtractedTradeTerm, TranscriptSegment } from "@/types/domain";
import { verifyTranslation } from "@/features/translation/verify";
import { buildMeetingGlossary } from "@/features/glossary/build";

describe("buyer-facing wording", () => {
  it("says match reasons to the buyer as 'you' and leaves brands' wording alone", () => {
    const label = { ko: "희망 수출 국가 일치", en: "Buyer is in a target export country" };
    expect(reasonLabelFor(label, "BUYER").en).toBe("You're in one of the brand's target markets");
    expect(reasonLabelFor(label, "EXPORTER")).toBe(label);
    expect(reasonLabelFor({ ko: "MOQ 조건 충족", en: "MOQ fits buyer's range" }, "BUYER").en).toBe("MOQ fits your range");
    expect(reasonLabelFor({ ko: "x", en: "Matches current demand: Skincare for drugstores" }, "BUYER").en).toBe("Matches your current demand: Skincare for drugstores");
  });

  it("translates every seeded brand request for buyers", () => {
    const seed = createSeed(new Date("2026-12-01T00:00:00Z"));
    const korean = seed.meetings.filter((m) => m.requestedBy === "EXPORTER").map((m) => m.message);
    for (const msg of korean) expect(demoTranslate(msg, "en"), msg).toBeTruthy();
    expect(demoTranslate("something a visitor typed", "en")).toBeNull();
  });

  it("gives the trial buyer new brand requests to answer", () => {
    const seed = createSeed(new Date("2026-12-01T00:00:00Z"));
    const mapleGlow = seed.buyers.find((b) => b.companyName.startsWith("Maple Glow"))!;
    const open = seed.meetings.filter((m) => m.buyerId === mapleGlow.id && m.status === "REQUESTED" && m.requestedBy === "EXPORTER");
    expect(open.length).toBeGreaterThanOrEqual(2);
  });

  it("does not show reward amounts in seeded buyer notifications", () => {
    const seed = createSeed(new Date("2026-12-01T00:00:00Z"));
    for (const n of seed.notifications.filter((x) => x.type === "REWARD_STATUS")) expect(n.body.en).not.toMatch(/\d+\s*USD|\$\d/);
  });
});

describe("meeting room script", () => {
  const seed = createSeed(new Date("2026-12-01T00:00:00Z"));
  const forProduct = (productId: string) => {
    const p = seed.products.find((x) => x.id === productId)!;
    const c = seed.companies.find((x) => x.id === p.companyId)!;
    const sp = { brand: c.brandName, productKo: p.name, productEn: p.nameEn, ingredients: p.keyIngredients, moq: p.moq, unitPrice: p.unitPrice ?? null, currency: p.currency, leadTimeDays: p.leadTimeDays, certifications: [...c.certifications, ...p.certifications] };
    return { p, c, lines: scenarioFor(sp), glossary: buildMeetingGlossary(seed.glossary_terms, c, [p]) };
  };

  it("keeps the original script for HANUL LAB", () => {
    const { lines } = forProduct(seed.products.find((p) => p.nameEn === "Cica Barrier Cream")!.id);
    expect(lines).toBe(DEMO_SCENARIO);
  });

  it("says each product's own brand, ingredients, MOQ, price and lead time", () => {
    const { p, lines } = forProduct(seed.products.find((x) => x.nameEn === "Melting Cleansing Balm")!.id);
    const text = lines.map((l) => `${l.source} ${l.translated}`).join(" ");
    expect(text).not.toMatch(/한울랩|Hanul Lab|Jihyun|김지현|시카 배리어 크림|Cica Barrier Cream|이로운결|Iroungyeol/);
    expect(text).toMatch(/IROUN/);
    expect(lines[0].source).toContain(`${p.name}을`);
    expect(lines[4].source).toContain(`${p.moq.toLocaleString("en-US")}개`);
    expect(lines[4].source).toContain(`${p.unitPrice!.toFixed(2)}달러`);
    expect(lines[2].translated).toMatch(/Ceramide/);
    expect(lines[8].corrected).toContain(`${Math.round(p.leadTimeDays / 7)} weeks`);
  });

  it("uses the right Korean particle", () => {
    const { lines } = forProduct(seed.products.find((x) => x.nameEn === "Glow Cushion SPF50+")!.id);
    expect(lines[0].source).toContain("SPF50+를");
  });

  it("flags only the planted slips for every brand's products", () => {
    for (const product of seed.products.filter((x) => x.companyId !== seed.companies[0].id)) {
      const { lines, glossary } = forProduct(product.id);
      const issues = lines.flatMap((l, i) => verifyTranslation(l.source, l.translated, l.lang, glossary).issues.map((x) => `${i}:${x.type}`));
      const allowed = new Set(["4:NUMBER_MISMATCH", "8:UNIT_MISMATCH", "2:TERM_MISSING"]);
      expect(issues.filter((x) => !allowed.has(x)), product.nameEn).toEqual([]);
    }
  });
});

describe("AI notes for the buyer", () => {
  const segs: TranscriptSegment[] = DEMO_SCENARIO.map((l, i) => ({ id: `s${i}`, meetingId: "m", speakerRole: l.speaker, sourceLang: l.lang, targetLang: l.lang === "ko" ? "en" : "ko", sourceText: l.source, translatedText: l.translated, correctedText: l.corrected, offsetMs: i, createdAt: "", updatedAt: "" }));

  it("reads Korean payment terms in English and the corrected lead time", () => {
    const terms = extractTradeTerms(segs);
    const pay = terms.filter((t) => t.field === "paymentTerms").map((t) => t.value).join();
    expect(pay).not.toMatch(/[가-힣]/);
    const notes = segs.map((s) => s.correctedText ?? s.translatedText).join(" ");
    expect(notes).not.toMatch(/4 days/);
  });

  it("lists each document once and each open term on one line", () => {
    const now = "2026-12-01T00:00:00Z";
    const t = (field: ExtractedTradeTerm["field"], value: string, id: string): ExtractedTradeTerm => ({ id, meetingId: "m", field, value, segmentIds: ["s1"], sourceQuote: "", status: "CANDIDATE", createdAt: now, updatedAt: now } as ExtractedTradeTerm);
    const draft = buildRuleSummary({ segments: segs, participants: [], productNames: [], heldAt: now, terms: [
      t("requiredDocuments", "CPNP, Certificate of Origin", "a"), t("requiredDocuments", "CPNP, MoCRA", "b"),
      t("exclusivity", "discussed", "c"), t("exclusivity", "discussed (Canada)", "d"),
    ] });
    expect(draft.discussedTerms.requiredDocuments!.text.en).toBe("Required documents: CPNP, Certificate of Origin, MoCRA");
    expect(draft.discussedTerms.exclusivity!.text.en).toMatch(/discussed \(Canada\)$/);
    expect(draft.open.filter((o) => o.text.en.startsWith("Required documents"))).toHaveLength(1);
    const share = draft.followUps.find((f) => f.text.en.startsWith("Share documents"))!;
    expect(share.text.en).toBe("Share documents: CPNP, Certificate of Origin, MoCRA");
  });
});
