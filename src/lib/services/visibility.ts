/**
 * Field-level visibility for sensitive profile data (prices, track records, evidence).
 * Owners and admins always see everything. Others see a field when its setting is PUBLIC,
 * or MATCHED and they share a meeting (any status except declined/expired) with the owner.
 * Matching and other server-side logic read repositories directly and are not affected.
 */
import type { Actor, Buyer, Company, Product, Visibility, VisibilitySettings } from "@/types/domain";
import type { ServiceContext } from "./context";
import { isAdmin, ownsBuyer, ownsCompany } from "./context";

/** Defaults keep pre-existing behaviour for prices (public) and protect the newer sensitive fields. */
export const DEFAULT_VISIBILITY: VisibilitySettings = { pricing: "PUBLIC", trackRecord: "MATCHED", evidence: "PRIVATE" };
const vis = (v: VisibilitySettings | undefined, k: keyof VisibilitySettings): Visibility => v?.[k] ?? DEFAULT_VISIBILITY[k];

export interface Viewer { actor: Actor; companyIds: Set<string>; buyerIds: Set<string> }

/** Counterparts the actor has met or is arranging to meet. */
export async function viewerFor(ctx: ServiceContext, actor: Actor): Promise<Viewer> {
  const companyIds = new Set<string>();
  const buyerIds = new Set<string>();
  if (actor.companyId || actor.buyerId) {
    const ms = await ctx.repos.meetings.list(actor.companyId ? { companyId: actor.companyId } : { buyerId: actor.buyerId! });
    for (const m of ms) {
      if (m.status === "DECLINED" || m.status === "EXPIRED") continue;
      companyIds.add(m.companyId);
      buyerIds.add(m.buyerId);
    }
  }
  return { actor, companyIds, buyerIds };
}

export function canSee(v: Visibility, isCounterpart: boolean) {
  return v === "PUBLIC" || (v === "MATCHED" && isCounterpart);
}

export function redactCompany(c: Company, w: Viewer): Company {
  if (isAdmin(w.actor) || ownsCompany(w.actor, c.id)) return c;
  const counterpart = w.companyIds.has(c.id);
  const out: Company = { ...c, fieldOrigins: undefined };
  if (!canSee(vis(c.visibility, "trackRecord"), counterpart)) out.salesTrackRecord = undefined;
  return out;
}

export function redactProduct(p: Product, company: Company | undefined, w: Viewer): Product {
  if (isAdmin(w.actor) || ownsCompany(w.actor, p.companyId)) return p;
  if (canSee(vis(company?.visibility, "pricing"), w.companyIds.has(p.companyId))) return p;
  return { ...p, unitPrice: null, priceNegotiable: true };
}

export function redactBuyer(b: Buyer, w: Viewer): Buyer {
  if (isAdmin(w.actor) || ownsBuyer(w.actor, b.id)) return b;
  const counterpart = w.buyerIds.has(b.id);
  const out: Buyer = { ...b, fieldOrigins: undefined };
  if (!canSee(vis(b.visibility, "pricing"), counterpart)) out.priceRange = { min: null, max: null, currency: b.priceRange.currency };
  if (!canSee(vis(b.visibility, "trackRecord"), counterpart)) { out.importTrackRecord = undefined; out.companyDeck = undefined; }
  return out;
}

export function canSeeEvidence(settings: VisibilitySettings | undefined, isOwnerOrAdmin: boolean, isCounterpart: boolean) {
  return isOwnerOrAdmin || canSee(vis(settings, "evidence"), isCounterpart);
}
