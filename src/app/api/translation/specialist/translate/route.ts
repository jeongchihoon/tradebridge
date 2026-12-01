import { z } from "zod";
import { handle } from "@/lib/server/http";
import { interpretingCap, interpretingGate, logUsageLater, meetingVocabulary } from "@/lib/server/interpreting";
import { translateUtterance } from "@/lib/openai/specialist";

export const dynamic = "force-dynamic";
const DAILY_SEGMENTS = 3000;

/** Translates ONE recognized utterance with the cosmetics B2B interpreter instruction + glossary + recent context. */
export async function POST(req: Request) {
  return handle(async () => {
    const input = z.object({
      meetingId: z.string().min(1),
      text: z.string().trim().min(1).max(2000),
      targetLang: z.enum(["ko", "en"]),
      history: z.array(z.object({ speaker: z.string().max(40), text: z.string().max(600) })).max(6).default([]),
    }).parse(await req.json().catch(() => ({})));
    const { ctx, m } = await interpretingGate(input.meetingId);
    const [, vocab] = await Promise.all([interpretingCap(ctx, "SPECIALIST_SEGMENT", DAILY_SEGMENTS), meetingVocabulary(ctx, m)]);
    const out = await translateUtterance({ meetingId: m.id, text: input.text, targetLang: input.targetLang, glossary: vocab.glossaryText, names: vocab.names, history: input.history });
    logUsageLater(ctx, "SPECIALIST_SEGMENT", m.id);
    return out;
  });
}
