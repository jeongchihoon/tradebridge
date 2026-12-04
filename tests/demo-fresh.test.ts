import { describe, expect, it } from "vitest";
import { createSeed, DEMO_PERSONAS } from "@/lib/demo/seed";
import { FRESH_PERSONAS, isFreshPersona, resetFreshPersona } from "@/lib/demo/fresh";
import type { Company, Meeting } from "@/types/domain";

const now = new Date("2026-12-04T00:00:00Z");

describe("DEMO start-from-scratch personas", () => {
  it("are not in the seed, so seed IDs and persona pickers are unchanged", () => {
    const seed = createSeed(now);
    expect(seed.profiles.some((p) => isFreshPersona(p.id))).toBe(false);
    expect(isFreshPersona(DEMO_PERSONAS.exporter)).toBe(false);
  });

  it("creates a bare account with no company, so the app opens step 1 of the setup", () => {
    const data = resetFreshPersona(createSeed(now), "EXPORTER", now);
    const p = data.profiles.find((x) => x.id === FRESH_PERSONAS.EXPORTER)!;
    expect(p.role).toBe("EXPORTER");
    expect(p.companyId ?? null).toBeNull();
  });

  it("clears what the persona made last time and leaves seeded data alone", () => {
    const seed = createSeed(now);
    const first = resetFreshPersona(seed, "EXPORTER", now);
    const companyId = "fresh-company";
    const made: typeof first = {
      ...first,
      profiles: first.profiles.map((p) => (p.id === FRESH_PERSONAS.EXPORTER ? { ...p, companyId } : p)),
      companies: [...first.companies, { ...first.companies[0], id: companyId } as Company],
      products: [...first.products, { ...first.products[0], id: "fresh-product", companyId }],
      meetings: [...first.meetings, { ...first.meetings[0], id: "fresh-meeting", companyId } as Meeting],
      meeting_messages: [...first.meeting_messages, { ...first.meeting_messages[0], id: "fresh-msg", meetingId: "fresh-meeting" }],
      onboarding_progress: [...first.onboarding_progress, { id: FRESH_PERSONAS.EXPORTER, role: "EXPORTER", step: 5, doneSteps: [], completedAt: now.toISOString(), createdAt: now.toISOString(), updatedAt: now.toISOString() }],
    };
    const again = resetFreshPersona(made, "EXPORTER", now);
    expect(again.companies.find((c) => c.id === companyId)).toBeUndefined();
    expect(again.products.find((p) => p.id === "fresh-product")).toBeUndefined();
    expect(again.meetings.find((m) => m.id === "fresh-meeting")).toBeUndefined();
    expect(again.meeting_messages.find((m) => m.id === "fresh-msg")).toBeUndefined();
    expect(again.onboarding_progress.find((o) => o.id === FRESH_PERSONAS.EXPORTER)).toBeUndefined();
    expect(again.profiles.find((p) => p.id === FRESH_PERSONAS.EXPORTER)?.companyId ?? null).toBeNull();
    // seeded rows untouched
    expect(again.companies).toHaveLength(seed.companies.length);
    expect(again.products).toHaveLength(seed.products.length);
    expect(again.meetings).toHaveLength(seed.meetings.length);
    expect(again.profiles.filter((p) => !isFreshPersona(p.id))).toEqual(seed.profiles);
  });

  it("a new buyer starts without a buyer profile", () => {
    const data = resetFreshPersona(createSeed(now), "BUYER", now);
    const p = data.profiles.find((x) => x.id === FRESH_PERSONAS.BUYER)!;
    expect(p.role).toBe("BUYER");
    expect(p.buyerId ?? null).toBeNull();
  });
});
