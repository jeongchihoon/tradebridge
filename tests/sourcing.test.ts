import { describe, expect, it } from "vitest";
import { createDemand, listDemands, listVerifications, submitFeedback, updateDemand, upsertVerification, setOpsCost } from "@/lib/services/sourcing";
import { getBuyer, listProducts } from "@/lib/services/catalog";
import { actOnMeeting } from "@/lib/services/meetings";
import { platformStats } from "@/lib/services/admin";
import { makeWorld, NOW } from "./helpers";

const demandInput = { title: "Toner pads", categories: ["SKINCARE" as const], countries: [], channels: [], priceRange: { currency: "USD" as const }, quantity: {}, quantityUndecided: true, timing: null, requiredCertifications: [], notes: "", status: "ACTIVE" as const };

describe("buyer demand", () => {
  it("lets a buyer manage only their own demand and refreshes the confirmation date", async () => {
    const w = makeWorld();
    const buyer = w.buyer();
    const mine = buyer.actor!.buyerId!;
    const d = await createDemand(buyer, { ...demandInput, buyerId: mine });
    const other = w.store.read().buyers.find((b) => b.id !== mine)!;
    await expect(createDemand(buyer, { ...demandInput, buyerId: other.id })).rejects.toThrow();
    await expect(updateDemand(w.exporter(), { id: d.id, status: "CLOSED" })).rejects.toThrow();
    w.advance(48);
    const u = await updateDemand(w.buyer(), { id: d.id, reconfirm: true });
    expect(u.lastConfirmedAt > d.lastConfirmedAt).toBe(true);
  });

  it("shows exporters only ACTIVE demand", async () => {
    const w = makeWorld();
    const mine = w.buyer().actor!.buyerId!;
    const d = await createDemand(w.buyer(), { ...demandInput, buyerId: mine });
    await updateDemand(w.buyer(), { id: d.id, status: "PAUSED" });
    const seen = await listDemands(w.exporter(), { buyerId: mine });
    expect(seen.find((x) => x.id === d.id)).toBeUndefined();
  });
});

describe("verification", () => {
  it("never lets a profile owner mark an item verified", async () => {
    const w = makeWorld();
    const mine = w.buyer().actor!.buyerId!;
    await expect(upsertVerification(w.buyer(), { subjectType: "buyer", subjectId: mine, item: "SALES_CHANNELS", status: "VERIFIED", source: "me", evidence: [] })).rejects.toThrow(/operations team/);
    const r = await upsertVerification(w.buyer(), { subjectType: "buyer", subjectId: mine, item: "SALES_CHANNELS", status: "EVIDENCE_SUBMITTED", source: "store links", evidence: [{ name: "invoice.pdf", url: "x", size: 1, mimeType: "application/pdf" }], note: "internal" });
    expect(r.checkedAt).toBeNull();
    const reviewed = await upsertVerification(w.admin(), { subjectType: "buyer", subjectId: mine, item: "SALES_CHANNELS", status: "VERIFIED", source: "store links checked", evidence: [] });
    expect(reviewed.checkedAt).not.toBeNull();
    expect(reviewed.evidence).toHaveLength(1); // kept from the submission
  });

  it("hides evidence files and notes from other members by default", async () => {
    const w = makeWorld();
    const mine = w.buyer().actor!.buyerId!;
    await upsertVerification(w.buyer(), { subjectType: "buyer", subjectId: mine, item: "BRANDS_CARRIED", status: "EVIDENCE_SUBMITTED", source: "brand list", evidence: [{ name: "a.pdf", url: "x", size: 1, mimeType: "application/pdf" }], note: "secret" });
    const asOther = (await listVerifications(w.exporter(), { subjectType: "buyer", subjectId: mine })).find((v) => v.item === "BRANDS_CARRIED")!;
    expect(asOther.status).toBe("EVIDENCE_SUBMITTED");
    expect(asOther.evidence).toEqual([]);
    expect(asOther.note).toBeUndefined();
    const asOwner = (await listVerifications(w.buyer(), { subjectType: "buyer", subjectId: mine })).find((v) => v.item === "BRANDS_CARRIED")!;
    expect(asOwner.evidence).toHaveLength(1);
  });
});

describe("visibility", () => {
  it("hides a buyer's track record from non-counterparts and private prices from everyone else", async () => {
    const w = makeWorld();
    const mine = w.buyer().actor!.buyerId!;
    await w.repos.buyers.update(mine, { importTrackRecord: "USD 2M imports 2025", visibility: { pricing: "PRIVATE", trackRecord: "MATCHED", evidence: "PRIVATE" } });
    const outsider = w.store.read().profiles.find((p) => p.role === "EXPORTER" && !w.store.read().meetings.some((m) => m.buyerId === mine && m.companyId === p.companyId))!;
    const seen = await getBuyer(w.as(outsider.id), { id: mine });
    expect(seen.importTrackRecord).toBeUndefined();
    expect(seen.priceRange.min ?? null).toBeNull();
    expect((await getBuyer(w.buyer(), { id: mine })).importTrackRecord).toBe("USD 2M imports 2025");
  });

  it("hides product prices when the company keeps pricing private", async () => {
    const w = makeWorld();
    const cid = w.exporter().actor!.companyId!;
    await w.repos.companies.update(cid, { visibility: { pricing: "PRIVATE", trackRecord: "MATCHED", evidence: "PRIVATE" } });
    const asBuyer = (await listProducts(w.buyer(), { companyId: cid })).filter((p) => p.isPublic);
    expect(asBuyer.length).toBeGreaterThan(0);
    expect(asBuyer.every((p) => p.unitPrice == null)).toBe(true);
    expect((await listProducts(w.exporter(), { companyId: cid })).some((p) => p.unitPrice != null)).toBe(true);
  });
});

describe("feedback, confirmation time, ops cost, metrics", () => {
  it("records confirmation time, accepts feedback only from participants, and reports metrics", async () => {
    const w = makeWorld();
    const m = w.store.read().meetings.find((x) => x.status === "ACCEPTED" && x.companyId === w.exporter().actor!.companyId)
      ?? w.store.read().meetings.find((x) => x.status === "ACCEPTED")!;
    const party = m.companyId === w.exporter().actor!.companyId ? w.exporter() : w.admin();
    const confirmed = await actOnMeeting(party, { id: m.id, action: "confirm" });
    expect(confirmed.confirmedAt).toBe(NOW.toISOString());
    const done = w.store.read().meetings.find((x) => x.status === "COMPLETED")!;
    const outsider = w.store.read().profiles.find((p) => p.role === "EXPORTER" && p.companyId !== done.companyId)!;
    await expect(submitFeedback(w.as(outsider.id), { meetingId: done.id, meetingHeld: true, matchFit: 5, translationQuality: 4, translationProblems: "", comment: "" })).rejects.toThrow();
    const partyCtx = w.store.read().profiles.find((p) => p.companyId === done.companyId)!;
    await submitFeedback(w.as(partyCtx.id), { meetingId: done.id, meetingHeld: true, matchFit: 4, translationQuality: 3, translationProblems: "MOQ heard as 15,000", comment: "" });
    await setOpsCost(w.admin(), { id: done.id, opsCostUsd: 12.5 });
    const st = await platformStats(w.admin());
    expect(st.validation.matchSatisfaction.value).toBe(4);
    expect(st.validation.costPerMeeting.value).toBe(12.5);
    expect(st.validation.requestToConfirmHours.sample).toBeGreaterThanOrEqual(1);
    expect(st.validation.feedbackWithTranslationProblems.value).toBe(1);
  });
});
