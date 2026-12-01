import { z } from "zod";
import { env } from "@/config/env";
import { handle } from "@/lib/server/http";
import { enforceDailyCap, logUsage } from "@/lib/services/context";
import { interpretingGate } from "@/lib/server/interpreting";
import { createSpecialistTranscriptionSecret } from "@/lib/openai/specialist";

export const dynamic = "force-dynamic";

/** Short-lived client secret for a realtime TRANSCRIPTION session (specialist mode). */
export async function POST(req: Request) {
  return handle(async () => {
    const { meetingId, language } = z.object({ meetingId: z.string().min(1), language: z.enum(["ko", "en"]).default("en") }).parse(await req.json().catch(() => ({})));
    const { ctx, m, safetyId } = await interpretingGate(meetingId);
    await enforceDailyCap(ctx, "TRANSLATION_SESSION", env.translationDailyCap);
    const secret = await createSpecialistTranscriptionSecret(safetyId, language);
    await logUsage(ctx, "TRANSLATION_SESSION", "OPENAI", m.id);
    return secret;
  });
}
