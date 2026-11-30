import { getAppMode, integrationStatus, env } from "@/config/env";
import { AppError } from "@/lib/errors";
import { buildLiveContext } from "@/lib/server/context";
import { handle } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** Reports which integrations are configured. NEVER returns key values. LIVE: admin only. */
export async function GET() {
  return handle(async () => {
    const mode = getAppMode();
    const status = integrationStatus();
    if (mode === "live") {
      const ctx = await buildLiveContext().catch((e) => { if (e instanceof AppError && e.code === "NOT_CONFIGURED") return null; throw e; });
      if (ctx && ctx.actor?.role !== "ADMIN") throw new AppError("FORBIDDEN", "Admins only");
    }
    const integrations = await Promise.all(status.map(async (s) => {
      let reachable: boolean | null = null;
      let note: string | undefined;
      if (mode === "live" && s.configured && s.key === "supabase") {
        try { const r = await fetch(`${env.supabaseUrl}/auth/v1/health`, { headers: { apikey: env.supabasePublishableKey }, signal: AbortSignal.timeout(4000) }); reachable = r.ok; } catch { reachable = false; note = "network error"; }
      }
      if (mode === "demo") note = "demo: not used";
      return { ...s, reachable, note };
    }));
    return { mode, checkedAt: new Date().toISOString(), integrations };
  });
}
