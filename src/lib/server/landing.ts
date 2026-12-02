import "server-only";
import type { NextRequest } from "next/server";
import { env, getAppMode, integrationStatus } from "@/config/env";
import { AppError } from "@/lib/errors";
import { createMemoryLandingRepo, type LandingRepo } from "@/lib/repositories/landing";
import { createSupabaseLandingRepo } from "@/lib/repositories/landing-supabase";
import { createSupabaseServiceClient } from "@/lib/supabase/server";
import type { LandingEnv } from "@/lib/services/landing";

const g = globalThis as unknown as { __lpMemoryRepo?: LandingRepo; __lpRate?: Map<string, number[]> };

/** LIVE: Supabase (service role). DEMO: process memory, so the page works locally and in E2E without a database. */
export function getLandingRepo(): LandingRepo {
  if (getAppMode() === "live") {
    if (!integrationStatus().find((s) => s.key === "supabase")?.configured) throw new AppError("NOT_CONFIGURED", "Storage is not configured");
    return createSupabaseLandingRepo(createSupabaseServiceClient());
  }
  g.__lpMemoryRepo ??= createMemoryLandingRepo();
  return g.__lpMemoryRepo;
}

const LOCAL_HOSTS = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$|\.localhost(:\d+)?$|\.test(:\d+)?$/;

export function landingEnv(req: NextRequest): LandingEnv {
  const host = req.headers.get("host") ?? "";
  const vercelEnv = process.env.VERCEL_ENV;
  return { testEnvironment: getAppMode() !== "live" || LOCAL_HOSTS.test(host) || (!!vercelEnv && vercelEnv !== "production") };
}

/**
 * Best-effort per-instance limit (serverless instances do not share memory). Keyed by client IP, which is
 * used only in memory here and never stored or logged.
 */
export function rateLimit(req: NextRequest, bucket: string, limit: number, windowMs: number) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  g.__lpRate ??= new Map();
  const hits = (g.__lpRate.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) throw new AppError("RATE_LIMITED", "Too many requests. Please try again shortly.");
  hits.push(now);
  g.__lpRate.set(key, hits);
  if (g.__lpRate.size > 5000) for (const [k, v] of g.__lpRate) if (!v.some((t) => now - t < windowMs)) g.__lpRate.delete(k);
}

/** Rejects oversized bodies and cross-site form posts before parsing. */
export async function readLandingBody(req: NextRequest, maxBytes = 8_000): Promise<unknown> {
  const origin = req.headers.get("origin");
  if (origin) {
    let ok = false;
    try { ok = new URL(origin).host === req.headers.get("host") || new URL(origin).origin === new URL(env.appUrl).origin; } catch { ok = false; }
    if (!ok) throw new AppError("FORBIDDEN", "Cross-site request");
  }
  const text = await req.text();
  if (text.length > maxBytes) throw new AppError("VALIDATION", "Request too large");
  try { return JSON.parse(text); } catch { throw new AppError("VALIDATION", "Malformed JSON"); }
}
