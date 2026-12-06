/**
 * Landing page A/B validation: session attribution, funnel events and pre-launch applications.
 * Pure business rules over a LandingRepo, so tests run the exact code the server runs.
 * Public (no sign-in) by design; the route adds rate limiting. Never logs or returns personal data.
 */
import { LP_ENGAGED_MARKS, LP_EXPERIMENT, LP_FREE_EMAIL_DOMAINS, LP_SECTIONS, LP_TEST_EMAIL_DOMAINS, type LpAdVariant } from "@/config/landing";
import { AppError } from "@/lib/errors";
import type { LandingRepo, LpApplicationRow, LpSessionRow } from "@/lib/repositories/landing";
import { parseContact, phoneDigits, type LpApplicationInput, type LpContext, type LpEventInput, type LpUtm } from "@/lib/validation/landing";

export interface LandingEnv {
  /** Requests from localhost, preview deployments or development: everything recorded is test data. */
  testEnvironment: boolean;
  now?: () => Date;
  newId?: () => string;
}

const lower = (v: string | null | undefined) => (v ?? "").trim().toLowerCase();

/** Experiment arm from the UTM parameters of the first page view of a session. */
export function classifyAdVariant(utm: LpUtm | undefined): LpAdVariant {
  const source = lower(utm?.utm_source), campaign = lower(utm?.utm_campaign), content = lower(utm?.utm_content);
  if (!source && !campaign && !content && !lower(utm?.utm_medium)) return "direct";
  if (source === LP_EXPERIMENT.source && campaign === LP_EXPERIMENT.campaign) {
    if (content === LP_EXPERIMENT.arms.ad_a) return "ad_a";
    if (content === LP_EXPERIMENT.arms.ad_b) return "ad_b";
  }
  return "other_campaign";
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Company name key for duplicate detection: case, spacing, punctuation and legal-form words removed. */
export function companyKey(name: string): string {
  return name.toLowerCase()
    .replace(/\(주\)|㈜|주식회사|유한회사|\(유\)|co\.,?\s*ltd\.?|corporation|corp\.?|inc\.?|ltd\.?|llc|limited|company/g, "")
    .replace(/[\s\p{P}\p{S}]/gu, "");
}

export function emailDomain(email: string): string {
  return normalizeEmail(email).split("@")[1] ?? "";
}

/** Test traffic: explicit ?lp_test=1, non-production environment, reserved test domains, or company names marked as tests. */
export function isTestSubmission(input: { testFlag?: boolean; email?: string; companyName?: string }, env: LandingEnv): boolean {
  if (env.testEnvironment || input.testFlag) return true;
  if (input.email) {
    const domain = emailDomain(input.email);
    if (LP_TEST_EMAIL_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))) return true;
  }
  if (input.companyName && /테스트|(^|[^a-z])test([^a-z]|$)/i.test(input.companyName)) return true;
  return false;
}

export function referrerHost(referrer: string | undefined): string | null {
  if (!referrer) return null;
  try { return new URL(referrer).hostname.slice(0, 200) || null; } catch { return null; }
}

const clip = (v: string | null | undefined, n = 200) => (v ? v.slice(0, n) : null);

async function ensureSession(repo: LandingRepo, ctx: LpContext, env: LandingEnv): Promise<LpSessionRow> {
  const at = (env.now?.() ?? new Date()).toISOString();
  const existing = await repo.getSession(ctx.sessionId);
  if (existing) {
    if (existing.visitorId === ctx.visitorId) { await repo.touchSession(existing.id, at); return existing; }
    // A session id reused by another browser is never trusted: fall through to a fresh, separate session.
    ctx = { ...ctx, sessionId: (env.newId ?? (() => globalThis.crypto.randomUUID()))() };
  }
  const row: LpSessionRow = {
    id: ctx.sessionId, visitorId: ctx.visitorId, createdAt: at, lastSeenAt: at,
    utmSource: clip(ctx.utm?.utm_source), utmMedium: clip(ctx.utm?.utm_medium), utmCampaign: clip(ctx.utm?.utm_campaign),
    utmContent: clip(ctx.utm?.utm_content), utmTerm: clip(ctx.utm?.utm_term),
    adVariant: classifyAdVariant(ctx.utm), landingPath: clip(ctx.path?.split("?")[0], 300), referrerHost: referrerHost(ctx.referrer),
    device: ctx.device ?? null, fbclidPresent: !!ctx.fbclid, isTest: isTestSubmission({ testFlag: ctx.testFlag }, env),
  };
  await repo.insertSession(row);
  return (await repo.getSession(row.id)) ?? row;
}

export async function recordLandingEvent(repo: LandingRepo, input: LpEventInput, env: LandingEnv): Promise<{ ok: true }> {
  const session = await ensureSession(repo, input, env);
  // cta_location holds the CTA position for cta_click, the section for section_view and the time mark for engaged.
  const detail = input.event === "cta_click" ? input.ctaLocation
    : input.event === "section_view" ? (LP_SECTIONS as readonly string[]).includes(input.detail ?? "") ? input.detail : undefined
    : input.event === "engaged" ? (LP_ENGAGED_MARKS as readonly string[]).includes(input.detail ?? "") ? input.detail : undefined
    : null;
  if (detail === undefined) throw new AppError("VALIDATION", "Invalid event");
  await repo.insertEvent({
    sessionId: session.id, event: input.event, ctaLocation: detail ?? null,
    adVariant: session.adVariant, isTest: session.isTest, createdAt: (env.now?.() ?? new Date()).toISOString(),
  });
  return { ok: true };
}

/** Faster than any person can fill the form: treated as automated. */
export const LP_MIN_FILL_MS = 2500;

export interface SubmitResult { ok: true; id: string; duplicate: boolean }

export async function submitLandingApplication(repo: LandingRepo, input: LpApplicationInput, env: LandingEnv): Promise<SubmitResult> {
  const newId = env.newId ?? (() => globalThis.crypto.randomUUID());
  // Automated submissions get the same success response (so bots learn nothing) but nothing is stored.
  if ((input.website ?? "").trim() !== "" || (input.elapsedMs !== undefined && input.elapsedMs < LP_MIN_FILL_MS)) {
    return { ok: true, id: newId(), duplicate: false };
  }
  const now = env.now?.() ?? new Date();
  const at = now.toISOString();
  const session = await ensureSession(repo, input, env);
  const f = input.fields;
  const contact = parseContact(f.contact);
  if (!contact) throw new AppError("VALIDATION", "입력 내용을 확인해 주세요.", { fields: { contact: "휴대폰 번호나 이메일을 확인해 주세요." } });
  const email = contact.kind === "email" ? contact.value : null;
  const emailNormalized = email ? normalizeEmail(email) : null;
  const phoneNormalized = contact.kind === "phone" ? phoneDigits(contact.value) : null;
  const key = companyKey(f.companyName) || emailNormalized || phoneNormalized || f.companyName;

  const [visits, existing] = await Promise.all([
    repo.visitorSessions(input.visitorId),
    repo.findApplications({ emailNormalized, phoneNormalized, companyKey: key }),
  ]);
  const arms = new Set(visits.map((v) => v.adVariant).filter((v) => v === "ad_a" || v === "ad_b"));
  const original = existing.find((a) => !a.isDuplicate) ?? existing[0];

  const retain = new Date(now);
  retain.setUTCFullYear(retain.getUTCFullYear() + 1);

  const row: LpApplicationRow = {
    id: newId(), sessionId: session.id, visitorId: input.visitorId, createdAt: at,
    companyName: f.companyName, contactName: null, jobTitle: null,
    workEmail: email, contactPhone: contact.kind === "phone" ? contact.value : null,
    emailNormalized, phoneNormalized, companyKey: key, freeEmailDomain: email ? LP_FREE_EMAIL_DOMAINS.includes(emailDomain(email)) : false,
    exportStatus: null, targetCountries: f.targetCountries,
    privacyConsent: true, privacyPolicyVersion: input.privacyVersion, consentedAt: at,
    adVariant: session.adVariant, firstAdVariant: visits[0]?.adVariant ?? session.adVariant, crossExposed: arms.size > 1,
    utmSource: session.utmSource, utmMedium: session.utmMedium, utmCampaign: session.utmCampaign, utmContent: session.utmContent, utmTerm: session.utmTerm,
    isTest: session.isTest || isTestSubmission({ email: email ?? undefined, companyName: f.companyName }, env),
    isDuplicate: !!original, duplicateOf: original?.id ?? null, status: "NEW", retainUntil: retain.toISOString(),
  };
  await repo.insertApplication(row);
  await repo.insertEvent({ sessionId: session.id, event: "application_submitted", ctaLocation: null, adVariant: session.adVariant, isTest: row.isTest, createdAt: at });
  return { ok: true, id: row.id, duplicate: row.isDuplicate };
}

/** Daily retention job: applications after 1 year (privacy notice), anonymous sessions after 13 months. */
export async function purgeExpiredLandingData(repo: LandingRepo, now = new Date()) {
  const sessionsBefore = new Date(now);
  sessionsBefore.setUTCMonth(sessionsBefore.getUTCMonth() - 13);
  return repo.purgeExpired(now.toISOString(), sessionsBefore.toISOString());
}
