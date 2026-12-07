import { describe, expect, it } from "vitest";
import { makeWorld } from "./helpers";
import { DEMO_PERSONAS } from "@/lib/demo/seed";
import { FRESH_PERSONAS, resetFreshPersona } from "@/lib/demo/fresh";
import { DEMO_CLOSED_BRN } from "@/lib/providers/demo";
import * as catalog from "@/lib/services/catalog";
import * as meetings from "@/lib/services/meetings";
import * as sourcing from "@/lib/services/sourcing";
import * as verify from "@/lib/services/verify";
import { companyUpdateSchema } from "@/lib/validation/schemas";
import { domainsMatch, euVat, formatBrn, isLei, isValidBrn, trustState, withCheckDigit, workEmailProblem } from "@/features/verification/rules";
import type { ServiceContext } from "@/lib/services/context";

const BRN = withCheckDigit("220811234");

describe("verification rules", () => {
  it("checks the business-number check digit and formats it", () => {
    expect(isValidBrn("220-81-12341")).toBe(true);
    expect(isValidBrn("2208112342")).toBe(false);
    expect(isValidBrn("0000000000")).toBe(false);
    expect(isValidBrn("12345")).toBe(false);
    expect(formatBrn("2208112341")).toBe("220-81-12341");
    expect(formatBrn("2208")).toBe("220-8");
  });

  it("accepts only a mailbox on the company's own website domain", () => {
    expect(workEmailProblem("kim@hanul.co.kr", "https://www.hanul.co.kr")).toBeNull();
    expect(workEmailProblem("kim@mail.hanul.co.kr", "hanul.co.kr")).toBeNull();
    expect(workEmailProblem("kim@gmail.com", "hanul.co.kr")).toBe("FREE_MAIL");
    expect(workEmailProblem("kim@naver.com", "smartstore.naver.com/hanul")).toBe("FREE_MAIL");
    expect(workEmailProblem("kim@hanul.co.kr", "")).toBe("NO_WEBSITE");
    expect(workEmailProblem("kim@hanul.co.kr", "hanul.cafe24.com")).toBe("SHARED_WEBSITE");
    expect(workEmailProblem("kim@other.co.kr", "hanul.co.kr")).toBe("DOMAIN_MISMATCH");
    expect(workEmailProblem("not-an-email", "hanul.co.kr")).toBe("INVALID");
    // a public suffix is never a company domain
    expect(domainsMatch("co.kr", "hanul.co.kr")).toBe(false);
  });

  it("recognises LEI and EU VAT numbers for automatic registry lookups", () => {
    expect(isLei("5493001KJTIIGC8Y1R12")).toBe(true);
    expect(isLei("5493001KJTIIGC8Y1R13")).toBe(false);
    expect(euVat("DE 123456789", "DE")).toEqual({ country: "DE", number: "123456789" });
    expect(euVat("123456789", "FR")).toEqual({ country: "FR", number: "123456789" });
    expect(euVat("12345678", "CA")).toBeNull();
  });

  it("lets a request through only when both checks are at least in review", () => {
    expect(trustState([]).canRequest).toBe(false);
    expect(trustState([{ item: "BUSINESS_EXISTS", status: "VERIFIED" }, { item: "CONTACT_AFFILIATION", status: "EVIDENCE_SUBMITTED" }])).toMatchObject({ canRequest: true, verified: false });
    expect(trustState([{ item: "BUSINESS_EXISTS", status: "NEEDS_CHECK" }, { item: "CONTACT_AFFILIATION", status: "VERIFIED" }]).canRequest).toBe(false);
  });
});

/** A brand-new exporter (no company yet) in a seeded world. */
async function freshExporter(website = "https://freshbrand.example") {
  const w = makeWorld();
  w.store.write(resetFreshPersona(w.store.read(), "EXPORTER", new Date()));
  const ctx = () => w.as(FRESH_PERSONAS.EXPORTER);
  const input = companyUpdateSchema.parse({
    name: "새브랜드", nameEn: "Fresh Brand", brandName: "Fresh", description: "", location: "Seoul", website,
    contact: { name: "김담당", email: "kim@freshbrand.example" }, productCategories: [], currentExportCountries: [], targetCountries: [], targetChannels: [], certifications: [],
  });
  await catalog.createCompany(ctx(), input);
  const request = () => ({ companyId: ctx().actor!.companyId!, buyerId: w.buyer().actor!.buyerId!, productIds: [], message: "Hello", proposals: [{ startsAt: "2026-12-05T00:00:00.000Z", durationMin: 30 }] });
  return { w, ctx, request };
}
const code = async (p: Promise<unknown>) => p.then(() => "OK", (e: { code: string }) => e.code);

describe("company verification flow", () => {
  it("lists a new company right away; no one has to approve it by hand", async () => {
    const { w, ctx } = await freshExporter();
    const id = ctx().actor!.companyId!;
    expect((await w.repos.companies.get(id))!.approvalStatus).toBe("APPROVED");
    expect((await catalog.listCompanies(w.buyer())).map((c) => c.id)).toContain(id);
  });

  it("blocks a request until the business and the contact are checked, then lets it through", async () => {
    const { ctx, request } = await freshExporter();
    expect(await code(meetings.requestMeeting(ctx(), request()))).toBe("VERIFICATION_REQUIRED");

    const s1 = await verify.saveIdentity(ctx(), { registrationNumber: formatBrn(BRN), representativeName: "김대표", openingDate: "2019-03-02" });
    expect(s1.business).toBe("VERIFIED");
    expect(s1.contact).toBe("UNVERIFIED"); // sign-in email is on demo.example, not the company domain
    expect(await code(meetings.requestMeeting(ctx(), request()))).toBe("VERIFICATION_REQUIRED");

    expect(await verify.startWorkEmail(ctx(), { email: "kim@gmail.com" }).catch((e) => e.details)).toEqual({ problem: "FREE_MAIL" });
    expect(await verify.startWorkEmail(ctx(), { email: "kim@other.example" }).catch((e) => e.details)).toEqual({ problem: "DOMAIN_MISMATCH" });
    const ch = await verify.startWorkEmail(ctx(), { email: "kim@freshbrand.example" });
    expect(ch.sentTo).toBe("k••@freshbrand.example");
    expect(ch.previewCode).toMatch(/^\d{6}$/);
    const wrong = ch.previewCode === "000000" ? "111111" : "000000";
    expect(await verify.confirmWorkEmail(ctx(), { challengeId: ch.challengeId, code: wrong }).catch((e) => e.details)).toEqual({ left: 4 });
    const s2 = await verify.confirmWorkEmail(ctx(), { challengeId: ch.challengeId, code: ch.previewCode! });
    expect(s2).toMatchObject({ business: "VERIFIED", contact: "VERIFIED", verified: true });
    expect(await code(verify.confirmWorkEmail(ctx(), { challengeId: ch.challengeId, code: ch.previewCode! }))).toBe("CONFLICT"); // single use

    expect(await code(meetings.requestMeeting(ctx(), request()))).toBe("OK");
  });

  it("never stores the code itself and stops after five wrong codes", async () => {
    const { w, ctx } = await freshExporter();
    const ch = await verify.startWorkEmail(ctx(), { email: "kim@freshbrand.example" });
    const row = w.store.read().verification_challenges.find((c) => c.id === ch.challengeId)!;
    expect(JSON.stringify(row)).not.toContain(`"${ch.previewCode}"`);
    const wrong = ch.previewCode === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) await verify.confirmWorkEmail(ctx(), { challengeId: ch.challengeId, code: wrong }).catch(() => null);
    expect(await code(verify.confirmWorkEmail(ctx(), { challengeId: ch.challengeId, code: ch.previewCode! }))).toBe("RATE_LIMITED");
  });

  it("reports closed businesses and typos instead of passing them", async () => {
    const { ctx } = await freshExporter();
    expect(await code(verify.saveIdentity(ctx(), { registrationNumber: "2208112342", representativeName: "김대표", openingDate: "2019-03-02" }))).toBe("VALIDATION");
    expect((await verify.saveIdentity(ctx(), { registrationNumber: DEMO_CLOSED_BRN, representativeName: "김대표", openingDate: "2019-03-02" })).business).toBe("UNVERIFIED");
    expect((await verify.saveIdentity(ctx(), { registrationNumber: BRN })).business).toBe("NEEDS_CHECK"); // name + opening date needed for the authenticity check
  });

  it("sends the item to ops review when the registry is unavailable or not configured", async () => {
    const { ctx } = await freshExporter();
    const busy: ServiceContext = { ...ctx(), registry: { name: "LIVE", checkKorea: async () => { throw new Error("down"); }, checkIntl: async () => null } };
    expect((await verify.saveIdentity(busy, { registrationNumber: BRN, representativeName: "김대표", openingDate: "2019-03-02" })).business).toBe("EVIDENCE_SUBMITTED");
    // the next automatic run retries and settles it
    expect((await verify.autoVerify(ctx())).business).toBe("VERIFIED");
    const none: ServiceContext = { ...ctx(), registry: null };
    expect((await verify.saveIdentity(none, { registrationNumber: BRN, representativeName: "김대표", openingDate: "2019-03-02" })).business).toBe("EVIDENCE_SUBMITTED");
  });

  it("treats a sign-in email on the company domain as confirmed, and voids it when the website changes", async () => {
    const { w, ctx } = await freshExporter("https://demo.example");
    const s = await verify.saveIdentity(ctx(), { registrationNumber: BRN, representativeName: "김대표", openingDate: "2019-03-02" });
    expect(s.contact).toBe("VERIFIED");
    const company = (await catalog.getCompany(ctx(), { id: ctx().actor!.companyId! }))!;
    const { companyToInput } = await import("@/features/companies/company-form");
    await catalog.updateCompany(ctx(), { ...companyToInput(company), website: "https://newdomain.example", id: company.id });
    expect((await verify.myVerification(ctx())).contact).toBe("UNVERIFIED");
    void w;
  });

  it("lets owners submit a document for review but never mark themselves verified", async () => {
    const { ctx, request } = await freshExporter();
    await verify.saveIdentity(ctx(), { registrationNumber: BRN, representativeName: "김대표", openingDate: "2019-03-02" });
    const subjectId = ctx().actor!.companyId!;
    const base = { subjectType: "company" as const, subjectId, item: "CONTACT_AFFILIATION" as const, source: "" };
    expect(await code(sourcing.upsertVerification(ctx(), { ...base, status: "VERIFIED", evidence: [] }))).toBe("FORBIDDEN");
    expect(await code(sourcing.upsertVerification(ctx(), { ...base, status: "EVIDENCE_SUBMITTED", evidence: [] }))).toBe("VALIDATION");
    const doc = { name: "certificate.pdf", url: "demo://certificate.pdf", mimeType: "application/pdf", size: 1000 };
    const r = await sourcing.upsertVerification(ctx(), { ...base, status: "EVIDENCE_SUBMITTED", evidence: [doc] });
    expect(r).toMatchObject({ status: "EVIDENCE_SUBMITTED", method: "DOCUMENT" });
    // in review is enough to send; ops still confirms before LIVE release
    expect(await code(meetings.requestMeeting(ctx(), request()))).toBe("OK");
  });

  it("requires both checks verified before ops releases a paid request", async () => {
    const { w, ctx, request } = await freshExporter();
    await verify.saveIdentity(ctx(), { registrationNumber: BRN, representativeName: "김대표", openingDate: "2019-03-02" });
    const doc = { name: "certificate.pdf", url: "demo://certificate.pdf", mimeType: "application/pdf", size: 1000 };
    await sourcing.upsertVerification(ctx(), { subjectType: "company", subjectId: ctx().actor!.companyId!, item: "CONTACT_AFFILIATION", source: "", status: "EVIDENCE_SUBMITTED", evidence: [doc] });
    const m = await meetings.requestMeeting({ ...ctx(), meetingBundleOnRequest: "PENDING" }, request());
    expect(await code(meetings.confirmMeetingPayment(w.admin(), { id: m.id, reference: "PAY-1" }))).toBe("CONFLICT");
    await sourcing.upsertVerification(w.admin(), { subjectType: "company", subjectId: ctx().actor!.companyId!, item: "CONTACT_AFFILIATION", source: "대표번호 통화 확인", status: "VERIFIED", evidence: [] });
    expect(await code(meetings.confirmMeetingPayment(w.admin(), { id: m.id, reference: "PAY-1" }))).toBe("OK");
  });

  it("hides business numbers and checked domains from other companies", async () => {
    const w = makeWorld();
    const company = w.exporter().actor!.companyId!;
    const own = await sourcing.listVerifications(w.exporter(), { subjectType: "company", subjectId: company });
    expect(own.find((r) => r.item === "BUSINESS_EXISTS")?.checkedValue).toMatch(/^\d{10}$/);
    const seen = await sourcing.listVerifications(w.as(DEMO_PERSONAS.buyer), { subjectType: "company", subjectId: company });
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((r) => r.checkedValue == null)).toBe(true);
  });
});

describe("company numbers by country (buyers)", () => {
  it("accepts real published numbers whose check digits are known", async () => {
    const { checkNumber } = await import("@/features/verification/schemes");
    expect(checkNumber("JP", "7000012050002").ok).toBe(true); // National Tax Agency's own corporate number
    expect(checkNumber("AU", "51 824 753 556").ok).toBe(true); // ATO's published ABN example
    expect(checkNumber("CN", "91350100M000100Y43").ok).toBe(true); // GB 32100-2015 sample
    expect(checkNumber("TW", "22099131").ok).toBe(true);
    expect(checkNumber("BR", "11.222.333/0001-81").ok).toBe(true);
    expect(checkNumber("FR", "552 100 554").ok).toBe(true);
  });
  it("catches a single wrong digit", async () => {
    const { checkNumber } = await import("@/features/verification/schemes");
    expect(checkNumber("JP", "7000012050003")).toEqual({ ok: false, reason: "FORMAT" });
    expect(checkNumber("AU", "51 824 753 557").ok).toBe(false);
    expect(checkNumber("CN", "91350100M000100Y44").ok).toBe(false);
    expect(checkNumber("FR", "552 100 555").ok).toBe(false);
    expect(checkNumber("US", "12-345678").ok).toBe(false);
  });
  it("adds the EU country prefix, takes an LEI anywhere, and has a valid example for every country", async () => {
    const { checkNumber, SCHEMES } = await import("@/features/verification/schemes");
    expect(checkNumber("DE", "123456789")).toMatchObject({ ok: true, normalized: "DE123456789" });
    expect(checkNumber("GR", "123456789")).toMatchObject({ ok: true, normalized: "EL123456789" });
    expect(checkNumber("US", "5493001KJTIIGC8Y1R12")).toMatchObject({ ok: true, lei: true });
    for (const [cc, s] of Object.entries(SCHEMES)) expect(checkNumber(cc, s.example).ok, cc).toBe(true);
    expect(checkNumber("KE", "PVT-ABC123")).toMatchObject({ ok: true }); // no known format: any company number, ops checks it
  });
  it("rejects a malformed number on save and stores the clean form", async () => {
    const w = makeWorld();
    const by = w.buyer(); // Maple Glow, Canada
    await expect(verify.saveIdentity(by, { registrationNumber: "12-34" })).rejects.toMatchObject({ code: "VALIDATION" });
    await verify.saveIdentity(by, { registrationNumber: "123 456 789" });
    expect((await verify.getIdentity(by))?.registrationNumber).toBe("123456789");
  });
});
