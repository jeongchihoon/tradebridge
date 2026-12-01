/**
 * Test-only helpers for live interpreting trials between the two fixed test accounts.
 * Available only where the temporary test login is enabled (ctx.localTestAuth is set),
 * so it never runs in DEMO or in a deployment without the explicit test flags.
 */
import type { Meeting } from "@/types/domain";
import type { ServiceContext } from "./context";
import { iso, partyOf, requireActor } from "./context";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/utils";
import { assertTransition, PENDING_RESPONSE } from "@/features/meetings/state-machine";

import { TEST_PAIR } from "@/lib/testing-pair";
export { TEST_PAIR };
const TEST_DURATION_MIN = 120;

/** Returns a meeting both test accounts can join right now, creating or scheduling one if needed. */
export async function quickTestMeeting(ctx: ServiceContext): Promise<{ meetingId: string; created: boolean }> {
  const a = requireActor(ctx);
  if (!ctx.localTestAuth) throw new AppError("FORBIDDEN", "테스트 회의는 임시 로그인이 켜진 서버에서만 사용할 수 있습니다.");
  if (!partyOf(a, TEST_PAIR)) throw new AppError("FORBIDDEN", "테스트 계정으로 로그인해야 합니다.");
  const t = iso(ctx);
  const list = (await ctx.repos.meetings.list({ companyId: TEST_PAIR.companyId, buyerId: TEST_PAIR.buyerId }))
    .sort((x, y) => y.updatedAt.localeCompare(x.updatedAt));

  const joinable = list.find((m) => m.status === "IN_PROGRESS" || m.status === "SCHEDULED");
  if (joinable) return { meetingId: joinable.id, created: false };

  // An open request between the pair blocks a new one (one active meeting per pair): schedule it now.
  const open = list.find((m) => PENDING_RESPONSE.includes(m.status) || m.status === "ACCEPTED");
  if (open) {
    if (open.status !== "ACCEPTED") assertTransition(open.status, "ACCEPTED");
    assertTransition("ACCEPTED", "SCHEDULED");
    await ctx.repos.meetings.update(open.id, { status: "SCHEDULED", scheduledAt: t, durationMin: TEST_DURATION_MIN });
    return { meetingId: open.id, created: false };
  }

  const m: Meeting = {
    id: newId(), companyId: TEST_PAIR.companyId, buyerId: TEST_PAIR.buyerId, productIds: [],
    requestedBy: "EXPORTER", requestedByUserId: a.userId,
    message: "AI 통역 테스트 회의 (임시) / AI interpreting test meeting (temporary)",
    status: "SCHEDULED",
    proposals: [{ id: newId(), startsAt: t, durationMin: TEST_DURATION_MIN, proposedBy: "EXPORTER" }],
    scheduledAt: t, durationMin: TEST_DURATION_MIN, respondBy: t,
    attendance: { exporter: null, buyer: null }, roomName: `tb-${newId().slice(0, 8)}`, replacementForMeetingId: null,
    isDemo: ctx.mode === "demo", createdAt: t, updatedAt: t,
  };
  await ctx.repos.meetings.insert(m);
  return { meetingId: m.id, created: true };
}

/**
 * TEST ONLY: called when a test account logs out. Closes the pair's open test meeting (kept as a finished
 * meeting, not deleted) so the next test login starts a clean meeting instead of continuing the old subtitles.
 * Real meetings must not work like this; how earlier meetings are kept and resumed is still to be designed.
 */
export async function endTestMeeting(ctx: ServiceContext): Promise<{ closed: number }> {
  const a = requireActor(ctx);
  if (!ctx.localTestAuth) throw new AppError("FORBIDDEN", "테스트 회의는 임시 로그인이 켜진 서버에서만 사용할 수 있습니다.");
  if (!partyOf(a, TEST_PAIR)) throw new AppError("FORBIDDEN", "테스트 계정으로 로그인해야 합니다.");
  const t = iso(ctx);
  let closed = 0;
  for (const m of await ctx.repos.meetings.list({ companyId: TEST_PAIR.companyId, buyerId: TEST_PAIR.buyerId })) {
    if (m.status === "IN_PROGRESS") { await ctx.repos.meetings.update(m.id, { status: "COMPLETED", endedAt: m.endedAt ?? t, updatedAt: t }); closed++; }
    else if (m.status === "SCHEDULED") { await ctx.repos.meetings.update(m.id, { status: "CANCELLED", updatedAt: t }); closed++; }
  }
  return { closed };
}
