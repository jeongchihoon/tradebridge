import { describe, expect, it } from "vitest";
import { endTestMeeting, quickTestMeeting, TEST_PAIR } from "@/lib/services/testing";
import type { LocalTestAuthProvider } from "@/lib/providers/types";
import { makeWorld } from "./helpers";

const stubAuth: LocalTestAuthProvider = { signIn: async () => ({ role: "EXPORTER", session: { access_token: "", refresh_token: "" } }) };

function world() {
  const w = makeWorld();
  // Start from a clean slate between the test pair: close any meeting the seed created for it.
  for (const m of w.store.read().meetings) {
    if (m.companyId === TEST_PAIR.companyId && m.buyerId === TEST_PAIR.buyerId) w.repos.meetings.update(m.id, { status: "COMPLETED" });
  }
  return w;
}

describe("quick test meeting", () => {
  it("is refused when the temporary test login is not enabled", async () => {
    const w = world();
    await expect(quickTestMeeting(w.exporter())).rejects.toThrow(/임시 로그인/);
  });

  it("gives both test accounts the same scheduled room", async () => {
    const w = world();
    const ex = await quickTestMeeting({ ...w.exporter(), localTestAuth: stubAuth });
    const bu = await quickTestMeeting({ ...w.buyer(), localTestAuth: stubAuth });
    expect(ex.created).toBe(true);
    expect(bu).toEqual({ meetingId: ex.meetingId, created: false });
    const m = await w.repos.meetings.get(ex.meetingId);
    expect(m?.status).toBe("SCHEDULED");
    expect(m && [m.companyId, m.buyerId]).toEqual([TEST_PAIR.companyId, TEST_PAIR.buyerId]);
  });

  it("schedules an open request instead of violating one-active-meeting-per-pair", async () => {
    const w = world();
    const t = new Date().toISOString();
    await w.repos.meetings.insert({ id: "open-req", companyId: TEST_PAIR.companyId, buyerId: TEST_PAIR.buyerId, productIds: [], requestedBy: "EXPORTER", requestedByUserId: "x", message: "m", status: "REQUESTED", proposals: [], scheduledAt: null, durationMin: 30, respondBy: t, roomName: "tb-open", isDemo: true, createdAt: t, updatedAt: t });
    const r = await quickTestMeeting({ ...w.buyer(), localTestAuth: stubAuth });
    expect(r).toEqual({ meetingId: "open-req", created: false });
    expect((await w.repos.meetings.get("open-req"))?.status).toBe("SCHEDULED");
  });

  it("rejects accounts outside the test pair", async () => {
    const w = world();
    const other = w.store.read().profiles.find((p) => p.role === "EXPORTER" && p.companyId !== TEST_PAIR.companyId);
    if (!other) return;
    await expect(quickTestMeeting({ ...w.as(other.id), localTestAuth: stubAuth })).rejects.toThrow(/테스트 계정/);
  });

  it("logging out closes the test meeting, so the next login starts a clean one", async () => {
    const w = world();
    const first = await quickTestMeeting({ ...w.exporter(), localTestAuth: stubAuth });
    await w.repos.meetings.update(first.meetingId, { status: "IN_PROGRESS" });
    expect(await endTestMeeting({ ...w.buyer(), localTestAuth: stubAuth })).toEqual({ closed: 1 });
    expect((await w.repos.meetings.get(first.meetingId))?.status).toBe("COMPLETED"); // kept, not deleted
    const next = await quickTestMeeting({ ...w.exporter(), localTestAuth: stubAuth });
    expect(next.created).toBe(true);
    expect(next.meetingId).not.toBe(first.meetingId);
    expect(await quickTestMeeting({ ...w.buyer(), localTestAuth: stubAuth })).toEqual({ meetingId: next.meetingId, created: false });
  });

  it("only test accounts on a test-login server can close test meetings", async () => {
    const w = world();
    await expect(endTestMeeting(w.exporter())).rejects.toThrow(/임시 로그인/);
    const other = w.store.read().profiles.find((p) => p.role === "EXPORTER" && p.companyId !== TEST_PAIR.companyId);
    if (other) await expect(endTestMeeting({ ...w.as(other.id), localTestAuth: stubAuth })).rejects.toThrow(/테스트 계정/);
  });
});
