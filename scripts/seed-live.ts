/**
 * Loads the FICTIONAL demo catalog (companies, buyers, products, glossary) into the LIVE
 * Supabase project via PostgREST with SUPABASE_SECRET_KEY. Same rows as supabase/seed.sql.
 * Idempotent (upsert on id).   npm run db:seed:live
 */
import { createSeed } from "../src/lib/demo/seed";
import { domainToRow } from "../src/lib/repositories/supabase";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.SUPABASE_SECRET_KEY ?? "";
if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY required");

const seed = createSeed(new Date());
const tables: [string, object[]][] = [
  ["companies", seed.companies],
  ["buyers", seed.buyers],
  ["products", seed.products],
  ["glossary_terms", seed.glossary_terms],
  ["buyer_demands", seed.buyer_demands],
];

async function main() {
for (const [table, rows] of tables) {
  const body = rows.map((r) => domainToRow(r as Record<string, unknown>));
  const res = await fetch(`${url}/rest/v1/${table}?on_conflict=id`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(body),
  });
  console.log(table, rows.length, res.status, res.ok ? "" : await res.text());
}
}
void main();
