/**
 * Automatic company and contact verification.
 *
 *   saveIdentity      — owner gives the registration details they already have; checked against the official registry right away.
 *   autoVerify        — re-runs the checks (after onboarding step 1, on retry, before a request).
 *   startWorkEmail /
 *   confirmWorkEmail  — 6-digit code to a mailbox on the company's own website domain → the person works there.
 *   assertCanRequest  — meeting requests need both items at least in review; LIVE release (payment confirm) needs both verified.
 *
 * Only the server/system or an admin can set VERIFIED. Owners can submit documents (EVIDENCE_SUBMITTED) for ops review.
 */
import type { BusinessIdentity, VerificationItem, VerificationMethod, VerificationRecord, VerificationState } from "@/types/domain";
import type { ServiceContext } from "./context";
import { checkNumber, schemeFor } from "@/features/verification/schemes";
import { isAdmin, iso, ownsBuyer, ownsCompany, requireActor, stamp } from "./context";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/utils";
import { digitsOnly, emailDomain, isValidBrn, siteDomain, trustState, workEmailProblem, type TrustState } from "@/features/verification/rules";
import type { IdentityInput } from "@/lib/validation/schemas";

export const SYSTEM_CHECKER = "system";
const CODE_TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;
const MAX_CODES_PER_HOUR = 5;

type Subject = { type: "company" | "buyer"; id: string; website: string | undefined; country: string; name: string };

async function ownSubject(ctx: ServiceContext): Promise<Subject> {
  const a = requireActor(ctx);
  if (a.role === "EXPORTER" && a.companyId) {
    const c = await ctx.repos.companies.get(a.companyId);
    if (c) return { type: "company", id: c.id, website: c.website, country: "KR", name: c.name };
  }
  if (a.role === "BUYER" && a.buyerId) {
    const b = await ctx.repos.buyers.get(a.buyerId);
    if (b) return { type: "buyer", id: b.id, website: b.website, country: b.country, name: b.companyName };
  }
  throw new AppError("CONFLICT", "Save your company details first");
}

async function subjectById(ctx: ServiceContext, type: "company" | "buyer", id: string): Promise<Subject | null> {
  if (type === "company") { const c = await ctx.repos.companies.get(id); return c ? { type, id, website: c.website, country: "KR", name: c.name } : null; }
  const b = await ctx.repos.buyers.get(id);
  return b ? { type, id, website: b.website, country: b.country, name: b.companyName } : null;
}

async function records(ctx: ServiceContext, type: "company" | "buyer", id: string) {
  return ctx.repos.verification_records.list({ subjectType: type, subjectId: id });
}

/** Writes a system result. An admin decision on the same value is never overwritten by an automatic check. */
async function setSystem(ctx: ServiceContext, s: Subject, item: VerificationItem, r: { status: VerificationState; source: string; method: VerificationMethod; checkedValue: string | null; note?: string }) {
  const existing = (await ctx.repos.verification_records.list({ subjectType: s.type, subjectId: s.id, item }))[0];
  if (existing && existing.checkedBy && existing.checkedBy !== SYSTEM_CHECKER && existing.status === "VERIFIED" && existing.checkedValue === r.checkedValue) return existing;
  if (existing && existing.status === "EVIDENCE_SUBMITTED" && existing.method === "DOCUMENT" && r.status !== "VERIFIED") return existing; // documents waiting for ops stay in review
  const t = iso(ctx);
  const done = r.status === "VERIFIED" || r.status === "NEEDS_CHECK" || r.status === "UNVERIFIED";
  const patch: Partial<VerificationRecord> = {
    status: r.status, source: r.source, method: r.method, checkedValue: r.checkedValue, note: r.note,
    checkedAt: done ? t : null, checkedBy: done ? SYSTEM_CHECKER : null,
  };
  if (existing) return ctx.repos.verification_records.update(existing.id, patch);
  return ctx.repos.verification_records.insert({ id: newId(), subjectType: s.type, subjectId: s.id, item, evidence: [], ...patch, ...stamp(ctx) } as VerificationRecord);
}

// ── Business exists ─────────────────────────────────────────────
async function checkBusiness(ctx: ServiceContext, s: Subject, idn: BusinessIdentity | null) {
  if (!idn) return;
  const reg = ctx.registry ?? null;
  if (idn.country === "KR") {
    const bno = digitsOnly(idn.registrationNumber);
    const base = { method: "REGISTRY_KR" as const, checkedValue: bno };
    if (!isValidBrn(bno)) return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "NEEDS_CHECK", source: "사업자등록번호 형식 오류 · Invalid number" });
    let res;
    try { res = reg ? await reg.checkKorea({ bno, representativeName: idn.representativeName, openingDate: idn.openingDate }) : null; }
    catch { return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "EVIDENCE_SUBMITTED", source: "국세청 응답 지연, 다시 확인 예정 · Registry busy, will retry" }); }
    if (!res) return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "EVIDENCE_SUBMITTED", source: "운영팀이 국세청 정보로 확인 중 · Ops checking the NTS registry" });
    if (res.status === "CLOSED") return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "UNVERIFIED", source: "국세청: 폐업 사업자 · NTS: closed business" });
    if (res.status === "SUSPENDED") return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "NEEDS_CHECK", source: "국세청: 휴업 사업자 · NTS: suspended" });
    if (res.status === "NOT_FOUND") return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "NEEDS_CHECK", source: "국세청에 등록되지 않은 번호 · Not in the NTS registry" });
    if (res.identityMatch === false) return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "NEEDS_CHECK", source: "대표자명 또는 개업일자가 국세청 정보와 다름 · Name or opening date differs from NTS" });
    if (res.identityMatch === null) return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "NEEDS_CHECK", source: "대표자명과 개업일자가 필요합니다 · Representative name and opening date needed" });
    return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "VERIFIED", source: "국세청 사업자등록 조회: 계속사업자, 대표자·개업일 일치 · NTS registry: operating, details match" });
  }
  const number = idn.registrationNumber.trim().toUpperCase();
  const base = { method: "REGISTRY" as const, checkedValue: number };
  let res;
  try { res = reg ? await reg.checkIntl({ country: idn.country, number }) : null; }
  catch { return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "EVIDENCE_SUBMITTED", source: "등록부 응답 지연 · Registry busy, will retry" }); }
  if (!res) return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "EVIDENCE_SUBMITTED", source: `운영팀이 공식 등록부로 확인 중 · Ops checking the official ${idn.country} registry` });
  const label = res.registry === "VIES" ? "EU VIES" : res.registry === "GLEIF" ? "GLEIF (LEI)" : res.registry === "FR_SIRENE" ? "INSEE SIRENE" : res.registry === "GB_COMPANIES_HOUSE" ? "Companies House" : "Registry (demo)";
  if (!res.found) return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "NEEDS_CHECK", source: `${label}: 번호를 찾을 수 없음 · ${label}: number not found` });
  if (!res.active) return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "NEEDS_CHECK", source: `${label}: 활성 상태 아님 · ${label}: not active` });
  return setSystem(ctx, s, "BUSINESS_EXISTS", { ...base, status: "VERIFIED", source: `${label}: 유효 · ${label}: valid${res.legalName ? ` (${res.legalName})` : ""}` });
}

// ── Contact affiliation ─────────────────────────────────────────
/** The sign-in email already proves the mailbox; if it is on the company's own domain, that settles affiliation. */
async function checkContact(ctx: ServiceContext, s: Subject) {
  const a = requireActor(ctx);
  const site = siteDomain(s.website);
  const existing = (await ctx.repos.verification_records.list({ subjectType: s.type, subjectId: s.id, item: "CONTACT_AFFILIATION" }))[0];
  if (existing?.method === "WORK_EMAIL" && existing.status === "VERIFIED") {
    if (site && existing.checkedValue && workEmailProblem(`x@${existing.checkedValue}`, s.website) === null) return existing;
    return setSystem(ctx, s, "CONTACT_AFFILIATION", { status: "UNVERIFIED", source: "홈페이지 주소가 바뀌어 다시 확인 필요 · Website changed, confirm again", method: "WORK_EMAIL", checkedValue: null });
  }
  const owner = s.type === "company" ? ownsCompany(a, s.id) : ownsBuyer(a, s.id);
  if (owner && a.email && workEmailProblem(a.email, s.website) === null) {
    return setSystem(ctx, s, "CONTACT_AFFILIATION", { status: "VERIFIED", source: `회사 메일 @${emailDomain(a.email)} (가입 메일) · Company email`, method: "WORK_EMAIL", checkedValue: emailDomain(a.email) });
  }
}

export async function getIdentity(ctx: ServiceContext) {
  const s = await ownSubject(ctx);
  return ctx.repos.business_identities.get(s.id);
}

export async function saveIdentity(ctx: ServiceContext, input: IdentityInput) {
  const s = await ownSubject(ctx);
  const country = s.type === "company" ? "KR" : s.country;
  let registrationNumber: string;
  if (country === "KR") {
    registrationNumber = digitsOnly(input.registrationNumber);
    if (!isValidBrn(registrationNumber)) throw new AppError("VALIDATION", "사업자등록번호를 다시 확인해 주세요. Check the business registration number.", { field: "registrationNumber" });
  } else {
    // The number the buyer's country uses (format + check digit), or an LEI. See features/verification/schemes.ts.
    const r = checkNumber(country, input.registrationNumber);
    if (!r.ok) throw new AppError("VALIDATION", `등록번호 형식을 확인해 주세요. Check the ${schemeFor(country).name.en}.`, { field: "registrationNumber" });
    registrationNumber = r.normalized;
  }
  const row: BusinessIdentity = {
    id: s.id, subjectType: s.type, country, registrationNumber,
    representativeName: country === "KR" ? input.representativeName?.trim() || null : null,
    openingDate: country === "KR" ? input.openingDate || null : null, ...stamp(ctx),
  };
  const existing = await ctx.repos.business_identities.get(s.id);
  const saved = existing ? await ctx.repos.business_identities.update(s.id, { ...row, createdAt: existing.createdAt }) : await ctx.repos.business_identities.insert(row);
  await checkBusiness(ctx, s, saved);
  await checkContact(ctx, s);
  return status(ctx, s);
}

export async function autoVerify(ctx: ServiceContext) {
  const s = await ownSubject(ctx);
  const recs = await records(ctx, s.type, s.id);
  const biz = recs.find((r) => r.item === "BUSINESS_EXISTS");
  // Re-run the registry only when it has not reached a final answer (first run, or the registry was busy/unconfigured).
  if (!biz || biz.checkedBy === null || biz.status === "EVIDENCE_SUBMITTED") await checkBusiness(ctx, s, await ctx.repos.business_identities.get(s.id));
  await checkContact(ctx, s);
  return status(ctx, s);
}

export interface VerificationStatusView extends TrustState {
  subjectType: "company" | "buyer";
  subjectId: string;
  hasIdentity: boolean;
  website: string | null;
  workEmailAvailable: boolean;
  records: VerificationRecord[];
}
async function status(ctx: ServiceContext, s: Subject): Promise<VerificationStatusView> {
  const recs = (await records(ctx, s.type, s.id)).filter((r) => r.item === "BUSINESS_EXISTS" || r.item === "CONTACT_AFFILIATION");
  return { ...trustState(recs), subjectType: s.type, subjectId: s.id, hasIdentity: !!(await ctx.repos.business_identities.get(s.id)), website: s.website ?? null, workEmailAvailable: !!ctx.codeMailer, records: recs };
}
export async function myVerification(ctx: ServiceContext) { return status(ctx, await ownSubject(ctx)); }

// ── Work email code ─────────────────────────────────────────────
async function sha256(text: string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))).map((b) => b.toString(16).padStart(2, "0")).join("");
}
const mask = (email: string) => email.replace(/^(.)(.*)(@.*)$/, (_, a: string, b: string, c: string) => `${a}${"•".repeat(Math.min(b.length, 6))}${c}`);

export async function startWorkEmail(ctx: ServiceContext, { email }: { email: string }) {
  const a = requireActor(ctx);
  const s = await ownSubject(ctx);
  const problem = workEmailProblem(email, s.website);
  if (problem) throw new AppError("VALIDATION", "This email can't confirm affiliation", { problem });
  if (!ctx.codeMailer) throw new AppError("NOT_CONFIGURED", "Email delivery is not set up yet. Submit a document instead.");
  const since = new Date(ctx.now().getTime() - 3600_000).toISOString();
  const recent = (await ctx.repos.verification_challenges.list({ userId: a.userId })).filter((c) => c.createdAt >= since);
  if (recent.length >= MAX_CODES_PER_HOUR) throw new AppError("RATE_LIMITED", "Too many codes. Try again in an hour.");
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
  const id = newId();
  await ctx.repos.verification_challenges.insert({
    id, subjectType: s.type, subjectId: s.id, userId: a.userId, email: email.trim().toLowerCase(), codeHash: await sha256(`${id}:${code}`),
    expiresAt: new Date(ctx.now().getTime() + CODE_TTL_MS).toISOString(), attempts: 0, usedAt: null, ...stamp(ctx),
  });
  const sent = await ctx.codeMailer.send(email.trim(), code, a.locale === "ko" ? "ko" : "en");
  if (!sent.delivered && !sent.previewCode) throw new AppError("UPSTREAM", "We couldn't send the code. Try again shortly.");
  return { challengeId: id, sentTo: mask(email.trim()), previewCode: sent.previewCode ?? null };
}

export async function confirmWorkEmail(ctx: ServiceContext, { challengeId, code }: { challengeId: string; code: string }) {
  const a = requireActor(ctx);
  const c = await ctx.repos.verification_challenges.get(challengeId);
  if (!c || c.userId !== a.userId) throw new AppError("NOT_FOUND", "Request a new code");
  if (c.usedAt) throw new AppError("CONFLICT", "This code was already used");
  if (c.expiresAt < iso(ctx)) throw new AppError("CONFLICT", "The code has expired. Request a new one.", { expired: true });
  if (c.attempts >= MAX_ATTEMPTS) throw new AppError("RATE_LIMITED", "Too many wrong codes. Request a new one.", { left: 0 });
  if ((await sha256(`${c.id}:${code.trim()}`)) !== c.codeHash) {
    await ctx.repos.verification_challenges.update(c.id, { attempts: c.attempts + 1 });
    throw new AppError("VALIDATION", "The code doesn't match", { left: MAX_ATTEMPTS - c.attempts - 1 });
  }
  const s = await subjectById(ctx, c.subjectType, c.subjectId);
  if (!s || !(c.subjectType === "company" ? ownsCompany(a, c.subjectId) : ownsBuyer(a, c.subjectId))) throw new AppError("FORBIDDEN", "Not your company");
  if (workEmailProblem(c.email, s.website)) throw new AppError("CONFLICT", "The website changed. Confirm again with an email on the new domain.");
  await ctx.repos.verification_challenges.update(c.id, { usedAt: iso(ctx) });
  const domain = emailDomain(c.email)!;
  await setSystem(ctx, s, "CONTACT_AFFILIATION", { status: "VERIFIED", source: `회사 메일 @${domain} 코드 확인 · Company email confirmed`, method: "WORK_EMAIL", checkedValue: domain });
  return status(ctx, s);
}

// ── Voiding on change ───────────────────────────────────────────
/** A website change voids an email-domain check (affiliation must be confirmed on the new domain). */
export async function onWebsiteChanged(ctx: ServiceContext, type: "company" | "buyer", id: string, before: string | undefined, after: string | undefined) {
  if (siteDomain(before) === siteDomain(after)) return;
  const s = await subjectById(ctx, type, id);
  if (s) await checkContact(ctx, s);
}

// ── Gate ────────────────────────────────────────────────────────
export async function trustOf(ctx: ServiceContext, type: "company" | "buyer", id: string) {
  return trustState(await records(ctx, type, id));
}

/** Requests need both checks at least in review. Admin actors are exempt (operations). */
export async function assertCanRequest(ctx: ServiceContext, type: "company" | "buyer", id: string) {
  if (isAdmin(ctx.actor)) return;
  const t = await trustOf(ctx, type, id);
  if (!t.canRequest) throw new AppError("VERIFICATION_REQUIRED", "회사와 담당자 확인을 먼저 마쳐 주세요. Confirm your company and your work email first.", { business: t.business, contact: t.contact });
}
