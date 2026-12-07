import type { Actor } from "@/types/domain";

/**
 * Contact details stay inside TradeBridge (user decision 2026-12-07): a company's or buyer's registered
 * email and phone are kept for the team and the owner, but never sent to the other side. Partners talk
 * through meeting requests and the in-app chat.
 *
 * Applied to every operation result (DEMO and LIVE run the same function), so a new screen or API cannot
 * leak them by accident. The contact person's name and title stay visible.
 */
export function hideOtherPartiesContacts<T>(actor: Actor | null, value: T): T {
  if (actor?.role === "ADMIN") return value;
  return walk(actor, value, 0) as T;
}

function walk(actor: Actor | null, v: unknown, depth: number): unknown {
  if (depth > 8 || v === null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map((x) => walk(actor, x, depth + 1));
  const o = v as Record<string, unknown>;
  let out: Record<string, unknown> | null = null;
  for (const [k, x] of Object.entries(o)) {
    const next = k === "contact" && isContact(x) && !ownsRecord(actor, o) ? { name: x.name, ...(x.title ? { title: x.title } : {}), email: "" } : walk(actor, x, depth + 1);
    if (next !== x) (out ??= { ...o })[k] = next;
  }
  return out ?? o;
}

function isContact(x: unknown): x is { name: string; title?: string; email?: string; phone?: string } {
  return !!x && typeof x === "object" && !Array.isArray(x) && ("email" in x || "phone" in x);
}

/** Companies carry `brandName`; buyers carry `buyerType`/`companyName`. Anything else with a contact is hidden. */
function ownsRecord(actor: Actor | null, o: Record<string, unknown>) {
  if (!actor || typeof o.id !== "string") return false;
  if ("brandName" in o) return actor.companyId === o.id;
  if ("buyerType" in o || "companyName" in o) return actor.buyerId === o.id;
  return false;
}
