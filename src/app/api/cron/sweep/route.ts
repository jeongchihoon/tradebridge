import { getAppMode } from "@/config/env";
import { AppError } from "@/lib/errors";
import { buildLiveContext } from "@/lib/server/context";
import { handle } from "@/lib/server/http";
import { sweepMeetings } from "@/lib/services/meetings";
import { getLandingRepo } from "@/lib/server/landing";
import { purgeExpiredLandingData } from "@/lib/services/landing";

export const dynamic = "force-dynamic";

/**
 * Vercel Cron target (see vercel.json): expires unanswered requests, sends reminders,
 * and deletes landing-page applications past their retention date.
 * Protected by CRON_SECRET (Vercel sends `Authorization: Bearer <CRON_SECRET>`).
 */
export async function GET(req: Request) {
  return handle(async () => {
    if (getAppMode() !== "live") throw new AppError("DEMO_MODE_CLIENT_STORE", "DEMO runs the sweep in the browser");
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) throw new AppError("UNAUTHENTICATED", "Invalid cron secret");
    const ctx = await buildLiveContext();
    ctx.actor = { userId: "system-cron", role: "ADMIN", name: "cron", email: "", locale: "en", timezone: "UTC" };
    const meetings = await sweepMeetings(ctx);
    // Separate from the meeting sweep: a landing storage problem must not stop meeting reminders.
    const landingPurged = await purgeExpiredLandingData(getLandingRepo()).catch(() => null);
    return { ...meetings, landingPurged };
  });
}
