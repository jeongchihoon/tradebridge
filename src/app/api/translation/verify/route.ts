import { verifySchema } from "@/lib/validation/schemas";
import { verifyTranslation } from "@/features/translation/verify";
import { getAppMode } from "@/config/env";
import { AppError } from "@/lib/errors";
import { buildLiveContext } from "@/lib/server/context";
import { handle } from "@/lib/server/http";
import { getMeetingGlossary } from "@/lib/services/room";

export const dynamic = "force-dynamic";

/**
 * Stateless verification of a (source, translation) pair. Works in both modes.
 * With meetingId (LIVE, participant only) the meeting glossary is applied.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const input = verifySchema.parse(await req.json().catch(() => ({})));
    let glossary: Awaited<ReturnType<typeof getMeetingGlossary>> = [];
    if (input.meetingId && getAppMode() === "live") {
      const ctx = await buildLiveContext();
      if (!ctx.actor) throw new AppError("UNAUTHENTICATED", "Sign in required");
      glossary = await getMeetingGlossary(ctx, { meetingId: input.meetingId });
    }
    return verifyTranslation(input.sourceText, input.translatedText, input.sourceLang, glossary);
  });
}
