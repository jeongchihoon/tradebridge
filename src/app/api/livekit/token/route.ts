import { z } from "zod";
import { integrationStatus } from "@/config/env";
import { AppError } from "@/lib/errors";
import { buildLiveContext } from "@/lib/server/context";
import { handle } from "@/lib/server/http";
import { partyOf, logUsage } from "@/lib/services/context";
import { issueLiveKitToken } from "@/lib/livekit/token";

export const dynamic = "force-dynamic";

/** Issues a LiveKit token ONLY to an approved participant of a SCHEDULED/IN_PROGRESS meeting. */
export async function POST(req: Request) {
  return handle(async () => {
    const { meetingId } = z.object({ meetingId: z.string().min(1) }).parse(await req.json().catch(() => ({})));
    const ctx = await buildLiveContext();
    if (!ctx.actor) throw new AppError("UNAUTHENTICATED", "Sign in required");
    if (!integrationStatus().find((s) => s.key === "livekit")?.configured) throw new AppError("NOT_CONFIGURED", "LiveKit is not configured (LIVEKIT_URL / LIVEKIT_API_KEY / LIVEKIT_API_SECRET)");
    const m = await ctx.repos.meetings.get(meetingId);
    if (!m) throw new AppError("NOT_FOUND", "Meeting not found");
    if (!partyOf(ctx.actor, m)) throw new AppError("FORBIDDEN", "Only meeting participants can join");
    if (!["SCHEDULED", "IN_PROGRESS"].includes(m.status)) throw new AppError("INVALID_TRANSITION", "Meeting is not open for joining");
    await logUsage(ctx, "LIVEKIT_TOKEN", "LIVEKIT", m.id);
    return issueLiveKitToken(ctx.actor, m);
  });
}
