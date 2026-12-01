import { z } from "zod";
import { AppError, toErrorBody } from "@/lib/errors";
import { interpretingCap, interpretingGate, logUsageLater, meetingVocabulary } from "@/lib/server/interpreting";
import { translateUtterance } from "@/lib/openai/specialist";

export const dynamic = "force-dynamic";
const DAILY_SEGMENTS = 3000;

/**
 * Translates ONE recognized utterance with the cosmetics B2B interpreter instruction + glossary + recent context.
 * Answers as NDJSON: first `{ sourceLang, translation }` as soon as the translation is complete, then the full
 * `{ sourceLang, correctedSource, translation }` (or `{ error }`).
 */
export async function POST(req: Request) {
  try {
    const input = z.object({
      meetingId: z.string().min(1),
      text: z.string().trim().min(1).max(2000),
      targetLang: z.enum(["ko", "en"]),
      history: z.array(z.object({ speaker: z.string().max(40), text: z.string().max(600) })).max(6).default([]),
    }).parse(await req.json().catch(() => ({})));
    const { ctx, m } = await interpretingGate(input.meetingId);
    const [, vocab] = await Promise.all([interpretingCap(ctx, "SPECIALIST_SEGMENT", DAILY_SEGMENTS), meetingVocabulary(ctx, m)]);
    logUsageLater(ctx, "SPECIALIST_SEGMENT", m.id);
    const enc = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      async start(c) {
        const line = (o: unknown) => c.enqueue(enc.encode(JSON.stringify(o) + "\n"));
        try {
          const out = await translateUtterance({ meetingId: m.id, text: input.text, targetLang: input.targetLang, glossary: vocab.glossaryText, names: vocab.names, history: input.history }, (first) => line(first));
          line(out);
        } catch {
          line({ error: { code: "UPSTREAM", message: "Translation failed" } });
        } finally {
          c.close();
        }
      },
    });
    return new Response(body, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
  } catch (e) {
    const { status, body } = toErrorBody(e instanceof z.ZodError ? new AppError("VALIDATION", "Invalid input") : e);
    return Response.json(body, { status });
  }
}
