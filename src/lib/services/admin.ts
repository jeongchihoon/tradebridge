/** Platform settings, approvals, stats, audit, rewards, glossary, notifications, matching. */
import type { MatchReason, PlatformSettings, Reward } from "@/types/domain";
import { AppError } from "@/lib/errors";
import { newId, pct } from "@/lib/utils";
import { DEFAULT_MATCHING_WEIGHTS, DEFAULT_RESPONSE_HOURS, DEFAULT_REWARD_POLICY } from "@/config/matching";
import { bestMatchForCompany, rankBuyers, computeMatch } from "@/features/matching/engine";
import { audit, isAdmin, iso, notify, ownsBuyer, ownsCompany, requireActor, requireRole, stamp, type ServiceContext } from "./context";

// ── Settings ───────────────────────────────────────────────
export async function getSettings(ctx: ServiceContext): Promise<PlatformSettings> {
  const s = await ctx.repos.platform_settings.get("global");
  if (s) return s;
  const t = iso(ctx);
  return { id: "global", matchingWeights: DEFAULT_MATCHING_WEIGHTS, rewardPolicy: DEFAULT_REWARD_POLICY, defaultResponseHours: DEFAULT_RESPONSE_HOURS, createdAt: t, updatedAt: t };
}

export async function updateSettings(ctx: ServiceContext, input: Pick<PlatformSettings, "matchingWeights" | "rewardPolicy" | "defaultResponseHours" | "meetingGuarantee">) {
  requireRole(ctx, "ADMIN");
  const sum = Object.values(input.matchingWeights).reduce((a, b) => a + b, 0);
  if (sum <= 0) throw new AppError("VALIDATION", "At least one weight must be positive");
  const existing = await ctx.repos.platform_settings.get("global");
  const saved = existing ? await ctx.repos.platform_settings.update("global", input) : await ctx.repos.platform_settings.insert({ id: "global", ...input, ...stamp(ctx) });
  await audit(ctx, "settings.update", "platform_settings", "global", JSON.stringify(input.matchingWeights));
  return saved;
}

// ── Approvals / verification ───────────────────────────────
export async function setApproval(ctx: ServiceContext, input: { targetType: "company" | "buyer"; id: string; approvalStatus?: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED"; verificationStatus?: "UNVERIFIED" | "IN_REVIEW" | "VERIFIED"; partnerStatus?: "NONE" | "APPLIED" | "ACTIVE" | "PAUSED"; note?: string }) {
  requireRole(ctx, "ADMIN");
  if (input.targetType === "company") {
    const c = await ctx.repos.companies.get(input.id);
    if (!c) throw new AppError("NOT_FOUND", "Company not found");
    const u = await ctx.repos.companies.update(c.id, { ...(input.approvalStatus ? { approvalStatus: input.approvalStatus } : {}) });
    await audit(ctx, "company.approval", "company", c.id, `${input.approvalStatus ?? ""} ${input.note ?? ""}`.trim());
    if (input.approvalStatus) await notify(ctx, { role: "EXPORTER", id: c.id }, "ADMIN_APPROVAL", { ko: "기업 승인 상태 변경", en: "Company approval updated" }, { ko: `승인 상태: ${input.approvalStatus}`, en: `Approval status: ${input.approvalStatus}` }, "/app/company");
    return u;
  }
  const b = await ctx.repos.buyers.get(input.id);
  if (!b) throw new AppError("NOT_FOUND", "Buyer not found");
  const patch = {
    ...(input.approvalStatus ? { approvalStatus: input.approvalStatus } : {}),
    ...(input.verificationStatus ? { verificationStatus: input.verificationStatus } : {}),
    ...(input.partnerStatus ? { partnerStatus: input.partnerStatus } : {}),
  };
  const u = await ctx.repos.buyers.update(b.id, patch);
  await audit(ctx, "buyer.status", "buyer", b.id, `${JSON.stringify(patch)} ${input.note ?? ""}`.trim());
  await notify(ctx, { role: "BUYER", id: b.id }, "ADMIN_APPROVAL", { ko: "바이어 상태 변경", en: "Buyer status updated" }, { ko: Object.entries(patch).map(([k, v]) => `${k}: ${v}`).join(", "), en: Object.entries(patch).map(([k, v]) => `${k}: ${v}`).join(", ") }, "/app/profile");
  return u;
}

// ── Matching ───────────────────────────────────────────────
export async function recommendBuyers(ctx: ServiceContext, input: { companyId?: string; productId?: string }) {
  const a = requireActor(ctx);
  const companyId = input.companyId ?? a.companyId;
  if (!companyId) throw new AppError("VALIDATION", "companyId required");
  if (!isAdmin(a) && !ownsCompany(a, companyId)) throw new AppError("FORBIDDEN", "Not allowed");
  const [company, products, buyers, settings] = await Promise.all([ctx.repos.companies.get(companyId), ctx.repos.products.list({ companyId }), ctx.repos.buyers.list(), getSettings(ctx)]);
  if (!company) throw new AppError("NOT_FOUND", "Company not found");
  const focus = input.productId ? products.filter((p) => p.id === input.productId) : products;
  return rankBuyers(buyers.filter((b) => b.approvalStatus === "APPROVED"), company, focus, settings.matchingWeights, { demands: await ctx.repos.buyer_demands.list(), now: ctx.now() });
}

/** Buyer-side: recommended brands, scored with the same engine from the buyer's perspective. */
export async function recommendCompanies(ctx: ServiceContext) {
  const a = requireRole(ctx, "BUYER", "ADMIN");
  const buyer = a.buyerId ? await ctx.repos.buyers.get(a.buyerId) : null;
  if (!buyer) return [];
  const [companies, products, settings, demands] = await Promise.all([ctx.repos.companies.list(), ctx.repos.products.list(), getSettings(ctx), ctx.repos.buyer_demands.list({ buyerId: buyer.id })]);
  const demandCtx = { demands, now: ctx.now() };
  return companies
    .filter((c) => c.approvalStatus === "APPROVED")
    .map((c) => bestMatchForCompany(buyer, c, products.filter((p) => p.companyId === c.id && p.isPublic), settings.matchingWeights, demandCtx))
    .sort((x, y) => Number(y.eligible) - Number(x.eligible) || y.score - x.score);
}

export async function matchDetail(ctx: ServiceContext, input: { buyerId: string; companyId: string; productId?: string }) {
  const a = requireActor(ctx);
  if (!isAdmin(a) && !ownsCompany(a, input.companyId) && !ownsBuyer(a, input.buyerId)) throw new AppError("FORBIDDEN", "Not allowed");
  const [b, c, settings] = await Promise.all([ctx.repos.buyers.get(input.buyerId), ctx.repos.companies.get(input.companyId), getSettings(ctx)]);
  if (!b || !c) throw new AppError("NOT_FOUND", "Not found");
  const p = input.productId ? await ctx.repos.products.get(input.productId) : null;
  const mctx = { demands: await ctx.repos.buyer_demands.list({ buyerId: b.id }), now: ctx.now() };
  if (p) return computeMatch(b, c, p, settings.matchingWeights, mctx);
  return bestMatchForCompany(b, c, await ctx.repos.products.list({ companyId: c.id }), settings.matchingWeights, mctx);
}

export async function listMatches(ctx: ServiceContext) {
  const a = requireActor(ctx);
  return (await ctx.repos.matches.list()).filter((m) => isAdmin(a) || ownsCompany(a, m.companyId) || ownsBuyer(a, m.buyerId));
}

/** Admin-led introduction. Creates a suggestion, never a meeting: both sides still decide. */
export async function createManualMatch(ctx: ServiceContext, input: { companyId: string; buyerId: string; productId?: string | null; note?: string }) {
  const a = requireRole(ctx, "ADMIN");
  const [b, c, settings] = await Promise.all([ctx.repos.buyers.get(input.buyerId), ctx.repos.companies.get(input.companyId), getSettings(ctx)]);
  if (!b || !c) throw new AppError("NOT_FOUND", "Company or buyer not found");
  const p = input.productId ? await ctx.repos.products.get(input.productId) : null;
  const mctx = { demands: await ctx.repos.buyer_demands.list({ buyerId: b.id }), now: ctx.now() };
  const result = p ? computeMatch(b, c, p, settings.matchingWeights, mctx) : bestMatchForCompany(b, c, await ctx.repos.products.list({ companyId: c.id }), settings.matchingWeights, mctx);
  const reasons: MatchReason[] = [{ code: "ADMIN_PICK", kind: "match", label: { ko: "운영팀 추천 연결", en: "Introduced by the TradeBridge team" } }, ...result.reasons];
  const m = await ctx.repos.matches.insert({ id: newId(), companyId: c.id, buyerId: b.id, productId: p?.id ?? null, score: result.score, reasons, source: "ADMIN", note: input.note, status: "SUGGESTED", createdBy: a.userId, ...stamp(ctx) });
  await audit(ctx, "match.create", "match", m.id, `${c.nameEn} ↔ ${b.companyName}`);
  await notify(ctx, { role: "EXPORTER", id: c.id }, "ADMIN_APPROVAL", { ko: "운영팀 추천 바이어", en: "Buyer introduced by our team" }, { ko: `${b.companyName} 바이어를 추천드립니다. 미팅 요청 여부는 직접 결정하세요.`, en: `We recommend ${b.companyName}. You decide whether to request a meeting.` }, `/app/buyers/${b.id}`);
  await notify(ctx, { role: "BUYER", id: b.id }, "ADMIN_APPROVAL", { ko: "운영팀 추천 브랜드", en: "Brand introduced by our team" }, { ko: `${c.brandName} 브랜드를 추천드립니다.`, en: `We think ${c.nameEn} could fit your sourcing needs.` }, `/app/marketplace?company=${c.id}`);
  return m;
}

// ── Rewards ────────────────────────────────────────────────
export async function listRewards(ctx: ServiceContext) {
  const a = requireActor(ctx);
  return (await ctx.repos.rewards.list()).filter((r) => isAdmin(a) || ownsBuyer(a, r.buyerId)).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
}

const REWARD_FLOW: Record<string, Reward["status"][]> = {
  markEligible: ["PENDING_ATTENDANCE"],
  approve: ["ELIGIBLE"],
  markPaid: ["APPROVED"],
  void: ["PENDING_ATTENDANCE", "ELIGIBLE", "APPROVED"],
};

export async function actOnReward(ctx: ServiceContext, input: { id: string; action: "approve" | "markPaid" | "void" | "markEligible"; paymentReference?: string; note?: string }) {
  const a = requireRole(ctx, "ADMIN");
  const r = await ctx.repos.rewards.get(input.id);
  if (!r) throw new AppError("NOT_FOUND", "Reward not found");
  if (!REWARD_FLOW[input.action].includes(r.status)) throw new AppError("INVALID_TRANSITION", `Cannot ${input.action} a reward in status ${r.status}`);
  const patch: Partial<Reward> =
    input.action === "markEligible" ? { status: "ELIGIBLE", note: input.note ?? "Attendance confirmed by admin" }
    : input.action === "approve" ? { status: "APPROVED", approvedBy: a.userId }
    : input.action === "markPaid" ? { status: "PAID", paidAt: iso(ctx), paymentReference: input.paymentReference ?? "", note: input.note }
    : { status: "VOID", note: input.note };
  if (input.action === "markPaid" && !input.paymentReference) throw new AppError("VALIDATION", "Record the manual payment reference");
  if (input.action === "markEligible") {
    const m = await ctx.repos.meetings.get(r.meetingId);
    if (m) await ctx.repos.meetings.update(m.id, { attendance: { exporter: m.attendance?.exporter ?? true, buyer: true } });
  }
  const u = await ctx.repos.rewards.update(r.id, patch);
  await audit(ctx, `reward.${input.action}`, "reward", r.id, input.paymentReference ?? input.note);
  await notify(ctx, { role: "BUYER", id: r.buyerId }, "REWARD_STATUS", { ko: "보상 상태 변경", en: "Reward status updated" }, { ko: `보상 ${r.amount} ${r.currency}: ${patch.status}`, en: `Reward ${r.amount} ${r.currency}: ${patch.status}` }, "/app/rewards");
  return u;
}

// ── Glossary ───────────────────────────────────────────────
export async function listGlossary(ctx: ServiceContext) {
  requireActor(ctx);
  return (await ctx.repos.glossary_terms.list()).sort((a, b) => a.category.localeCompare(b.category) || a.en.localeCompare(b.en));
}
export async function createGlossaryTerm(ctx: ServiceContext, input: { ko: string; en: string; aliases: string[]; avoid?: string[]; description: string; category: import("@/types/domain").GlossaryCategory }) {
  requireRole(ctx, "ADMIN");
  const dup = (await ctx.repos.glossary_terms.list()).find((t) => t.en.toLowerCase() === input.en.toLowerCase());
  if (dup) throw new AppError("CONFLICT", `Term "${input.en}" already exists`);
  const t = await ctx.repos.glossary_terms.insert({ id: newId(), ...input, ...stamp(ctx) });
  await audit(ctx, "glossary.create", "glossary_term", t.id, t.en);
  return t;
}
export async function updateGlossaryTerm(ctx: ServiceContext, input: { id: string; ko: string; en: string; aliases: string[]; avoid?: string[]; description: string; category: import("@/types/domain").GlossaryCategory }) {
  requireRole(ctx, "ADMIN");
  const { id, ...patch } = input;
  const t = await ctx.repos.glossary_terms.update(id, patch);
  await audit(ctx, "glossary.update", "glossary_term", id, t.en);
  return t;
}
export async function deleteGlossaryTerm(ctx: ServiceContext, { id }: { id: string }) {
  requireRole(ctx, "ADMIN");
  await ctx.repos.glossary_terms.remove(id);
  await audit(ctx, "glossary.delete", "glossary_term", id);
  return { ok: true };
}

// ── Notifications ──────────────────────────────────────────
function recipientKey(a: { role: string; companyId?: string | null; buyerId?: string | null }) {
  return a.role === "ADMIN" ? "admin" : a.role === "EXPORTER" ? a.companyId ?? "" : a.buyerId ?? "";
}
export async function listNotifications(ctx: ServiceContext) {
  const a = requireActor(ctx);
  return (await ctx.repos.notifications.list({ recipientRole: a.role, recipientId: recipientKey(a) })).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
}
export async function markNotificationRead(ctx: ServiceContext, { id }: { id: string }) {
  const a = requireActor(ctx);
  const n = await ctx.repos.notifications.get(id);
  if (!n || n.recipientRole !== a.role || n.recipientId !== recipientKey(a)) throw new AppError("NOT_FOUND", "Notification not found");
  return ctx.repos.notifications.update(id, { read: true });
}
export async function markAllNotificationsRead(ctx: ServiceContext) {
  for (const n of await listNotifications(ctx)) if (!n.read) await ctx.repos.notifications.update(n.id, { read: true });
  return { ok: true };
}

// ── Audit / usage / stats ──────────────────────────────────
export async function listAudit(ctx: ServiceContext) {
  requireRole(ctx, "ADMIN");
  return (await ctx.repos.audit_logs.list()).sort((x, y) => y.createdAt.localeCompare(x.createdAt)).slice(0, 300);
}

export interface StatValue { value: number | null; numerator?: number; denominator?: number; definition: { ko: string; en: string } }

export async function platformStats(ctx: ServiceContext) {
  requireRole(ctx, "ADMIN");
  const [companies, buyers, meetings, deals, samples, quotes, rewards, usage, products, profiles, feedback, demands, verifications] = await Promise.all([
    ctx.repos.companies.list(), ctx.repos.buyers.list(), ctx.repos.meetings.list(), ctx.repos.deals.list(),
    ctx.repos.sample_requests.list(), ctx.repos.quotation_requests.list(), ctx.repos.rewards.list(), ctx.repos.usage_logs.list(), ctx.repos.products.list(),
    ctx.repos.profiles.list(), ctx.repos.meeting_feedback.list(), ctx.repos.buyer_demands.list(), ctx.repos.verification_records.list(),
  ]);
  const toBuyer = meetings.filter((m) => m.requestedBy === "EXPORTER");
  const RESPONDED = ["ACCEPTED", "DECLINED", "RESCHEDULE_REQUESTED", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "NO_SHOW"];
  const responded = toBuyer.filter((m) => RESPONDED.includes(m.status) || !!m.scheduledAt || m.proposals.some((p) => p.proposedBy === "BUYER"));
  const expiredToBuyer = toBuyer.filter((m) => m.status === "EXPIRED");
  const scheduledPlus = meetings.filter((m) => ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "NO_SHOW"].includes(m.status) || (m.status === "CANCELLED" && m.scheduledAt));
  const completed = meetings.filter((m) => m.status === "COMPLETED");
  const noShow = meetings.filter((m) => m.status === "NO_SHOW");
  const dealsWithSample = new Set(samples.map((s) => s.dealId).filter(Boolean));
  const dealsWithQuote = new Set(quotes.map((q) => q.dealId).filter(Boolean));
  const confirmedOrders = deals.filter((d) => (d.orderConfirmedBy ?? []).includes("EXPORTER") && (d.orderConfirmedBy ?? []).includes("BUYER"));
  const meetingDeals = deals.filter((d) => d.meetingIds.length > 0);
  const s = (n: number, d: number, ko: string, en: string): StatValue => ({ value: pct(n, d), numerator: n, denominator: d, definition: { ko, en } });
  const hours = (from: string, to: string) => (new Date(to).getTime() - new Date(from).getTime()) / 3_600_000;
  const median = (xs: number[]): number | null => { if (!xs.length) return null; const v = [...xs].sort((a, b) => a - b); const k = Math.floor(v.length / 2); return v.length % 2 ? v[k] : (v[k - 1] + v[k]) / 2; };
  const avg = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const round1 = (x: number | null) => (x == null ? null : Math.round(x * 10) / 10);
  // Sign-up → profile created (company/buyer linked to a user profile created earlier). Demo seed rows without a profile are skipped.
  const signupHours = profiles.flatMap((p) => {
    const sub = p.companyId ? companies.find((c) => c.id === p.companyId) : p.buyerId ? buyers.find((b) => b.id === p.buyerId) : undefined;
    return sub && sub.createdAt >= p.createdAt ? [hours(p.createdAt, sub.createdAt)] : [];
  });
  const confirmHours = meetings.filter((m) => m.confirmedAt).map((m) => hours(m.createdAt, m.confirmedAt!));
  const costed = meetings.filter((m) => m.status === "COMPLETED" && m.opsCostUsd != null);
  const metric = (value: number | null, unit: string, sample: number, ko: string, en: string) => ({ value, unit, sample, definition: { ko, en } });
  return {
    validation: {
      signupToProfileHours: metric(round1(median(signupHours)), "h", signupHours.length, "가입 → 기업·바이어 프로필 생성까지 걸린 시간(중앙값)", "Median hours from sign-up to company/buyer profile"),
      requestToConfirmHours: metric(round1(median(confirmHours)), "h", confirmHours.length, "미팅 요청 → 일정 확정까지 걸린 시간(중앙값, 확정 시각이 기록된 미팅만)", "Median hours from request to confirmation (meetings with a recorded confirmation time)"),
      requestToCompletion: s(completed.length, meetings.length, "완료된 미팅 / 전체 미팅 요청", "Completed meetings / all meeting requests"),
      matchSatisfaction: metric(round1(avg(feedback.map((f) => f.matchFit).filter((x): x is number => x != null))), "/5", feedback.filter((f) => f.matchFit != null).length, "미팅 후 피드백의 '상대가 잘 맞았나요' 평균(1–5)", "Average post-meeting match-fit rating (1–5)"),
      translationRating: metric(round1(avg(feedback.map((f) => f.translationQuality).filter((x): x is number => x != null))), "/5", feedback.filter((f) => f.translationQuality != null).length, "미팅 후 피드백의 AI 통역 평가 평균(1–5)", "Average post-meeting interpreting rating (1–5)"),
      costPerMeeting: metric(round1(avg(costed.map((m) => m.opsCostUsd!))), "USD", costed.length, "운영비가 입력된 완료 미팅의 평균 운영비", "Average ops cost of completed meetings with a recorded cost"),
      rearranged: metric(meetings.filter((m) => m.replacementForMeetingId).length, "", meetings.length, "불발 미팅을 대신해 다시 주선된 미팅 수", "Meetings arranged as a replacement for a failed one"),
      activeDemands: metric(demands.filter((d) => d.status === "ACTIVE").length, "", demands.length, "활성 상태인 바이어 구매 수요 수", "Active buyer demands"),
      verifiedItems: metric(verifications.filter((v) => v.status === "VERIFIED").length, "", verifications.length, "검증 완료된 검증 항목 수 / 전체 검증 기록", "Verified items / all verification records"),
      feedbackWithTranslationProblems: metric(feedback.filter((f) => f.translationProblems.trim()).length, "", feedback.length, "통역 문제를 적은 피드백 수", "Feedback entries reporting interpreting problems"),
    },
    counts: {
      companies: companies.length,
      companiesPending: companies.filter((c) => c.approvalStatus === "PENDING").length,
      buyers: buyers.length,
      buyersVerified: buyers.filter((b) => b.verificationStatus === "VERIFIED").length,
      buyersPartner: buyers.filter((b) => b.partnerStatus === "ACTIVE").length,
      products: products.length,
      meetingRequests: meetings.length,
      ordersConfirmed: confirmedOrders.length,
      unanswered: meetings.filter((m) => m.bundlePayment !== "PENDING" && (m.status === "REQUESTED" || m.status === "RESCHEDULE_REQUESTED")).length,
      expired: meetings.filter((m) => m.status === "EXPIRED").length,
    },
    rates: {
      responseRate: s(responded.length, responded.length + expiredToBuyer.length, "바이어 응답 요청 / (응답 + 기한 만료) — 기업→바이어 요청 기준", "Buyer-responded / (responded + expired), exporter→buyer requests"),
      meetingRate: s(scheduledPlus.length, meetings.length, "일정 확정 이상 도달 미팅 / 전체 미팅 요청", "Requests that reached SCHEDULED or later / all requests"),
      attendanceRate: s(completed.length, completed.length + noShow.length, "완료 / (완료 + 노쇼)", "Completed / (completed + no-show)"),
      sampleRate: s([...dealsWithSample].filter((d) => meetingDeals.some((m) => m.id === d)).length, meetingDeals.length, "샘플 요청이 있는 미팅 기반 거래 / 미팅 기반 거래", "Meeting-originated deals with a sample request / meeting-originated deals"),
      quoteRate: s([...dealsWithQuote].filter((d) => meetingDeals.some((m) => m.id === d)).length, meetingDeals.length, "견적 요청이 있는 미팅 기반 거래 / 미팅 기반 거래", "Meeting-originated deals with a quote request / meeting-originated deals"),
    },
    rewardsPending: rewards.filter((r) => r.status === "ELIGIBLE" || r.status === "APPROVED" || r.status === "PENDING_ATTENDANCE").reduce((acc, r) => { acc[r.currency] = (acc[r.currency] ?? 0) + r.amount; return acc; }, {} as Record<string, number>),
    rewardsPaid: rewards.filter((r) => r.status === "PAID").reduce((acc, r) => { acc[r.currency] = (acc[r.currency] ?? 0) + r.amount; return acc; }, {} as Record<string, number>),
    usage: usage.reduce((acc, u) => { const k = `${u.kind}:${u.provider}`; acc[k] = (acc[k] ?? 0) + u.units; return acc; }, {} as Record<string, number>),
    dealsByStage: deals.reduce((acc, d) => { acc[d.stage] = (acc[d.stage] ?? 0) + 1; return acc; }, {} as Record<string, number>),
    meetingsByStatus: meetings.reduce((acc, m) => { acc[m.status] = (acc[m.status] ?? 0) + 1; return acc; }, {} as Record<string, number>),
  };
}
