/**
 * Operator data export (admin only). Exporters and buyers can never reach this: every function checks the
 * ADMIN role on the server, whatever the UI shows. Each export is written to the audit log (who, which table,
 * how many rows). Secrets are not stored in these tables; audio/video is never stored at all.
 */
import type { ServiceContext } from "./context";
import { audit, requireRole } from "./context";
import { COLLECTIONS } from "@/lib/repositories/types";
import type { CollectionName } from "@/types/domain";

/** The repository returns at most this many rows per table (see supabase.ts). */
export const EXPORT_ROW_LIMIT = 2000;

export async function exportSummary(ctx: ServiceContext) {
  requireRole(ctx, "ADMIN");
  const counts = await Promise.all(COLLECTIONS.map(async (table) => ({ table, rows: (await ctx.repos[table].list()).length })));
  return counts;
}

export async function exportTable(ctx: ServiceContext, input: { table: CollectionName }) {
  requireRole(ctx, "ADMIN");
  const rows = (await ctx.repos[input.table].list()) as unknown as Record<string, unknown>[];
  await audit(ctx, "data.export", "table", input.table, `${rows.length} rows`);
  return { table: input.table, exportedAt: ctx.now().toISOString(), rows, truncated: rows.length >= EXPORT_ROW_LIMIT };
}
