import { describe, expect, it } from "vitest";
import { exporterActions, type HomeInput } from "@/features/home/next-actions";
import { homeActions } from "@/lib/services/home";
import { makeWorld, NOW } from "./helpers";
import type { Meeting } from "@/types/domain";

const base = (over: Partial<HomeInput> = {}): HomeInput => ({
  role: "EXPORTER", now: NOW, company: null, products: [{} as never], meetings: [], consents: [], summaries: [], deals: [], quotes: [], samples: [], tasks: [],
  buyerName: () => "Maple Glow", ...over,
});
const meeting = (over: Partial<Meeting>): Meeting => ({
  id: "m1", companyId: "c", buyerId: "b", productIds: [], requestedBy: "EXPORTER", requestedByUserId: "u", message: "", status: "SCHEDULED",
  proposals: [], scheduledAt: null, durationMin: 30, respondBy: NOW.toISOString(), roomName: "r", isDemo: true, createdAt: "", updatedAt: "", ...over,
});
const at = (min: number) => new Date(NOW.getTime() + min * 60_000).toISOString();

describe("exporter next actions", () => {
  it("puts 'join now' first when a meeting is starting", () => {
    const a = exporterActions(base({ meetings: [meeting({ scheduledAt: at(5) }), meeting({ id: "m2", status: "REQUESTED", requestedBy: "BUYER", respondBy: at(60) })] }));
    expect(a[0].kind).toBe("JOIN_MEETING");
    expect(a[0].href).toBe("/app/meetings/m1/room");
    expect(a.map((x) => x.kind)).toContain("ANSWER_REQUEST");
  });

  it("asks for consent before a meeting within 48h, but not after consenting", () => {
    const m = meeting({ scheduledAt: at(600) });
    expect(exporterActions(base({ meetings: [m] })).map((x) => x.kind)).toContain("GIVE_CONSENT");
    const given = exporterActions(base({ meetings: [m], consents: [{ id: "c", meetingId: "m1", role: "EXPORTER", userId: "u", transcription: true, storeTranscript: true, aiSummary: true, createdAt: "", updatedAt: "" }] }));
    expect(given.map((x) => x.kind)).not.toContain("GIVE_CONSENT");
  });

  it("does not ask the exporter to answer their own request", () => {
    expect(exporterActions(base({ meetings: [meeting({ status: "REQUESTED", requestedBy: "EXPORTER" })] })).map((x) => x.kind)).not.toContain("ANSWER_REQUEST");
  });

  it("raises a buyer-confirmed order above quotes and samples", () => {
    const a = exporterActions(base({
      deals: [{ id: "d", companyId: "c", buyerId: "b", productIds: [], meetingIds: [], title: "", stage: "NEGOTIATION", keyTerms: {}, files: [], orderConfirmedBy: ["BUYER"], isDemo: true, createdAt: "", updatedAt: "" }],
      quotes: [{ id: "q", productId: "p", companyId: "c", buyerId: "b", quantity: 800, currency: "USD", incoterm: "FOB", destination: "Busan", status: "REQUESTED", createdAt: "", updatedAt: "" }],
    }));
    expect(a.slice(0, 2).map((x) => x.kind)).toEqual(["CONFIRM_ORDER", "SEND_QUOTE"]);
  });

  it("suggests adding a product first when there are none", () => {
    expect(exporterActions(base({ products: [] })).map((x) => x.kind)).toContain("ADD_PRODUCT");
  });

  it("is served from stored data for the exporter only", async () => {
    const w = makeWorld();
    const r = await homeActions(w.exporter());
    expect(Array.isArray(r.actions)).toBe(true);
    expect(r.summary.products).toBeGreaterThan(0);
    await expect(homeActions(w.buyer())).rejects.toThrow();
  });
});
