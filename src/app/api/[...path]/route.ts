/**
 * Catch-all API for every operation in src/lib/api/operations.ts (LIVE mode).
 * Order: resolve op → authenticate → validate (Zod) → service (authorization) → JSON.
 * Specific routes (livekit/token, translation/*, integrations/health, uploads, cron) live in their own folders.
 */
import type { NextRequest } from "next/server";
import { matchOperation, ops } from "@/lib/api/operations";
import { AppError } from "@/lib/errors";
import { buildLiveContext } from "@/lib/server/context";
import { handle } from "@/lib/server/http";
import { hideOtherPartiesContacts } from "@/lib/services/contact-privacy";

export const dynamic = "force-dynamic";

async function dispatch(req: NextRequest, method: string) {
  return handle(async () => {
    const m = matchOperation(method, req.nextUrl.pathname);
    if (!m) throw new AppError("NOT_FOUND", `No API route for ${method} ${req.nextUrl.pathname}`);
    const def = ops[m.name];
    if (def.demoOnly) throw new AppError("FORBIDDEN", "Demo-only operation");
    const ctx = await buildLiveContext();
    if (!ctx.actor && m.name !== "auth.localTestLogin") throw new AppError("UNAUTHENTICATED", "Sign in required");
    let body: Record<string, unknown> = {};
    if (method === "GET" || method === "DELETE") {
      const raw = req.nextUrl.searchParams.get("input");
      if (raw) { try { body = JSON.parse(raw); } catch { throw new AppError("VALIDATION", "Malformed input query"); } }
    } else {
      body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    }
    const parsed = def.input.safeParse({ ...body, ...m.params });
    if (!parsed.success) throw new AppError("VALIDATION", "Invalid request", parsed.error.flatten());
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return hideOtherPartiesContacts(ctx.actor, await (def.handler as any)(ctx, parsed.data));
  });
}

export const GET = (req: NextRequest) => dispatch(req, "GET");
export const POST = (req: NextRequest) => dispatch(req, "POST");
export const PATCH = (req: NextRequest) => dispatch(req, "PATCH");
export const DELETE = (req: NextRequest) => dispatch(req, "DELETE");
