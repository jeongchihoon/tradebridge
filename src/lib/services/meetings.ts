import type { Meeting, Role, TimeProposal } from "@/types/domain";
import type { MeetingActionInput, MeetingRequestInput } from "@/lib/validation/schemas";
import { assertCanRequest, trustOf } from "./verify";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/utils";
import { assertTransition, PENDING_RESPONSE, TERMINAL_STATUSES } from "@/features/meetings/state-machine";
import { rankBuyers } from "@/features/matching/engine";
import { DEFAULT_REWARD_POLICY } from "@/config/matching";
import { ADMIN_RECIPIENT, assertPartyOrAdmin, audit, isAdmin, iso, notify, ownsBuyer, ownsCompany, partyOf, requireActor, stamp, type ServiceContext } from "./context";
import { getSettings } from "./admin";
import { ensureDealForMeeting } from "./deals";
import { buyerRequestLanguage, type RequestLanguage } from "@/config/request-languages";
import { awaitingBundlePayment } from "@/features/meetings/bundle";

const counterpartOf = (r: Role): Role => (r === "EXPORTER" ? "BUYER" : "EXPORTER");
const recipientFor = (m: Meeting, r: Role) => ({ role: r, id: r === "EXPORTER" ? m.companyId : m.buyerId });

/**
 * Expires unanswered requests past their deadline and sends reminders for meetings
 * starting within 24h. DEMO runs it on read; LIVE runs it from /api/cron/sweep (Vercel Cron).
 */
export async function sweepMeetings(ctx: ServiceContext) {
  const now = ctx.now();
  const all = await ctx.repos.meetings.list();
  let expired = 0;
  let reminded = 0;
  for (const m of all) {
    if (!awaitingBundlePayment(m) && PENDING_RESPONSE.includes(m.status) && new Date(m.respondBy) < now) {
      await ctx.repos.meetings.update(m.id, { status: "EXPIRED" });
      expired++;
      const pending = m.proposals.at(-1)?.proposedBy ?? m.requestedBy;
      const late = counterpartOf(pending);
      await notify(ctx, recipientFor(m, pending), "RESPONSE_EXPIRED", { ko: "미팅 요청 응답 기한 만료", en: "Meeting request expired" }, { ko: "상대방이 기한 내 응답하지 않았습니다. 대체 바이어 추천을 확인하세요.", en: "No response before the deadline. See alternative suggestions." }, `/app/meetings/${m.id}`);
      await notify(ctx, ADMIN_RECIPIENT, "RESPONSE_EXPIRED", { ko: "미응답 미팅 요청", en: "Unanswered meeting request" }, { ko: `${late === "BUYER" ? "바이어" : "기업"} 미응답, 대체 연결 검토`, en: `${late === "BUYER" ? "Buyer" : "Brand"} did not respond. Review a replacement` }, `/app/admin/meetings`);
    }
    if (m.status === "SCHEDULED" && m.scheduledAt && !m.reminderSentAt) {
      const diff = new Date(m.scheduledAt).getTime() - now.getTime();
      if (diff > 0 && diff < 24 * 3600_000) {
        await ctx.repos.meetings.update(m.id, { reminderSentAt: now.toISOString() });
        for (const r of ["EXPORTER", "BUYER"] as Role[]) {
          await notify(ctx, recipientFor(m, r), "MEETING_REMINDER", { ko: "미팅 시작 예정", en: "Meeting starting soon" }, { ko: "24시간 이내에 예정된 미팅이 있습니다.", en: "You have a meeting within 24 hours." }, `/app/meetings/${m.id}`);
        }
        reminded++;
      }
    }
  }
  return { expired, reminded };
}

export async function listMeetings(ctx: ServiceContext) {
  const a = requireActor(ctx);
  if (ctx.mode === "demo") await sweepMeetings(ctx);
  const all = await ctx.repos.meetings.list();
  return all
    .filter((m) => isAdmin(a) || (awaitingBundlePayment(m) ? (m.requestedBy === "EXPORTER" ? ownsCompany(a, m.companyId) : ownsBuyer(a, m.buyerId)) : ownsCompany(a, m.companyId) || ownsBuyer(a, m.buyerId)))
    .sort((x, y) => (y.scheduledAt ?? y.createdAt).localeCompare(x.scheduledAt ?? x.createdAt));
}

export async function getMeeting(ctx: ServiceContext, { id }: { id: string }) {
  const a = requireActor(ctx);
  const m = await ctx.repos.meetings.get(id);
  if (!m) throw new AppError("NOT_FOUND", "Meeting not found");
  if (awaitingBundlePayment(m) && !isAdmin(a) && !(m.requestedBy === "EXPORTER" ? ownsCompany(a, m.companyId) : ownsBuyer(a, m.buyerId))) throw new AppError("NOT_FOUND", "Meeting not found");
  assertPartyOrAdmin(a, m);
  return m;
}

export async function translateRequest(ctx: ServiceContext, input: { id: string; language?: RequestLanguage }) {
  const meeting = await getMeeting(ctx, input);
  const buyer = await ctx.repos.buyers.get(meeting.buyerId);
  if (!buyer) throw new AppError("NOT_FOUND", "Buyer not found");
  const language = input.language ?? (meeting.requestedBy === "BUYER" ? "ko" : buyerRequestLanguage(buyer.country, buyer.language));
  if (!ctx.requestTranslator) throw new AppError("NOT_CONFIGURED", "요청 내용 번역을 사용할 수 없습니다. 운영팀에 문의해 주세요.");
  const message = await ctx.requestTranslator.translate(meeting.message, language);
  return { message, language };
}

export async function requestMeeting(ctx: ServiceContext, input: MeetingRequestInput) {
  const a = requireActor(ctx);
  const role = partyOf(a, input);
  if (!role) throw new AppError("FORBIDDEN", "You can only request meetings for your own company/buyer profile");
  const [company, buyer] = await Promise.all([ctx.repos.companies.get(input.companyId), ctx.repos.buyers.get(input.buyerId)]);
  if (!company || !buyer) throw new AppError("NOT_FOUND", "Counterpart not found");
  await assertCanRequest(ctx, role === "EXPORTER" ? "company" : "buyer", role === "EXPORTER" ? company.id : buyer.id);
  if (role === "EXPORTER" && (buyer.approvalStatus !== "APPROVED" || !buyer.acceptingMeetings)) throw new AppError("CONFLICT", "This buyer is not accepting meeting requests");
  const open = (await ctx.repos.meetings.list({ companyId: input.companyId, buyerId: input.buyerId })).find((m) => !TERMINAL_STATUSES.includes(m.status) && m.status !== "IN_PROGRESS");
  if (open) throw new AppError("CONFLICT", "An active meeting request already exists with this counterpart", { meetingId: open.id });
  const now = ctx.now();
  for (const p of input.proposals) if (new Date(p.startsAt) <= now) throw new AppError("VALIDATION", "Proposed times must be in the future");
  const settings = await getSettings(ctx);
  const hours = role === "EXPORTER" ? buyer.responseDeadlineHours || settings.defaultResponseHours : settings.defaultResponseHours;
  const m: Meeting = {
    id: newId(), companyId: input.companyId, buyerId: input.buyerId, productIds: input.productIds, requestedBy: role, requestedByUserId: a.userId,
    message: input.message, status: "REQUESTED", bundlePayment: ctx.meetingBundleOnRequest,
    proposals: input.proposals.map((p) => ({ id: newId(), startsAt: p.startsAt, durationMin: p.durationMin, proposedBy: role })),
    scheduledAt: null, durationMin: input.proposals[0].durationMin, respondBy: new Date(now.getTime() + hours * 3600_000).toISOString(),
    attendance: { exporter: null, buyer: null }, roomName: `tb-${newId().slice(0, 8)}`, replacementForMeetingId: input.replacementForMeetingId ?? null,
    isDemo: ctx.mode === "demo", ...stamp(ctx),
  };
  await ctx.repos.meetings.insert(m);
  if (awaitingBundlePayment(m)) {
    await notify(ctx, ADMIN_RECIPIENT, "MEETING_REQUESTED", { ko: "미팅 상품 결제 확인 필요", en: "Meeting payment needs review" }, { ko: `${role === "EXPORTER" ? company.brandName : buyer.companyName}의 결제 확인 대기`, en: `Payment pending for ${role === "EXPORTER" ? company.brandName : buyer.companyName}` }, `/app/meetings/${m.id}`);
  } else await releaseRequest(ctx, m, company.brandName, buyer.companyName);
  return m;
}

async function releaseRequest(ctx: ServiceContext, m: Meeting, companyName: string, buyerName: string) {
  if (m.requestedBy === "EXPORTER") {
    const buyer = await ctx.repos.buyers.get(m.buyerId);
    if (buyer) await ctx.repos.buyers.update(buyer.id, { stats: { ...buyer.stats, requestsReceived: buyer.stats.requestsReceived + 1 } });
  }
  const from = m.requestedBy === "EXPORTER" ? companyName : buyerName;
  await notify(ctx, recipientFor(m, counterpartOf(m.requestedBy)), "MEETING_REQUESTED", { ko: "신규 미팅 요청", en: "New meeting request" }, { ko: `${from}에서 미팅을 요청했습니다.`, en: `${from} requested a meeting.` }, `/app/meetings/${m.id}`);
}

/** Admin records a payment already verified outside the app; this never charges a card. */
export async function confirmMeetingPayment(ctx: ServiceContext, { id, reference }: { id: string; reference: string }) {
  const a = requireActor(ctx);
  if (!isAdmin(a)) throw new AppError("FORBIDDEN", "운영자만 결제를 확인할 수 있습니다.");
  const m = await ctx.repos.meetings.get(id);
  if (!m || !awaitingBundlePayment(m) || m.status !== "REQUESTED") throw new AppError("CONFLICT", "결제 확인을 기다리는 미팅 요청이 아닙니다.");
  const requester = m.requestedBy === "EXPORTER" ? (["company", m.companyId] as const) : (["buyer", m.buyerId] as const);
  if (!(await trustOf(ctx, requester[0], requester[1])).verified) throw new AppError("CONFLICT", "신청자의 회사 확인(사업체·담당자)을 먼저 완료해 주세요. 검증 관리에서 확인할 수 있습니다.");
  if (!m.proposals.some((p) => new Date(p.startsAt) > ctx.now())) throw new AppError("CONFLICT", "제안한 시간이 모두 지났습니다. 신청자가 이 요청을 취소하고 새 시간으로 다시 신청해야 합니다.");
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(reference.trim())))).map((b) => b.toString(16).padStart(2, "0")).join("");
  if ((await ctx.repos.meetings.list()).some((other) => other.bundlePaymentDigest === digest)) throw new AppError("CONFLICT", "이미 사용한 결제 확인 번호입니다.");
  const buyer = await ctx.repos.buyers.get(m.buyerId);
  const company = await ctx.repos.companies.get(m.companyId);
  if (!buyer || !company) throw new AppError("NOT_FOUND", "Counterpart not found");
  const settings = await getSettings(ctx);
  const hours = m.requestedBy === "EXPORTER" ? buyer.responseDeadlineHours || settings.defaultResponseHours : settings.defaultResponseHours;
  const updated = await ctx.repos.meetings.update(id, { bundlePayment: "PAID", bundlePaymentDigest: digest, respondBy: new Date(ctx.now().getTime() + hours * 3600_000).toISOString() }, { bundlePayment: "PENDING", status: "REQUESTED" });
  await audit(ctx, "MEETING_PAYMENT_CONFIRMED", "meeting", id);
  await releaseRequest(ctx, updated, company.brandName, buyer.companyName);
  return updated;
}

async function markBuyerResponded(ctx: ServiceContext, m: Meeting, role: Role) {
  // Count the buyer's FIRST response to an exporter-initiated request.
  if (role !== "BUYER" || m.requestedBy !== "EXPORTER" || m.status !== "REQUESTED") return;
  const b = await ctx.repos.buyers.get(m.buyerId);
  if (b) await ctx.repos.buyers.update(b.id, { stats: { ...b.stats, responded: b.stats.responded + 1 } });
}

export async function actOnMeeting(ctx: ServiceContext, input: MeetingActionInput) {
  const a = requireActor(ctx);
  const m = await ctx.repos.meetings.get(input.id);
  if (!m) throw new AppError("NOT_FOUND", "Meeting not found");
  const role = partyOf(a, m);
  const admin = isAdmin(a);
  if (!role && !admin) throw new AppError("FORBIDDEN", "Not a participant");
  if (awaitingBundlePayment(m) && (input.action !== "cancel" || role !== m.requestedBy)) throw new AppError("CONFLICT", "결제 확인 후 진행할 수 있습니다.");
  const lastProposer = m.proposals.at(-1)?.proposedBy ?? m.requestedBy;
  const t = iso(ctx);
  const patch: Partial<Meeting> = {};
  let notifyType: import("@/types/domain").NotificationType | null = null;
  let msg = { ko: "", en: "" };

  switch (input.action) {
    case "accept": {
      if (role !== counterpartOf(lastProposer)) throw new AppError("FORBIDDEN", "Only the party receiving the proposal can accept");
      const p = m.proposals.find((x) => x.id === input.proposalId);
      if (!p) throw new AppError("VALIDATION", "Choose one of the proposed times");
      if (new Date(p.startsAt) <= ctx.now()) throw new AppError("VALIDATION", "That time has already passed; propose a new time");
      assertTransition(m.status, "ACCEPTED");
      // Buyers are checked too (user directive 2026-12-06): business + "works there" at least in review before accepting.
      if (role === "BUYER" && !admin) await assertCanRequest(ctx, "buyer", m.buyerId);
      await markBuyerResponded(ctx, m, role);
      Object.assign(patch, { status: "ACCEPTED", scheduledAt: p.startsAt, durationMin: p.durationMin });
      notifyType = "MEETING_ACCEPTED"; msg = { ko: "미팅 요청이 수락되었습니다. 일정을 확정해 주세요.", en: "Your meeting request was accepted. Please confirm the schedule." };
      break;
    }
    case "decline": {
      if (role !== counterpartOf(lastProposer)) throw new AppError("FORBIDDEN", "Only the receiving party can decline");
      assertTransition(m.status, "DECLINED");
      await markBuyerResponded(ctx, m, role);
      Object.assign(patch, { status: "DECLINED", declineReason: input.reason ?? "" });
      notifyType = "MEETING_DECLINED"; msg = { ko: "미팅 요청이 거절되었습니다.", en: "Your meeting request was declined." };
      break;
    }
    case "propose": {
      if (!role) throw new AppError("FORBIDDEN", "Only participants can propose times");
      if (m.status === "REQUESTED" || m.status === "RESCHEDULE_REQUESTED") {
        if (role !== counterpartOf(lastProposer)) throw new AppError("FORBIDDEN", "Wait for the other party to respond to your proposal");
      }
      if (!input.proposals?.length) throw new AppError("VALIDATION", "Provide at least one time");
      for (const p of input.proposals) if (new Date(p.startsAt) <= ctx.now()) throw new AppError("VALIDATION", "Proposed times must be in the future");
      assertTransition(m.status, "RESCHEDULE_REQUESTED");
      await markBuyerResponded(ctx, m, role);
      const proposals: TimeProposal[] = [...m.proposals, ...input.proposals.map((p) => ({ id: newId(), startsAt: p.startsAt, durationMin: p.durationMin, proposedBy: role }))];
      const settings = await getSettings(ctx);
      Object.assign(patch, { status: "RESCHEDULE_REQUESTED", proposals, scheduledAt: null, reminderSentAt: null, respondBy: new Date(ctx.now().getTime() + settings.defaultResponseHours * 3600_000).toISOString() });
      notifyType = "MEETING_RESCHEDULE"; msg = { ko: "상대방이 다른 미팅 시간을 제안했습니다.", en: "The other party proposed a different time." };
      break;
    }
    case "confirm": {
      if (!role && !admin) throw new AppError("FORBIDDEN", "Not allowed");
      assertTransition(m.status, "SCHEDULED");
      Object.assign(patch, { status: "SCHEDULED", confirmedAt: t });
      notifyType = "MEETING_SCHEDULED"; msg = { ko: "미팅 일정이 확정되었습니다.", en: "The meeting is scheduled." };
      break;
    }
    case "cancel": {
      assertTransition(m.status, "CANCELLED");
      Object.assign(patch, { status: "CANCELLED", declineReason: input.reason ?? "" });
      notifyType = "MEETING_CANCELLED"; msg = { ko: "미팅이 취소되었습니다.", en: "The meeting was cancelled." };
      break;
    }
    case "start": {
      if (!role) throw new AppError("FORBIDDEN", "Only participants can join");
      if (m.status === "IN_PROGRESS") {
        return ctx.repos.meetings.update(m.id, { attendance: { exporter: m.attendance?.exporter ?? null, buyer: m.attendance?.buyer ?? null, [role === "EXPORTER" ? "exporter" : "buyer"]: true } as Meeting["attendance"] });
      }
      assertTransition(m.status, "IN_PROGRESS");
      Object.assign(patch, { status: "IN_PROGRESS", startedAt: t, attendance: { exporter: role === "EXPORTER" ? true : m.attendance?.exporter ?? null, buyer: role === "BUYER" ? true : m.attendance?.buyer ?? null } });
      break;
    }
    case "complete": {
      if (!role && !admin) throw new AppError("FORBIDDEN", "Not allowed");
      assertTransition(m.status, "COMPLETED");
      Object.assign(patch, { status: "COMPLETED", endedAt: t });
      break;
    }
    case "noShow": {
      if (!admin && !role) throw new AppError("FORBIDDEN", "Not allowed");
      const party = input.noShowParty;
      if (!party) throw new AppError("VALIDATION", "Specify which party did not attend");
      if (role && role === party) throw new AppError("FORBIDDEN", "You cannot report yourself as a no-show");
      assertTransition(m.status, "NO_SHOW");
      Object.assign(patch, { status: "NO_SHOW", attendance: { exporter: party === "EXPORTER" ? false : true, buyer: party === "BUYER" ? false : true } });
      if (party === "BUYER") {
        const b = await ctx.repos.buyers.get(m.buyerId);
        if (b) await ctx.repos.buyers.update(b.id, { stats: { ...b.stats, noShows: b.stats.noShows + 1 } });
      }
      await notify(ctx, ADMIN_RECIPIENT, "RESPONSE_EXPIRED", { ko: "노쇼 보고", en: "No-show reported" }, { ko: `${party === "BUYER" ? "바이어" : "수출기업"} 불참`, en: `${party} did not attend` }, "/app/admin/meetings");
      break;
    }
  }

  const updated = await ctx.repos.meetings.update(m.id, patch, awaitingBundlePayment(m) ? { bundlePayment: "PENDING", status: "REQUESTED" } : undefined);
  if (admin) await audit(ctx, `meeting.${input.action}`, "meeting", m.id, input.reason);
  if (notifyType && !awaitingBundlePayment(m)) {
    const actorRole: Role = role ?? "ADMIN";
    const targets: Role[] = admin && !role ? ["EXPORTER", "BUYER"] : [counterpartOf(actorRole)];
    for (const r of targets) await notify(ctx, recipientFor(m, r), notifyType, { ko: msg.ko.split(".")[0], en: msg.en.split(".")[0] }, msg, `/app/meetings/${m.id}`);
  }
  if (input.action === "complete") await onMeetingCompleted(ctx, updated);
  if (input.action === "noShow") await voidRewardsForMeeting(ctx, m.id);
  return updated;
}

async function onMeetingCompleted(ctx: ServiceContext, m: Meeting) {
  const b = await ctx.repos.buyers.get(m.buyerId);
  if (b) await ctx.repos.buyers.update(b.id, { stats: { ...b.stats, meetingsHeld: b.stats.meetingsHeld + 1 } });
  await ensureDealForMeeting(ctx, m);
  const policy = (await getSettings(ctx)).rewardPolicy ?? DEFAULT_REWARD_POLICY;
  if (policy.enabled && b?.partnerStatus === "ACTIVE" && !(await ctx.repos.rewards.list({ meetingId: m.id })).length) {
    const both = m.attendance?.exporter === true && m.attendance?.buyer === true;
    await ctx.repos.rewards.insert({
      id: newId(), buyerId: m.buyerId, meetingId: m.id, amount: policy.amountPerMeeting, currency: policy.currency,
      status: !policy.requireBothAttendance || both ? "ELIGIBLE" : "PENDING_ATTENDANCE", ...stamp(ctx),
    });
    await notify(ctx, { role: "BUYER", id: m.buyerId }, "REWARD_STATUS", { ko: "미팅 참여 보상 등록", en: "Meeting reward recorded" }, { ko: `${policy.amountPerMeeting} ${policy.currency} 보상이 지급 예정으로 등록되었습니다 (관리자 승인 후 수동 지급).`, en: `${policy.amountPerMeeting} ${policy.currency} reward recorded (manual payout after admin approval).` }, "/app/rewards");
  }
}

async function voidRewardsForMeeting(ctx: ServiceContext, meetingId: string) {
  for (const r of await ctx.repos.rewards.list({ meetingId })) if (r.status !== "PAID") await ctx.repos.rewards.update(r.id, { status: "VOID", note: "No-show" });
}

/** Alternative buyers for an expired/declined exporter request (admin or the exporter). */
export async function suggestReplacements(ctx: ServiceContext, { id }: { id: string }) {
  const a = requireActor(ctx);
  const m = await ctx.repos.meetings.get(id);
  if (!m) throw new AppError("NOT_FOUND", "Meeting not found");
  if (!isAdmin(a) && !ownsCompany(a, m.companyId)) throw new AppError("FORBIDDEN", "Not allowed");
  const [company, products, buyers, settings] = await Promise.all([ctx.repos.companies.get(m.companyId), ctx.repos.products.list({ companyId: m.companyId }), ctx.repos.buyers.list(), getSettings(ctx)]);
  if (!company) throw new AppError("NOT_FOUND", "Company not found");
  const focus = m.productIds.length ? products.filter((p) => m.productIds.includes(p.id)) : products;
  const pool = buyers.filter((b) => b.id !== m.buyerId && b.approvalStatus === "APPROVED" && b.acceptingMeetings);
  return rankBuyers(pool, company, focus, settings.matchingWeights, { demands: await ctx.repos.buyer_demands.list(), now: ctx.now() }).filter((r) => r.eligible).slice(0, 5);
}
