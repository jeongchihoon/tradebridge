import { describe, expect, it } from "vitest";
import { LP_PRIVACY_VERSION } from "@/config/landing";
import { createMemoryLandingRepo } from "@/lib/repositories/landing";
import {
  classifyAdVariant, companyKey, isTestSubmission, purgeExpiredLandingData, recordLandingEvent, submitLandingApplication, type LandingEnv,
} from "@/lib/services/landing";
import { lpApplicationFields, lpApplicationSchema, lpEventSchema, parseContact } from "@/lib/validation/landing";

const AD_A = { utm_source: "facebook", utm_medium: "paid_social", utm_campaign: "buyer_validation", utm_content: "ad_a" };
const AD_B = { ...AD_A, utm_content: "ad_b" };
const prod: LandingEnv = { testEnvironment: false };
let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

const fields = {
  companyName: "한올코스메틱",
  contact: "jh.kim@hanol-cosmetic.co.kr",
  targetCountries: ["US", "JP", "US"],
  privacyConsent: true,
};

function application(over: Record<string, unknown> = {}) {
  return lpApplicationSchema.parse({
    sessionId: uuid(), visitorId: uuid(), utm: AD_A, fields, privacyVersion: LP_PRIVACY_VERSION, elapsedMs: 40_000, ...over,
  });
}

describe("ad variant attribution", () => {
  it("maps the two experiment links to ad_a / ad_b, case-insensitively", () => {
    expect(classifyAdVariant(AD_A)).toBe("ad_a");
    expect(classifyAdVariant(AD_B)).toBe("ad_b");
    expect(classifyAdVariant({ ...AD_B, utm_source: "Facebook", utm_content: "AD_B" })).toBe("ad_b");
  });
  it("keeps other campaigns and direct visits out of both arms", () => {
    expect(classifyAdVariant({})).toBe("direct");
    expect(classifyAdVariant(undefined)).toBe("direct");
    expect(classifyAdVariant({ ...AD_A, utm_campaign: "spring" })).toBe("other_campaign");
    expect(classifyAdVariant({ ...AD_A, utm_content: "ad_c" })).toBe("other_campaign");
    expect(classifyAdVariant({ utm_source: "instagram", utm_campaign: "buyer_validation", utm_content: "ad_a" })).toBe("other_campaign");
  });
});

describe("form validation (server and browser share it)", () => {
  it("cleans text, de-duplicates countries", () => {
    const r = lpApplicationFields.parse({ ...fields, companyName: "  한올\n  코스메틱 " });
    expect(r.companyName).toBe("한올 코스메틱");
    expect(r.targetCountries).toEqual(["US", "JP"]);
  });
  it("rejects missing consent, bad contact, empty company and unknown countries with Korean messages", () => {
    const r = lpApplicationFields.safeParse({ ...fields, privacyConsent: false, contact: "nope", companyName: "   ", targetCountries: ["XX"] });
    expect(r.success).toBe(false);
    const byField = Object.fromEntries(r.error!.issues.map((i) => [i.path[0], i.message]));
    expect(byField.privacyConsent).toContain("동의");
    expect(byField.contact).toContain("휴대폰");
    expect(byField.companyName).toContain("기업명");
    expect(byField.targetCountries).toBeDefined();
  });
  it("takes a mobile number or an email in one contact field", () => {
    expect(parseContact("010-1234-5678")).toEqual({ kind: "phone", value: "010-1234-5678" });
    expect(parseContact(" +82 10 1234 5678 ")).toEqual({ kind: "phone", value: "+82 10 1234 5678" });
    expect(parseContact("ceo@brand.kr")).toEqual({ kind: "email", value: "ceo@brand.kr" });
    expect(parseContact("1234")).toBeNull();
    expect(parseContact("ceo@")).toBeNull();
    expect(parseContact("010-abcd-5678")).toBeNull();
  });
  it("rejects events that only the server may record", () => {
    expect(lpEventSchema.safeParse({ sessionId: uuid(), visitorId: uuid(), event: "application_submitted" }).success).toBe(false);
    expect(lpEventSchema.safeParse({ sessionId: uuid(), visitorId: uuid(), event: "cta_click", ctaLocation: "hero" }).success).toBe(true);
    expect(lpEventSchema.safeParse({ sessionId: uuid(), visitorId: uuid(), event: "section_view", detail: "nowhere" }).success).toBe(false);
  });
});

describe("funnel events", () => {
  it("fixes the session's arm at the first page view, even if later calls carry other UTMs", async () => {
    const repo = createMemoryLandingRepo();
    const sessionId = uuid(), visitorId = uuid();
    await recordLandingEvent(repo, lpEventSchema.parse({ sessionId, visitorId, utm: AD_B, event: "page_view", referrer: "https://l.facebook.com/x?y" }), prod);
    await recordLandingEvent(repo, lpEventSchema.parse({ sessionId, visitorId, utm: {}, event: "cta_click", ctaLocation: "hero" }), prod);
    expect(repo.data.sessions).toHaveLength(1);
    expect(repo.data.sessions[0]).toMatchObject({ adVariant: "ad_b", referrerHost: "l.facebook.com", isTest: false });
    expect(repo.data.events.map((e) => [e.event, e.adVariant, e.ctaLocation])).toEqual([["page_view", "ad_b", null], ["cta_click", "ad_b", "hero"]]);
  });
  it("records how far visitors read: sections reached and visible time", async () => {
    const repo = createMemoryLandingRepo();
    const sessionId = uuid(), visitorId = uuid();
    const ev = (o: Record<string, unknown>) => recordLandingEvent(repo, lpEventSchema.parse({ sessionId, visitorId, utm: AD_A, ...o }), prod);
    await ev({ event: "page_view" });
    await ev({ event: "section_view", detail: "process" });
    await ev({ event: "engaged", detail: "30s" });
    expect(repo.data.events.slice(1).map((e) => [e.event, e.ctaLocation])).toEqual([["section_view", "process"], ["engaged", "30s"]]);
    // A detail that does not belong to the event is refused, not stored under the wrong meaning.
    await expect(ev({ event: "section_view", detail: "30s" })).rejects.toThrow();
    await expect(ev({ event: "engaged" })).rejects.toThrow();
  });

  it("does not let another browser write into an existing session", async () => {
    const repo = createMemoryLandingRepo();
    const sessionId = uuid();
    await recordLandingEvent(repo, lpEventSchema.parse({ sessionId, visitorId: uuid(), utm: AD_A, event: "page_view" }), prod);
    await recordLandingEvent(repo, lpEventSchema.parse({ sessionId, visitorId: uuid(), utm: AD_B, event: "page_view" }), { ...prod, newId: uuid });
    expect(repo.data.sessions.map((s) => s.adVariant)).toEqual(["ad_a", "ad_b"]);
  });
});

describe("applications", () => {
  it("stores the application with its arm and records the conversion event", async () => {
    const repo = createMemoryLandingRepo();
    const r = await submitLandingApplication(repo, application(), prod);
    expect(r.duplicate).toBe(false);
    const a = repo.data.applications[0];
    expect(a).toMatchObject({
      adVariant: "ad_a", firstAdVariant: "ad_a", crossExposed: false, isTest: false, isDuplicate: false, freeEmailDomain: false, privacyPolicyVersion: LP_PRIVACY_VERSION,
      workEmail: "jh.kim@hanol-cosmetic.co.kr", contactPhone: null, contactName: null, jobTitle: null, exportStatus: null,
    });
    expect(a.targetCountries).toEqual(["US", "JP"]);
    expect(repo.data.events.at(-1)).toMatchObject({ event: "application_submitted", adVariant: "ad_a" });
  });

  it("flags repeat applications by email, phone or company name and points at the first one", async () => {
    const repo = createMemoryLandingRepo();
    await submitLandingApplication(repo, application(), prod);
    const first = repo.data.applications[0].id;
    const byEmail = await submitLandingApplication(repo, application({ fields: { ...fields, companyName: "다른회사" } }), prod);
    const byCompany = await submitLandingApplication(repo, application({ fields: { ...fields, companyName: "(주) 한올 코스메틱", contact: "other@hanol.kr" } }), prod);
    expect(byEmail.duplicate && byCompany.duplicate).toBe(true);
    expect(repo.data.applications.slice(1).map((a) => a.duplicateOf)).toEqual([first, first]);

    const phoneFirst = await submitLandingApplication(repo, application({ fields: { ...fields, companyName: "세번째", contact: "010-2222-3333" } }), prod);
    const phoneAgain = await submitLandingApplication(repo, application({ fields: { ...fields, companyName: "네번째", contact: "01022223333" } }), prod);
    expect([phoneFirst.duplicate, phoneAgain.duplicate]).toEqual([false, true]);
    expect(repo.data.applications.at(-1)).toMatchObject({ contactPhone: "01022223333", phoneNormalized: "01022223333", workEmail: null, emailNormalized: null });
  });

  it("records first-touch arm and cross exposure when one browser came from both ads", async () => {
    const repo = createMemoryLandingRepo();
    const visitorId = uuid();
    await recordLandingEvent(repo, lpEventSchema.parse({ sessionId: uuid(), visitorId, utm: AD_A, event: "page_view" }), prod);
    await submitLandingApplication(repo, application({ visitorId, utm: AD_B }), prod);
    expect(repo.data.applications[0]).toMatchObject({ adVariant: "ad_b", firstAdVariant: "ad_a", crossExposed: true });
  });

  it("marks test data: test environment, ?lp_test=1, reserved domains, test company names", async () => {
    expect(isTestSubmission({}, { testEnvironment: true })).toBe(true);
    expect(isTestSubmission({ testFlag: true }, prod)).toBe(true);
    expect(isTestSubmission({ email: "a@example.com" }, prod)).toBe(true);
    expect(isTestSubmission({ companyName: "테스트 화장품" }, prod)).toBe(true);
    expect(isTestSubmission({ companyName: "Test Co" }, prod)).toBe(true);
    expect(isTestSubmission({ companyName: "Contest Beauty", email: "a@contest.kr" }, prod)).toBe(false);
    const repo = createMemoryLandingRepo();
    await submitLandingApplication(repo, application({ testFlag: true }), prod);
    expect(repo.data.applications[0].isTest).toBe(true);
    expect(repo.data.sessions[0].isTest).toBe(true);
  });

  it("flags free mailbox domains without rejecting them", async () => {
    const repo = createMemoryLandingRepo();
    await submitLandingApplication(repo, application({ fields: { ...fields, contact: "Brand.Owner@Naver.com" } }), prod);
    expect(repo.data.applications[0]).toMatchObject({ freeEmailDomain: true, emailNormalized: "brand.owner@naver.com" });
  });

  it("answers bots like people but stores nothing (hidden field or instant submit)", async () => {
    const repo = createMemoryLandingRepo();
    expect((await submitLandingApplication(repo, application({ website: "spam.example" }), prod)).ok).toBe(true);
    expect((await submitLandingApplication(repo, application({ elapsedMs: 300 }), prod)).ok).toBe(true);
    expect(repo.data.applications).toHaveLength(0);
    expect(repo.data.sessions).toHaveLength(0);
  });

  it("deletes applications after the retention date and old anonymous sessions", async () => {
    const repo = createMemoryLandingRepo();
    await submitLandingApplication(repo, application(), { ...prod, now: () => new Date("2026-12-02T00:00:00Z") });
    expect(await purgeExpiredLandingData(repo, new Date("2027-11-30T00:00:00Z"))).toEqual({ applications: 0, sessions: 0 });
    expect(await purgeExpiredLandingData(repo, new Date("2028-01-15T00:00:00Z"))).toEqual({ applications: 1, sessions: 1 });
    expect(repo.data.events).toHaveLength(0);
  });

  it("normalizes company names for duplicate checks", () => {
    expect(companyKey("(주)한올 코스메틱")).toBe(companyKey("한올코스메틱 주식회사"));
    expect(companyKey("Hanol Co., Ltd.")).toBe(companyKey("HANOL"));
  });
});
