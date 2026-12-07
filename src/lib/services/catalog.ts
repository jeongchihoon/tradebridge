/** Companies, buyers, products, favorites. */
import type { Buyer, Company, Product } from "@/types/domain";
import { onWebsiteChanged } from "./verify";
import type { BuyerUpdateInput, CompanyUpdateInput, ProductInput } from "@/lib/validation/schemas";
import { AppError } from "@/lib/errors";
import { redactBuyer, redactCompany, redactProduct, viewerFor } from "./visibility";
import { newId } from "@/lib/utils";
import { ADMIN_RECIPIENT, audit, isAdmin, notify, ownsBuyer, ownsCompany, requireActor, requireRole, stamp, type ServiceContext } from "./context";

// ── Companies ────────────────────────────────────────────────
export async function listCompanies(ctx: ServiceContext) {
  const a = requireActor(ctx);
  const all = await ctx.repos.companies.list();
  if (isAdmin(a)) return all;
  const w = await viewerFor(ctx, a);
  return all.filter((c) => c.approvalStatus === "APPROVED" || ownsCompany(a, c.id)).map((c) => redactCompany(c, w));
}

export async function getCompany(ctx: ServiceContext, { id }: { id: string }) {
  const a = requireActor(ctx);
  const c = await ctx.repos.companies.get(id);
  if (!c || (!isAdmin(a) && !ownsCompany(a, id) && c.approvalStatus !== "APPROVED")) throw new AppError("NOT_FOUND", "Company not found");
  return redactCompany(c, await viewerFor(ctx, a));
}

export async function updateCompany(ctx: ServiceContext, input: CompanyUpdateInput & { id: string }) {
  const a = requireActor(ctx);
  if (!ownsCompany(a, input.id) && !isAdmin(a)) throw new AppError("FORBIDDEN", "Only the company owner can edit");
  const { id, ...patch } = input;
  const before = await ctx.repos.companies.get(id);
  // approvalStatus/isDemo are never writable here (not part of the schema).
  const saved = await ctx.repos.companies.update(id, patch as Partial<Company>);
  if (before && "website" in patch) await onWebsiteChanged(ctx, "company", id, before.website, saved.website);
  return saved;
}

/** LIVE onboarding: create company for a freshly signed-up exporter. */
export async function createCompany(ctx: ServiceContext, input: CompanyUpdateInput) {
  const a = requireRole(ctx, "EXPORTER");
  if (a.companyId) throw new AppError("CONFLICT", "Company already exists for this account");
  const c: Company = { id: newId(), industry: "COSMETICS", ...input, logoUrl: input.logoUrl ?? null, catalogFile: input.catalogFile ?? null, foundedYear: input.foundedYear ?? null, monthlyCapacityUnits: input.monthlyCapacityUnits ?? null, approvalStatus: "APPROVED", isDemo: ctx.mode === "demo", ...stamp(ctx) };
  await ctx.repos.companies.insert(c);
  await ctx.repos.profiles.update(a.userId, { companyId: c.id });
  await notify(ctx, ADMIN_RECIPIENT, "ADMIN_APPROVAL", { ko: "신규 기업 가입(바로 공개됨)", en: "New company joined (listed right away)" }, { ko: c.name, en: c.nameEn }, "/app/admin/approvals");
  return c;
}

// ── Buyers ───────────────────────────────────────────────────
export async function listBuyers(ctx: ServiceContext) {
  const a = requireActor(ctx);
  const all = await ctx.repos.buyers.list();
  if (isAdmin(a)) return all;
  const w = await viewerFor(ctx, a);
  return all.filter((b) => b.approvalStatus === "APPROVED" || ownsBuyer(a, b.id)).map((b) => redactBuyer(b, w));
}

export async function getBuyer(ctx: ServiceContext, { id }: { id: string }) {
  const a = requireActor(ctx);
  const b = await ctx.repos.buyers.get(id);
  if (!b || (!isAdmin(a) && !ownsBuyer(a, id) && b.approvalStatus !== "APPROVED")) throw new AppError("NOT_FOUND", "Buyer not found");
  return redactBuyer(b, await viewerFor(ctx, a));
}

export async function updateBuyer(ctx: ServiceContext, input: BuyerUpdateInput & { id: string }) {
  const a = requireActor(ctx);
  if (!ownsBuyer(a, input.id) && !isAdmin(a)) throw new AppError("FORBIDDEN", "Only the buyer can edit this profile");
  const { id, ...patch } = input;
  const before = await ctx.repos.buyers.get(id);
  // verification/partner/approval/stats are admin- or system-managed only.
  const saved = await ctx.repos.buyers.update(id, patch as Partial<Buyer>);
  if (before && "website" in patch) await onWebsiteChanged(ctx, "buyer", id, before.website, saved.website);
  return saved;
}

/** The buyer's "taking meeting requests" switch. Off: brands cannot send new requests; meetings already set up go on. */
export async function setAcceptingMeetings(ctx: ServiceContext, input: { id: string; acceptingMeetings: boolean }) {
  const a = requireActor(ctx);
  if (!ownsBuyer(a, input.id) && !isAdmin(a)) throw new AppError("FORBIDDEN", "Only the buyer can change this");
  return ctx.repos.buyers.update(input.id, { acceptingMeetings: input.acceptingMeetings });
}

export async function createBuyer(ctx: ServiceContext, input: BuyerUpdateInput) {
  const a = requireRole(ctx, "BUYER");
  if (a.buyerId) throw new AppError("CONFLICT", "Buyer profile already exists");
  const b: Buyer = {
    id: newId(), industry: "COSMETICS", ...input, acceptingMeetings: input.acceptingMeetings ?? true,
    mustHave: { certifications: input.mustHave.certifications ?? [], maxMoq: input.mustHave.maxMoq ?? null, sampleRequired: input.mustHave.sampleRequired ?? false },
    partnerStatus: "APPLIED", verificationStatus: "UNVERIFIED", approvalStatus: "APPROVED",
    stats: { requestsReceived: 0, responded: 0, meetingsHeld: 0, noShows: 0 }, responseDeadlineHours: 72, isDemo: ctx.mode === "demo", ...stamp(ctx),
  } as Buyer;
  await ctx.repos.buyers.insert(b);
  await ctx.repos.profiles.update(a.userId, { buyerId: b.id });
  await notify(ctx, ADMIN_RECIPIENT, "ADMIN_APPROVAL", { ko: "신규 바이어 가입(바로 공개됨)", en: "New buyer joined (listed right away)" }, { ko: b.companyName, en: b.companyName }, "/app/admin/approvals");
  return b;
}

// ── Products ─────────────────────────────────────────────────
export async function listProducts(ctx: ServiceContext, f: { companyId?: string; q?: string; category?: string; includePrivate?: boolean } = {}) {
  const a = requireActor(ctx);
  const [products, companies] = await Promise.all([ctx.repos.products.list(f.companyId ? { companyId: f.companyId } : undefined), ctx.repos.companies.list()]);
  const approved = new Set(companies.filter((c) => c.approvalStatus === "APPROVED").map((c) => c.id));
  const q = f.q?.toLowerCase().trim();
  const w = await viewerFor(ctx, a);
  const byId = new Map(companies.map((c) => [c.id, c]));
  return products
    .filter((p) => isAdmin(a) || ownsCompany(a, p.companyId) || (p.isPublic && approved.has(p.companyId)))
    .filter((p) => !f.category || p.category === f.category)
    .filter((p) => !q || [p.name, p.nameEn, p.brand, ...p.keyIngredients, p.category].join(" ").toLowerCase().includes(q))
    .sort((x, y) => y.createdAt.localeCompare(x.createdAt))
    .map((p) => redactProduct(p, byId.get(p.companyId), w));
}

export async function getProduct(ctx: ServiceContext, { id }: { id: string }) {
  const a = requireActor(ctx);
  const p = await ctx.repos.products.get(id);
  if (!p || (!isAdmin(a) && !ownsCompany(a, p.companyId) && !p.isPublic)) throw new AppError("NOT_FOUND", "Product not found");
  return redactProduct(p, (await ctx.repos.companies.get(p.companyId)) ?? undefined, await viewerFor(ctx, a));
}

export async function createProduct(ctx: ServiceContext, input: ProductInput) {
  const a = requireRole(ctx, "EXPORTER");
  if (!a.companyId) throw new AppError("FORBIDDEN", "Create your company profile first");
  const p: Product = { id: newId(), companyId: a.companyId, industry: "COSMETICS", ...input, trialMinimum: input.trialSupply === "AVAILABLE" ? input.trialMinimum ?? null : null, isDemo: ctx.mode === "demo", ...stamp(ctx) };
  return ctx.repos.products.insert(p);
}

export async function updateProduct(ctx: ServiceContext, input: ProductInput & { id: string }) {
  const a = requireActor(ctx);
  const p = await ctx.repos.products.get(input.id);
  if (!p) throw new AppError("NOT_FOUND", "Product not found");
  if (!ownsCompany(a, p.companyId) && !isAdmin(a)) throw new AppError("FORBIDDEN", "Not your product");
  const { id, ...patch } = input;
  return ctx.repos.products.update(id, { ...patch, trialMinimum: input.trialSupply === "AVAILABLE" ? input.trialMinimum ?? null : null });
}

export async function deleteProduct(ctx: ServiceContext, { id }: { id: string }) {
  const a = requireActor(ctx);
  const p = await ctx.repos.products.get(id);
  if (!p) throw new AppError("NOT_FOUND", "Product not found");
  if (!ownsCompany(a, p.companyId) && !isAdmin(a)) throw new AppError("FORBIDDEN", "Not your product");
  for (const f of await ctx.repos.favorites.list({ productId: id })) await ctx.repos.favorites.remove(f.id);
  await ctx.repos.products.remove(id);
  if (isAdmin(a)) await audit(ctx, "product.delete", "product", id, p.nameEn);
  return { ok: true };
}

// ── Favorites ────────────────────────────────────────────────
export async function listFavorites(ctx: ServiceContext) {
  const a = requireRole(ctx, "BUYER");
  return ctx.repos.favorites.list({ buyerId: a.buyerId! });
}

export async function toggleFavorite(ctx: ServiceContext, { productId }: { productId: string }) {
  const a = requireRole(ctx, "BUYER");
  const existing = (await ctx.repos.favorites.list({ buyerId: a.buyerId!, productId }))[0];
  if (existing) { await ctx.repos.favorites.remove(existing.id); return { favorited: false }; }
  await ctx.repos.favorites.insert({ id: newId(), buyerId: a.buyerId!, productId, ...stamp(ctx) });
  return { favorited: true };
}
