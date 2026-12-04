/** Buyer demand (current sourcing needs), verification records, meeting feedback and ops cost. */
import type { BuyerDemand, MeetingFeedback, VerificationRecord } from "@/types/domain";
import type { ServiceContext } from "./context";
import { assertPartyOrAdmin, audit, isAdmin, iso, ownsBuyer, ownsCompany, partyOf, requireActor, requireRole, stamp } from "./context";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/utils";
import type { BuyerDemandInput, MeetingFeedbackInput, VerificationUpsertInput } from "@/lib/validation/schemas";
import { canSeeEvidence, redactBuyer, viewerFor } from "./visibility";

// ── Buyer demand ───────────────────────────────────────────
/** Buyers and admins see all of a buyer's demands; others see ACTIVE demand of approved buyers (prices per visibility). */
export async function listDemands(ctx: ServiceContext, f: { buyerId?: string } = {}) {
  const a = requireActor(ctx);
  const all = (await ctx.repos.buyer_demands.list(f.buyerId ? { buyerId: f.buyerId } : undefined))
    .sort((x, y) => y.lastConfirmedAt.localeCompare(x.lastConfirmedAt));
  if (isAdmin(a)) return all;
  const buyers = new Map((await ctx.repos.buyers.list()).map((b) => [b.id, b]));
  const w = await viewerFor(ctx, a);
  return all
    .filter((d) => ownsBuyer(a, d.buyerId) || (d.status === "ACTIVE" && buyers.get(d.buyerId)?.approvalStatus === "APPROVED"))
    .map((d) => {
      if (ownsBuyer(a, d.buyerId)) return d;
      const b = buyers.get(d.buyerId);
      const hidden = b && redactBuyer(b, w).priceRange.min == null && redactBuyer(b, w).priceRange.max == null && (b.priceRange.min != null || b.priceRange.max != null);
      return hidden ? { ...d, priceRange: { min: null, max: null, currency: d.priceRange.currency } } : d;
    });
}

export async function createDemand(ctx: ServiceContext, input: BuyerDemandInput & { buyerId: string }) {
  const a = requireActor(ctx);
  if (!isAdmin(a) && !ownsBuyer(a, input.buyerId)) throw new AppError("FORBIDDEN", "You can only add demand for your own company");
  if (!(await ctx.repos.buyers.get(input.buyerId))) throw new AppError("NOT_FOUND", "Buyer not found");
  const t = iso(ctx);
  const d: BuyerDemand = { id: newId(), ...input, trialQuantityLimit: input.orderPurpose === "TRIAL" ? input.trialQuantityLimit ?? null : null, lastConfirmedAt: t, createdAt: t, updatedAt: t };
  return ctx.repos.buyer_demands.insert(d);
}

/** Any edit by the buyer, or `reconfirm: true`, refreshes lastConfirmedAt (the demand is still current). */
export async function updateDemand(ctx: ServiceContext, input: Partial<BuyerDemandInput> & { id: string; reconfirm?: boolean }) {
  const a = requireActor(ctx);
  const d = await ctx.repos.buyer_demands.get(input.id);
  if (!d) throw new AppError("NOT_FOUND", "Demand not found");
  if (!isAdmin(a) && !ownsBuyer(a, d.buyerId)) throw new AppError("FORBIDDEN", "Not your demand");
  const { id, reconfirm, ...patch } = input;
  void reconfirm;
  return ctx.repos.buyer_demands.update(id, { ...patch, trialQuantityLimit: (patch.orderPurpose ?? d.orderPurpose) === "TRIAL" ? (patch.trialQuantityLimit !== undefined ? patch.trialQuantityLimit : d.trialQuantityLimit ?? null) : null, lastConfirmedAt: iso(ctx) });
}

// ── Verification ───────────────────────────────────────────
/**
 * Owners and admins get full records. Others get the status, source and date only — never
 * the evidence files or internal notes unless the owner's evidence visibility allows it.
 */
export async function listVerifications(ctx: ServiceContext, f: { subjectType?: "company" | "buyer"; subjectId?: string }) {
  const a = requireActor(ctx);
  const rows = await ctx.repos.verification_records.list({ subjectType: f.subjectType, subjectId: f.subjectId });
  if (isAdmin(a)) return rows;
  const w = await viewerFor(ctx, a);
  const out: VerificationRecord[] = [];
  for (const r of rows) {
    const owner = r.subjectType === "company" ? ownsCompany(a, r.subjectId) : ownsBuyer(a, r.subjectId);
    const counterpart = r.subjectType === "company" ? w.companyIds.has(r.subjectId) : w.buyerIds.has(r.subjectId);
    const subject = r.subjectType === "company" ? await ctx.repos.companies.get(r.subjectId) : await ctx.repos.buyers.get(r.subjectId);
    if (!owner && subject?.approvalStatus !== "APPROVED") continue;
    if (owner) { out.push(r); continue; }
    const base = { ...r, checkedValue: null }; // business numbers / domains stay with the owner and ops
    out.push(canSeeEvidence(subject?.visibility, owner, counterpart) ? base : { ...base, evidence: [], note: undefined, checkedBy: null });
  }
  return out;
}

/**
 * Admins may set any status. A profile owner may only self-report or submit evidence for review —
 * never mark an item VERIFIED.
 */
export async function upsertVerification(ctx: ServiceContext, input: VerificationUpsertInput) {
  const a = requireActor(ctx);
  const owner = input.subjectType === "company" ? ownsCompany(a, input.subjectId) : ownsBuyer(a, input.subjectId);
  if (!isAdmin(a)) {
    if (!owner) throw new AppError("FORBIDDEN", "Not your profile");
    if (input.status !== "SELF_REPORTED" && input.status !== "EVIDENCE_SUBMITTED") throw new AppError("FORBIDDEN", "Only the operations team can review evidence");
  }
  const gateItem = input.item === "BUSINESS_EXISTS" || input.item === "CONTACT_AFFILIATION";
  const subject = input.subjectType === "company" ? await ctx.repos.companies.get(input.subjectId) : await ctx.repos.buyers.get(input.subjectId);
  if (!subject) throw new AppError("NOT_FOUND", "Profile not found");
  const existing = (await ctx.repos.verification_records.list({ subjectType: input.subjectType, subjectId: input.subjectId, item: input.item }))[0];
  if (gateItem && !isAdmin(a)) {
    // Owners can only send documents for ops review on the two trust items; they never overwrite a completed check.
    if (existing?.status === "VERIFIED") throw new AppError("CONFLICT", "Already verified");
    if (input.status !== "EVIDENCE_SUBMITTED" || !(input.evidence.length || existing?.evidence?.length)) throw new AppError("VALIDATION", "Attach a document for review");
  }
  const t = iso(ctx);
  const reviewed = isAdmin(a) && ["VERIFIED", "NEEDS_CHECK", "UNVERIFIED"].includes(input.status);
  const patch = {
    status: input.status, source: input.source, evidence: input.evidence.length ? input.evidence : existing?.evidence ?? [], note: input.note,
    checkedAt: reviewed ? t : gateItem ? null : existing?.checkedAt ?? null, checkedBy: reviewed ? a.userId : gateItem ? null : existing?.checkedBy ?? null,
    method: (reviewed ? "OPS" : gateItem ? "DOCUMENT" : existing?.method ?? null) as VerificationRecord["method"],
  };
  const saved = existing
    ? await ctx.repos.verification_records.update(existing.id, patch)
    : await ctx.repos.verification_records.insert({ id: newId(), subjectType: input.subjectType, subjectId: input.subjectId, item: input.item, ...patch, ...stamp(ctx) });
  if (isAdmin(a)) await audit(ctx, "verification.set", input.subjectType, input.subjectId, `${input.item}=${input.status}`);
  return saved;
}

// ── Meeting feedback & ops cost ────────────────────────────
const FEEDBACK_OPEN = ["IN_PROGRESS", "COMPLETED", "NO_SHOW", "CANCELLED"];

export async function submitFeedback(ctx: ServiceContext, input: MeetingFeedbackInput) {
  const a = requireActor(ctx);
  const m = await ctx.repos.meetings.get(input.meetingId);
  if (!m) throw new AppError("NOT_FOUND", "Meeting not found");
  const role = partyOf(a, m);
  if (!role) throw new AppError("FORBIDDEN", "Only meeting participants can leave feedback");
  if (!FEEDBACK_OPEN.includes(m.status)) throw new AppError("CONFLICT", "Feedback opens once the meeting has started or ended");
  const existing = (await ctx.repos.meeting_feedback.list({ meetingId: m.id, role }))[0];
  const body = { meetingHeld: input.meetingHeld, matchFit: input.matchFit, translationQuality: input.translationQuality, translationProblems: input.translationProblems, comment: input.comment, userId: a.userId };
  if (existing) return ctx.repos.meeting_feedback.update(existing.id, body);
  const f: MeetingFeedback = { id: newId(), meetingId: m.id, role, ...body, ...stamp(ctx) };
  return ctx.repos.meeting_feedback.insert(f);
}

export async function listFeedback(ctx: ServiceContext, f: { meetingId?: string }) {
  const a = requireActor(ctx);
  if (isAdmin(a)) return ctx.repos.meeting_feedback.list(f.meetingId ? { meetingId: f.meetingId } : undefined);
  if (!f.meetingId) throw new AppError("VALIDATION", "meetingId is required");
  const m = await ctx.repos.meetings.get(f.meetingId);
  if (!m) throw new AppError("NOT_FOUND", "Meeting not found");
  assertPartyOrAdmin(a, m);
  return ctx.repos.meeting_feedback.list({ meetingId: m.id });
}

export async function setOpsCost(ctx: ServiceContext, input: { id: string; opsCostUsd: number | null }) {
  requireRole(ctx, "ADMIN");
  const m = await ctx.repos.meetings.get(input.id);
  if (!m) throw new AppError("NOT_FOUND", "Meeting not found");
  const saved = await ctx.repos.meetings.update(m.id, { opsCostUsd: input.opsCostUsd });
  await audit(ctx, "meeting.opsCost", "meeting", m.id, String(input.opsCostUsd));
  return saved;
}
