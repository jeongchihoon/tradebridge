import "server-only";
import { createHash } from "node:crypto";
import { integrationStatus } from "@/config/env";
import { AppError } from "@/lib/errors";
import { buildLiveContext } from "@/lib/server/context";
import { partyOf } from "@/lib/services/context";
import { consentState, getMeetingGlossary } from "@/lib/services/room";
import { buildAsrPrompt, buildGlossaryText } from "@/features/translation/specialist-vocab";

/** Same gate as the realtime translation session: signed in, participant, IN_PROGRESS, both consented. */
export async function interpretingGate(meetingId: string) {
  const ctx = await buildLiveContext();
  if (!ctx.actor) throw new AppError("UNAUTHENTICATED", "Sign in required");
  if (!integrationStatus().find((s) => s.key === "openaiTranslation")?.configured) throw new AppError("NOT_CONFIGURED", "OpenAI is not configured (OPENAI_API_KEY)");
  const m = await ctx.repos.meetings.get(meetingId);
  if (!m) throw new AppError("NOT_FOUND", "Meeting not found");
  const role = partyOf(ctx.actor, m);
  if (!role) throw new AppError("FORBIDDEN", "Only meeting participants can use interpretation");
  if (m.status !== "IN_PROGRESS") throw new AppError("INVALID_TRANSITION", "Meeting is not in progress");
  if (!(await consentState(ctx, m.id)).transcription) throw new AppError("FORBIDDEN", "Both participants must consent to speech processing");
  const safetyId = createHash("sha256").update(ctx.actor.userId).digest("hex").slice(0, 32);
  return { ctx, m, role, safetyId };
}

type Vocab = { names: string[]; asrPrompt: string; glossaryText: string };
const VOCAB_TTL_MS = 5 * 60_000;
const vocabCache = new Map<string, { at: number; v: Vocab }>();

/** Meeting-specific names + glossary for the recognizer prompt and the translator (cached per meeting for 5 min). */
export async function meetingVocabulary(ctx: Awaited<ReturnType<typeof interpretingGate>>["ctx"], m: Awaited<ReturnType<typeof interpretingGate>>["m"]): Promise<Vocab> {
  const hit = vocabCache.get(m.id);
  if (hit && Date.now() - hit.at < VOCAB_TTL_MS) return hit.v;
  const v = await loadVocabulary(ctx, m);
  vocabCache.set(m.id, { at: Date.now(), v });
  if (vocabCache.size > 200) vocabCache.delete(vocabCache.keys().next().value!);
  return v;
}

async function loadVocabulary(ctx: Awaited<ReturnType<typeof interpretingGate>>["ctx"], m: Awaited<ReturnType<typeof interpretingGate>>["m"]): Promise<Vocab> {
  const [glossary, company, buyer, products] = await Promise.all([
    getMeetingGlossary(ctx, { meetingId: m.id }),
    ctx.repos.companies.get(m.companyId), ctx.repos.buyers.get(m.buyerId), ctx.repos.products.list({ companyId: m.companyId }),
  ]);
  const focus = m.productIds.length ? products.filter((p) => m.productIds.includes(p.id)) : products.slice(0, 12);
  const names = [company?.brandName, company?.name, company?.nameEn, buyer?.companyName, ...focus.flatMap((p) => [p.name, p.nameEn])].filter((x): x is string => !!x);
  return { names: [...new Set(names)], asrPrompt: buildAsrPrompt(glossary, names), glossaryText: buildGlossaryText(glossary) };
}
