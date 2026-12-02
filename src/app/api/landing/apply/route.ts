import type { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/server/http";
import { getLandingRepo, landingEnv, rateLimit, readLandingBody } from "@/lib/server/landing";
import { submitLandingApplication } from "@/lib/services/landing";
import { lpApplicationSchema } from "@/lib/validation/landing";

export const dynamic = "force-dynamic";

/**
 * Public: pre-launch application from /buyer-meeting. Validated again on the server with the same Zod schema
 * as the form. Field errors come back as { error: { code: "VALIDATION", details: { fields: { name: message } } } }.
 */
export async function POST(req: NextRequest) {
  return handle(async () => {
    rateLimit(req, "lp-apply", 8, 10 * 60_000);
    const parsed = lpApplicationSchema.safeParse(await readLandingBody(req));
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "fields" && typeof issue.path[1] === "string" && !fields[issue.path[1]]) fields[issue.path[1]] = issue.message;
      }
      throw new AppError("VALIDATION", "입력 내용을 확인해 주세요.", { fields });
    }
    return submitLandingApplication(getLandingRepo(), parsed.data, landingEnv(req));
  });
}
