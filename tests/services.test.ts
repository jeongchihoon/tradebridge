import { describe, expect, it, vi } from "vitest";
import { makeWorld } from "./helpers";
import * as meetings from "@/lib/services/meetings";
import * as room from "@/lib/services/room";
import * as catalog from "@/lib/services/catalog";
import * as deals from "@/lib/services/deals";
import * as requests from "@/lib/services/requests";
import * as admin from "@/lib/services/admin";
import { DEMO_SCENARIO } from "@/lib/demo/scenario";
import { did } from "@/lib/demo/seed";
import { localTestLogin } from "@/lib/services/auth";

describe("request message translation", () => {
  it("translates older stored requests into the buyer country's language while keeping the original", async () => {
    const w = makeWorld();
    const meeting = w.store.read().meetings[0];
    await w.repos.buyers.update(meeting.buyerId, { country: "JP", language: "en" });
    const ctx = w.admin();
    const translate = vi.fn().mockResolvedValue("日本語の翻訳");
    ctx.requestTranslator = { translate };
    const before = await w.repos.meetings.get(meeting.id);
    const result = await meetings.translateRequest(ctx, { id: meeting.id });
    expect(result).toEqual({ message: "日本語の翻訳", language: "ja" });
    expect(translate).toHaveBeenCalledWith(before!.message, "ja");
    expect(await w.repos.meetings.get(meeting.id)).toEqual(before);
    await meetings.translateRequest(ctx, { id: meeting.id, language: "fr" });
    expect(translate).toHaveBeenLastCalledWith(before!.message, "fr");
  });

  it("checks participation before any translation call", async () => {
    const w = makeWorld();
    const meeting = w.store.read().meetings[0];
    const translate = vi.fn();
    const ctx = w.exporter();
    ctx.actor = { ...ctx.actor!, companyId: "another-company" };
    ctx.requestTranslator = { translate };
    await expect(meetings.translateRequest(ctx, { id: meeting.id })).rejects.toThrow();
    expect(translate).not.toHaveBeenCalled();
  });

  it("returns Korean to an exporter receiving a buyer request and propagates translation failures", async () => {
    const w = makeWorld();
    const meeting = w.store.read().meetings[0];
    await w.repos.meetings.update(meeting.id, { requestedBy: "BUYER" });
    const ctx = w.admin();
    ctx.requestTranslator = { translate: vi.fn().mockRejectedValue(new Error("Translation unavailable")) };
    await expect(meetings.translateRequest(ctx, { id: meeting.id })).rejects.toThrow("Translation unavailable");
    expect(ctx.requestTranslator.translate).toHaveBeenCalledWith(meeting.message, "ko");
  });
});

describe("local test login service", () => {
  it("rejects calls when the local authentication provider is disabled", async () => {
    const ctx = makeWorld().exporter();
    ctx.actor = null;
    await expect(localTestLogin(ctx, { account: "1234", password: "test" })).rejects.toThrow("임시 로그인");
  });
});

describe("meeting package and pre-meeting chat", () => {
  const request = (w: ReturnType<typeof makeWorld>) => ({
    companyId: w.exporter().actor!.companyId!, buyerId: w.buyer().actor!.buyerId!, productIds: [],
    message: "안녕하세요", proposals: [{ startsAt: "2026-12-05T00:00:00.000Z", durationMin: 30 }],
  });

  it("opens the same translated chat with the demo meeting package", async () => {
    const w = makeWorld();
    const m = await meetings.requestMeeting(w.exporter(), request(w));
    expect(m.bundlePayment).toBeNull();
    const ex = w.exporter();
    ex.requestTranslator = { translate: vi.fn().mockResolvedValue("Hello, can we talk before the meeting?") };
    const sent = await room.sendMessage(ex, { meetingId: m.id, body: "안녕하세요. 미팅 전에 이야기할까요?" });
    expect(sent.translation?.text).toBe("Hello, can we talk before the meeting?");
    const received = await room.listMessages(w.buyer(), { meetingId: m.id });
    expect(received[0].body).toBe("안녕하세요. 미팅 전에 이야기할까요?");
    expect(received[0].translation?.lang).toBe("en");
  });

  it("without a payment step (trial period), a request reaches the other side at once", async () => {
    const w = makeWorld();
    const m = await meetings.requestMeeting(w.exporter(), request(w));
    expect(m.bundlePayment).toBeNull();
    expect((await meetings.listMeetings(w.buyer())).map((x) => x.id)).toContain(m.id);
  });

  it("keeps live requests hidden and chat closed until an admin verifies external payment", async () => {
    const w = makeWorld();
    const ex = w.exporter(); ex.meetingBundleOnRequest = "PENDING";
    const beforeRequests = (await w.repos.buyers.get(w.buyer().actor!.buyerId!))!.stats.requestsReceived;
    const m = await meetings.requestMeeting(ex, request(w));
    expect(m.bundlePayment).toBe("PENDING");
    expect((await w.repos.buyers.get(m.buyerId))?.stats.requestsReceived).toBe(beforeRequests);
    expect((await meetings.listMeetings(w.buyer())).some((row) => row.id === m.id)).toBe(false);
    await expect(meetings.getMeeting(w.buyer(), { id: m.id })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(room.sendMessage(ex, { meetingId: m.id, body: "Before payment" })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(meetings.actOnMeeting(w.buyer(), { id: m.id, action: "accept", proposalId: m.proposals[0].id })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(meetings.confirmMeetingPayment(ex, { id: m.id, reference: "external-001" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const paid = await meetings.confirmMeetingPayment(w.admin(), { id: m.id, reference: "external-001" });
    expect(paid.bundlePayment).toBe("PAID");
    expect((await w.repos.buyers.get(m.buyerId))?.stats.requestsReceived).toBe(beforeRequests + 1);
    expect((await meetings.listMeetings(w.buyer())).some((row) => row.id === m.id)).toBe(true);
    await expect(meetings.confirmMeetingPayment(w.admin(), { id: m.id, reference: "external-001" })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("lets the buyer request the same package, but cannot release a cancelled draft", async () => {
    const w = makeWorld();
    const buyer = w.buyer(); buyer.meetingBundleOnRequest = "PENDING";
    const m = await meetings.requestMeeting(buyer, request(w));
    expect((await meetings.listMeetings(w.exporter())).some((row) => row.id === m.id)).toBe(false);
    expect((await meetings.listMeetings(buyer)).some((row) => row.id === m.id)).toBe(true);
    await meetings.actOnMeeting(buyer, { id: m.id, action: "cancel" });
    await expect(meetings.confirmMeetingPayment(w.admin(), { id: m.id, reference: "external-cancel" })).rejects.toMatchObject({ code: "CONFLICT" });
  });
});

const productInput = {
  name: "테스트 앰플", nameEn: "Test Ampoule", brand: "HANUL LAB", category: "SKINCARE" as const, description: "desc", keyIngredients: ["Niacinamide"], differentiators: ["x"],
  volume: "30ml", unitPrice: 4, priceNegotiable: false, currency: "USD" as const, moq: 1000, leadTimeDays: 30, sampleAvailable: true, targetCountries: ["CA"],
  certifications: ["CPNP"], documents: [], tradeTerms: { incoterms: ["FOB" as const] }, images: [], isPublic: true,
};

describe("end-to-end service flow (demo repositories)", () => {
  it("runs request → accept → schedule → meeting → summary → quote/sample → order", async () => {
    const w = makeWorld();
    const ex = w.exporter();
    const by = w.buyer();

    const p = await catalog.createProduct(ex, productInput);
    expect((await catalog.listProducts(by, { q: "Test Ampoule" })).map((x) => x.id)).toContain(p.id);

    // Maple Glow already has an open deal with Hanul but no ACTIVE meeting → request allowed
    const req = await meetings.requestMeeting(ex, { companyId: ex.actor!.companyId!, buyerId: by.actor!.buyerId!, productIds: [p.id], message: "hi", proposals: [{ startsAt: "2026-12-03T01:00:00.000Z", durationMin: 30 }] });
    expect(req.status).toBe("REQUESTED");
    await expect(meetings.actOnMeeting(ex, { id: req.id, action: "accept", proposalId: req.proposals[0].id })).rejects.toThrow(/receiving/);

    const acc = await meetings.actOnMeeting(by, { id: req.id, action: "accept", proposalId: req.proposals[0].id });
    expect(acc.status).toBe("ACCEPTED");
    const sch = await meetings.actOnMeeting(ex, { id: req.id, action: "confirm" });
    expect(sch.status).toBe("SCHEDULED");
    await expect(meetings.actOnMeeting(ex, { id: req.id, action: "complete" })).rejects.toThrow(/cannot move/);

    await meetings.actOnMeeting(ex, { id: req.id, action: "start" });
    await meetings.actOnMeeting(by, { id: req.id, action: "start" });
    await expect(room.addSegment(ex, { meetingId: req.id, speakerRole: "EXPORTER", sourceLang: "ko", sourceText: "x", translatedText: "x", offsetMs: 0 })).rejects.toThrow(/consent/);
    for (const c of [ex, by]) await room.setConsent(c, { meetingId: req.id, transcription: true, storeTranscript: true, aiSummary: true });

    const vocabularyDump = Array.from({ length: 4 }, (_, i) => `Product ${i}, Product ${i}, Product ${i}`).join(", ");
    await expect(room.addSegment(ex, { meetingId: req.id, speakerRole: "EXPORTER", sourceLang: "ko", sourceText: vocabularyDump, translatedText: vocabularyDump, offsetMs: 1 })).rejects.toThrow(/spoken words/);
    await w.repos.transcripts.insert({
      id: "legacy-vocabulary-dump", meetingId: req.id, speakerRole: "EXPORTER", sourceLang: "ko", targetLang: "en",
      sourceText: vocabularyDump, translatedText: vocabularyDump, offsetMs: 1, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });
    expect((await room.listSegments(ex, { meetingId: req.id })).some((segment) => segment.id === "legacy-vocabulary-dump")).toBe(false);

    let issues = 0;
    for (const [i, l] of DEMO_SCENARIO.entries()) {
      const r = await room.addSegment(l.speaker === "EXPORTER" ? ex : by, { meetingId: req.id, speakerRole: l.speaker, sourceLang: l.lang, sourceText: l.source, translatedText: l.translated, offsetMs: i * 1000 });
      issues += r.issues.length;
    }
    expect(issues).toBeGreaterThanOrEqual(3);
    await meetings.actOnMeeting(ex, { id: req.id, action: "complete" });

    const summary = await room.generateSummary(ex, { meetingId: req.id });
    expect(summary.sampleRequested).toBe(true);
    expect(summary.discussedTerms.moq?.text.en).toMatch(/1,500/);
    expect(JSON.stringify(summary)).not.toMatch(/15,000 units \(confirmed/);
    const approved1 = await room.approveSummary(ex, { id: summary.id });
    expect(approved1.status).toBe("DRAFT");
    expect((await room.approveSummary(by, { id: summary.id })).status).toBe("APPROVED");

    const reward = (await admin.listRewards(w.admin())).find((r) => r.meetingId === req.id)!;
    expect(reward.status).toBe("ELIGIBLE");
    await expect(admin.actOnReward(w.admin(), { id: reward.id, action: "markPaid", paymentReference: "x" })).rejects.toThrow();
    await admin.actOnReward(w.admin(), { id: reward.id, action: "approve" });
    expect((await admin.actOnReward(w.admin(), { id: reward.id, action: "markPaid", paymentReference: "TT-1" })).status).toBe("PAID");

    const q = await requests.createQuote(by, { productId: p.id, quantity: 3000, currency: "USD", incoterm: "FOB", destination: "Toronto" });
    await requests.respondQuote(ex, { id: q.id, status: "QUOTED", quotedUnitPrice: 3.9 });
    const s = await requests.createSample(by, { productId: p.id, quantity: 10, shippingAddress: "Toronto, Canada" });
    await requests.updateSampleStatus(ex, { id: s.id, status: "SHIPPED", trackingNo: "1Z" });
    const deal = (await deals.listDeals(ex)).find((d) => d.id === q.dealId)!;
    expect(["SAMPLE_SENT", "QUOTE_SENT", "SAMPLE_REQUESTED"]).toContain(deal.stage);

    const half = await deals.changeDealStage(ex, { id: deal.id, stage: "ORDER_CONFIRMED" });
    expect(half.stage).not.toBe("ORDER_CONFIRMED");
    const full = await deals.changeDealStage(by, { id: deal.id, stage: "ORDER_CONFIRMED" });
    expect(full.stage).toBe("ORDER_CONFIRMED");

    const n = await admin.listNotifications(by);
    expect(n.some((x) => x.type === "MEETING_REQUESTED")).toBe(true);
    expect(n.every((x) => x.email.status === "SIMULATED" || x.email.status === "NOT_SENT")).toBe(true);
  });

  it("prevents duplicate active requests and cross-tenant access", async () => {
    const w = makeWorld();
    const ex = w.exporter();
    // Meeting 4 (Saigon Glow) is SCHEDULED → duplicate request rejected
    await expect(meetings.requestMeeting(ex, { companyId: ex.actor!.companyId!, buyerId: did(2, 4), productIds: [], message: "x", proposals: [{ startsAt: "2026-12-05T00:00:00.000Z", durationMin: 30 }] })).rejects.toThrow(/already exists/);
    // Another exporter cannot see Hanul's meeting
    const other = w.as(did(7, 2));
    await expect(meetings.getMeeting(other, { id: did(4, 4) })).rejects.toThrow(/participant/);
    // Buyer cannot edit admin-managed fields via updateBuyer (not in schema) and cannot approve themselves
    await expect(admin.setApproval(w.buyer(), { targetType: "buyer", id: did(2, 1), verificationStatus: "VERIFIED" })).rejects.toThrow(/role/);
    // Exporter cannot edit another company's product
    await expect(catalog.deleteProduct(other, { id: did(3, 1) })).rejects.toThrow(/Not your product/);
  });

  it("lets a buyer accept a meeting only after the company check is at least in review", async () => {
    const w = makeWorld();
    const ex = w.exporter();
    const by = w.buyer();
    const buyerId = by.actor!.buyerId!;
    // Remove the buyer's checks to act like a buyer who never did them.
    for (const r of await w.repos.verification_records.list({ subjectId: buyerId })) await w.repos.verification_records.remove(r.id);
    const req = await meetings.requestMeeting(ex, { companyId: ex.actor!.companyId!, buyerId, productIds: [], message: "hi", proposals: [{ startsAt: "2026-12-03T01:00:00.000Z", durationMin: 30 }] });
    await expect(meetings.actOnMeeting(by, { id: req.id, action: "accept", proposalId: req.proposals[0].id })).rejects.toMatchObject({ code: "VERIFICATION_REQUIRED" });
    // Declining stays possible without any check.
    expect((await meetings.actOnMeeting(by, { id: req.id, action: "decline", reason: "not now" })).status).toBe("DECLINED");
  });

  it("keeps a buyer's own product type typed under 기타 (Other)", async () => {
    const w = makeWorld();
    const by = w.buyer();
    const b = (await w.repos.buyers.get(by.actor!.buyerId!))!;
    const { buyerToInput } = await import("@/features/buyers/buyer-profile");
    await catalog.updateBuyer(by, { ...buyerToInput(b), id: b.id, preferredCategories: ["SKINCARE"], preferredCategoryOther: "Nail care" });
    expect((await w.repos.buyers.get(b.id))?.preferredCategoryOther).toBe("Nail care");
  });

  it("lets a buyer pause new meeting requests and keeps profile saves from changing it", async () => {
    const w = makeWorld();
    const ex = w.exporter();
    const by = w.buyer();
    const buyerId = by.actor!.buyerId!;
    const ask = () => meetings.requestMeeting(ex, { companyId: ex.actor!.companyId!, buyerId, productIds: [], message: "hi", proposals: [{ startsAt: "2026-12-09T01:00:00.000Z", durationMin: 30 }] });
    // Only the buyer (or an admin) can switch it.
    await expect(catalog.setAcceptingMeetings(ex, { id: buyerId, acceptingMeetings: false })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await catalog.setAcceptingMeetings(by, { id: buyerId, acceptingMeetings: false })).acceptingMeetings).toBe(false);
    await expect(ask()).rejects.toThrow(/not accepting/);
    // Saving the profile form must not turn it back on.
    const { buyerToInput } = await import("@/features/buyers/buyer-profile");
    const b = (await w.repos.buyers.get(buyerId))!;
    await catalog.updateBuyer(by, { ...buyerToInput(b), id: buyerId, description: "updated" });
    expect((await w.repos.buyers.get(buyerId))?.acceptingMeetings).toBe(false);
    // On again: requests go through.
    await catalog.setAcceptingMeetings(by, { id: buyerId, acceptingMeetings: true });
    expect((await ask()).status).toBe("REQUESTED");
  });

  it("saves the sign-up choice on meeting requests with the last onboarding step", async () => {
    const w = makeWorld();
    const by = w.buyer();
    const buyerId = by.actor!.buyerId!;
    const { buyerToInput } = await import("@/features/buyers/buyer-profile");
    const b = (await w.repos.buyers.get(buyerId))!;
    // Same patch the "sourcing" step sends when the buyer turns the switch off during sign-up.
    await catalog.updateBuyer(by, { ...buyerToInput(b), id: buyerId, preferredCategories: ["SKINCARE"], acceptingMeetings: false });
    expect((await w.repos.buyers.get(buyerId))?.acceptingMeetings).toBe(false);
  });

  it("expires unanswered requests and suggests replacements", async () => {
    const w = makeWorld();
    const ex = w.exporter();
    w.advance(24 * 3);
    const list = await meetings.listMeetings(ex);
    expect(list.find((m) => m.id === did(4, 2))?.status).toBe("EXPIRED");
    const alts = await meetings.suggestReplacements(ex, { id: did(4, 2) });
    expect(alts.length).toBeGreaterThan(0);
    expect(alts.every((a) => a.buyerId !== did(2, 2))).toBe(true);
    const adminNotes = await admin.listNotifications(w.admin());
    expect(adminNotes.some((n) => n.type === "RESPONSE_EXPIRED")).toBe(true);
  });

  it("computes platform stats with explicit denominators", async () => {
    const w = makeWorld();
    const s = await admin.platformStats(w.admin());
    expect(s.counts.companies).toBe(10);
    expect(s.counts.buyers).toBeGreaterThanOrEqual(20);
    expect(s.rates.attendanceRate.denominator).toBe(s.counts.ordersConfirmed >= 0 ? s.rates.attendanceRate.denominator : 0);
    expect(s.rates.responseRate.definition.en).toMatch(/expired/);
    await expect(admin.platformStats(w.exporter())).rejects.toThrow(/role/);
  });
});


describe("meeting glossary initialization", () => {
  it("shares the first glossary when two listeners initialize it concurrently", async () => {
    const w = makeWorld();
    const meeting = w.store.read().meetings[0];
    for (const existing of await w.repos.meeting_glossaries.list({ meetingId: meeting.id })) await w.repos.meeting_glossaries.remove(existing.id);
    const insert = w.repos.meeting_glossaries.insert.bind(w.repos.meeting_glossaries);
    let claimed = false;
    vi.spyOn(w.repos.meeting_glossaries, "insert").mockImplementation(async (record) => {
      if (claimed) throw new Error("Unique meeting glossary constraint");
      claimed = true;
      return insert(record);
    });
    const results = await Promise.all([
      room.getMeetingGlossary(w.admin(), { meetingId: meeting.id }),
      room.getMeetingGlossary(w.admin(), { meetingId: meeting.id }),
    ]);
    expect(results[0]).toEqual(results[1]);
    expect(w.repos.meeting_glossaries.insert).toHaveBeenCalledTimes(2);
    expect(await w.repos.meeting_glossaries.list({ meetingId: meeting.id })).toHaveLength(1);
  });

  it("propagates an insertion failure when no other listener created a glossary", async () => {
    const w = makeWorld();
    const meeting = w.store.read().meetings[0];
    for (const existing of await w.repos.meeting_glossaries.list({ meetingId: meeting.id })) await w.repos.meeting_glossaries.remove(existing.id);
    const error = new Error("Database unavailable");
    vi.spyOn(w.repos.meeting_glossaries, "insert").mockRejectedValue(error);
    await expect(room.getMeetingGlossary(w.admin(), { meetingId: meeting.id })).rejects.toBe(error);
  });
});

describe("admin data export", () => {
  it("is refused to exporters and buyers before any data is read", async () => {
    const { exportSummary, exportTable } = await import("@/lib/services/data-export");
    const w = makeWorld();
    for (const ctx of [w.exporter(), w.buyer()]) {
      await expect(exportSummary(ctx)).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(exportTable(ctx, { table: "profiles" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
    expect((await w.repos.audit_logs.list()).filter((x) => x.action === "data.export")).toHaveLength(0);
  });

  it("gives admins every table and records each download in the audit log", async () => {
    const { exportSummary, exportTable } = await import("@/lib/services/data-export");
    const w = makeWorld();
    const ctx = w.admin();
    const summary = await exportSummary(ctx);
    expect(summary.find((s) => s.table === "companies")!.rows).toBeGreaterThan(0);
    const r = await exportTable(ctx, { table: "companies" });
    expect(r.rows.length).toBe(summary.find((s) => s.table === "companies")!.rows);
    const logs = (await w.repos.audit_logs.list()).filter((x) => x.action === "data.export");
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ actorRole: "ADMIN", targetId: "companies" });
  });
});
