import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { after } from "next/server";
import { integrationStatus } from "@/config/env";
import { AppError } from "@/lib/errors";
import { buildLiveContext } from "@/lib/server/context";
import { logUsage, partyOf, requireActor } from "@/lib/services/context";
import type { UsageLog } from "@/types/domain";
import { consentState, getMeetingGlossary } from "@/lib/services/room";
import { buildGlossaryText } from "@/features/translation/specialist-vocab";

type Gate = Awaited<ReturnType<typeof checkGate>>;
const GATE_TTL_MS = 60_000;
const gateCache = new Map<string, { at: number; v: Gate }>();

/**
 * Same gate as the realtime translation session: signed in, participant, IN_PROGRESS, both consented.
 * Every spoken sentence calls translate + speech, so a passed check is reused for 60 s for the same sign-in
 * cookies and meeting (a revoked consent or ended meeting takes effect within a minute). Failures are never cached.
 */
export async function interpretingGate(meetingId: string): Promise<Gate> {
  const jar = (await cookies()).getAll().map((c) => `${c.name}=${c.value}`).sort().join(";");
  const key = createHash("sha256").update(`${jar}|${meetingId}`).digest("hex");
  const hit = gateCache.get(key);
  if (hit && Date.now() - hit.at < GATE_TTL_MS) return hit.v;
  const v = await checkGate(meetingId);
  gateCache.set(key, { at: Date.now(), v });
  if (gateCache.size > 500) gateCache.delete(gateCache.keys().next().value!);
  return v;
}

const capCache = new Map<string, { at: number; used: number }>();
/**
 * Daily per-user cap without a database round trip per sentence: the count is read once (then every 10 min)
 * and counted up locally. Usage rows themselves are written after the response is sent.
 */
export async function interpretingCap(ctx: Gate["ctx"], kind: UsageLog["kind"], cap: number) {
  const a = requireActor(ctx);
  const key = `${a.userId}:${kind}`;
  let c = capCache.get(key);
  if (!c || Date.now() - c.at > 10 * 60_000) {
    const since = new Date(ctx.now().getTime() - 24 * 3600_000).toISOString();
    const used = (await ctx.repos.usage_logs.list({ kind, actorId: a.userId })).filter((u) => u.createdAt >= since).length;
    c = { at: Date.now(), used };
    capCache.set(key, c);
  }
  if (c.used >= cap) throw new AppError("RATE_LIMITED", `Daily limit reached for ${kind} (${cap}/24h)`);
  c.used++;
}

/** Usage row written in the background (never delays the sentence). */
export function logUsageLater(ctx: Gate["ctx"], kind: UsageLog["kind"], meetingId: string) {
  after(() => logUsage(ctx, kind, "OPENAI", meetingId).catch(() => undefined));
}

async function checkGate(meetingId: string) {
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

type Vocab = { names: string[]; glossaryText: string };
const VOCAB_TTL_MS = 5 * 60_000;
const vocabCache = new Map<string, { at: number; v: Vocab }>();

/** Meeting-specific names + glossary for the translator (cached per meeting for 5 min). */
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
  return { names: [...new Set(names)], glossaryText: buildGlossaryText(glossary) };
}
