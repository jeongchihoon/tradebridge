import { z } from "zod";
import { AppError, toErrorBody } from "@/lib/errors";
import { interpretingCap, interpretingGate, logUsageLater } from "@/lib/server/interpreting";
import { synthesizeSpeech } from "@/lib/openai/specialist";

export const dynamic = "force-dynamic";
const DAILY_TTS = 3000;

/** Speech for one translated utterance, streamed as raw PCM (24 kHz, 16-bit, mono). Played only by the requesting listener. */
export async function POST(req: Request) {
  try {
    const input = z.object({ meetingId: z.string().min(1), text: z.string().trim().min(1).max(1500), lang: z.enum(["ko", "en"]) }).parse(await req.json().catch(() => ({})));
    const { ctx, m } = await interpretingGate(input.meetingId);
    await interpretingCap(ctx, "TTS", DAILY_TTS);
    const audio = await synthesizeSpeech(input.text, input.lang);
    logUsageLater(ctx, "TTS", m.id);
    return new Response(audio, { headers: { "Content-Type": "audio/pcm", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
  } catch (e) {
    const { status, body } = toErrorBody(e instanceof z.ZodError ? new AppError("VALIDATION", "Invalid input") : e);
    return Response.json(body, { status });
  }
}
