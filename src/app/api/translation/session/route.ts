import { z } from "zod";
import { createHash } from "node:crypto";
import { integrationStatus, env } from "@/config/env";
import { AppError } from "@/lib/errors";
import { buildLiveContext } from "@/lib/server/context";
import { handle } from "@/lib/server/http";
import { enforceDailyCap, logUsage, partyOf } from "@/lib/services/context";
import { consentState } from "@/lib/services/room";
import { createTranslationClientSecret } from "@/lib/openai/translation-session";

export const dynamic = "force-dynamic";

/**
 * Returns a short-lived OpenAI client secret for ONE translation direction.
 * Checks: authenticated, meeting participant, meeting IN_PROGRESS, both parties consented,
 * per-user daily cap. The OpenAI API key never reaches the browser.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const { meetingId, targetLang } = z.object({ meetingId: z.string().min(1), targetLang: z.enum(["ko", "en"]) }).parse(await req.json().catch(() => ({})));
    const ctx = await buildLiveContext();
    if (!ctx.actor) throw new AppError("UNAUTHENTICATED", "Sign in required");
    if (!integrationStatus().find((s) => s.key === "openaiTranslation")?.configured) throw new AppError("NOT_CONFIGURED", "OpenAI translation is not configured (OPENAI_API_KEY)");
    const m = await ctx.repos.meetings.get(meetingId);
    if (!m) throw new AppError("NOT_FOUND", "Meeting not found");
    if (!partyOf(ctx.actor, m)) throw new AppError("FORBIDDEN", "Only meeting participants can start interpretation");
    if (m.status !== "IN_PROGRESS") throw new AppError("INVALID_TRANSITION", "Meeting is not in progress");
    if (!(await consentState(ctx, m.id)).transcription) throw new AppError("FORBIDDEN", "Both participants must consent to speech processing");
    await enforceDailyCap(ctx, "TRANSLATION_SESSION", env.translationDailyCap);
    const safetyId = createHash("sha256").update(ctx.actor.userId).digest("hex").slice(0, 32);
    const secret = await createTranslationClientSecret(targetLang, safetyId);
    await logUsage(ctx, "TRANSLATION_SESSION", "OPENAI", m.id);
    return secret;
  });
}
