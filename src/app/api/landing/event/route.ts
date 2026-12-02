import type { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/server/http";
import { getLandingRepo, landingEnv, rateLimit, readLandingBody } from "@/lib/server/landing";
import { recordLandingEvent } from "@/lib/services/landing";
import { lpEventSchema } from "@/lib/validation/landing";

export const dynamic = "force-dynamic";

/** Public: landing page funnel events (page view, CTA click, form start, form error). No personal data. */
export async function POST(req: NextRequest) {
  return handle(async () => {
    rateLimit(req, "lp-event", 60, 60_000);
    const parsed = lpEventSchema.safeParse(await readLandingBody(req));
    if (!parsed.success) throw new AppError("VALIDATION", "Invalid event");
    return recordLandingEvent(getLandingRepo(), parsed.data, landingEnv(req));
  });
}
