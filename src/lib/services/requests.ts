/** Sample and quotation requests. */
import type { QuotationRequest, SampleRequest } from "@/types/domain";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/utils";
import { isAdmin, notify, ownsBuyer, ownsCompany, requireActor, requireRole, stamp, type ServiceContext } from "./context";
import { advanceDeal, ensureDeal } from "./deals";

export async function listSamples(ctx: ServiceContext) {
  const a = requireActor(ctx);
  return (await ctx.repos.sample_requests.list()).filter((s) => isAdmin(a) || ownsCompany(a, s.companyId) || ownsBuyer(a, s.buyerId));
}

export async function createSample(ctx: ServiceContext, input: { productId: string; quantity: number; shippingAddress: string; note?: string }) {
  const a = requireRole(ctx, "BUYER");
  const p = await ctx.repos.products.get(input.productId);
  if (!p || !p.isPublic) throw new AppError("NOT_FOUND", "Product not found");
  if (!p.sampleAvailable) throw new AppError("CONFLICT", "Samples are not offered for this product");
  const deal = await ensureDeal(ctx, p.companyId, a.buyerId!, p.id);
  const s: SampleRequest = { id: newId(), dealId: deal.id, productId: p.id, companyId: p.companyId, buyerId: a.buyerId!, quantity: input.quantity, shippingAddress: input.shippingAddress, note: input.note, status: "REQUESTED", ...stamp(ctx) };
  await ctx.repos.sample_requests.insert(s);
  await advanceDeal(ctx, deal.id, "SAMPLE_REQUESTED", `Sample requested: ${p.nameEn} × ${input.quantity}`);
  await notify(ctx, { role: "EXPORTER", id: p.companyId }, "SAMPLE_REQUESTED", { ko: "신규 샘플 요청", en: "New sample request" }, { ko: `${p.name} 샘플 ${input.quantity}개 요청`, en: `${p.nameEn} sample × ${input.quantity}` }, `/app/deals/${deal.id}`);
  return s;
}

export async function updateSampleStatus(ctx: ServiceContext, input: { id: string; status: SampleRequest["status"]; trackingNo?: string }) {
  const a = requireActor(ctx);
  const s = await ctx.repos.sample_requests.get(input.id);
  if (!s) throw new AppError("NOT_FOUND", "Sample request not found");
  const buyerSide = ownsBuyer(a, s.buyerId);
  if (!ownsCompany(a, s.companyId) && !isAdmin(a) && !(buyerSide && input.status === "DELIVERED")) throw new AppError("FORBIDDEN", "Only the exporter can update shipping status");
  const u = await ctx.repos.sample_requests.update(s.id, { status: input.status, trackingNo: input.trackingNo ?? s.trackingNo });
  if (input.status === "SHIPPED" && s.dealId) await advanceDeal(ctx, s.dealId, "SAMPLE_SENT", `Sample shipped${input.trackingNo ? ` (tracking ${input.trackingNo})` : ""}`);
  const target = buyerSide ? { role: "EXPORTER" as const, id: s.companyId } : { role: "BUYER" as const, id: s.buyerId };
  await notify(ctx, target, "DEAL_STAGE_CHANGED", { ko: "샘플 상태 변경", en: "Sample status updated" }, { ko: `샘플: ${input.status}`, en: `Sample: ${input.status}` }, s.dealId ? `/app/deals/${s.dealId}` : undefined);
  return u;
}

export async function listQuotes(ctx: ServiceContext) {
  const a = requireActor(ctx);
  return (await ctx.repos.quotation_requests.list()).filter((q) => isAdmin(a) || ownsCompany(a, q.companyId) || ownsBuyer(a, q.buyerId));
}

export async function createQuote(ctx: ServiceContext, input: Omit<QuotationRequest, "id" | "dealId" | "companyId" | "buyerId" | "status" | "createdAt" | "updatedAt">) {
  const a = requireRole(ctx, "BUYER");
  const p = await ctx.repos.products.get(input.productId);
  if (!p || !p.isPublic) throw new AppError("NOT_FOUND", "Product not found");
  const deal = await ensureDeal(ctx, p.companyId, a.buyerId!, p.id);
  const q: QuotationRequest = { id: newId(), dealId: deal.id, companyId: p.companyId, buyerId: a.buyerId!, ...input, targetPrice: input.targetPrice ?? null, status: "REQUESTED", ...stamp(ctx) };
  await ctx.repos.quotation_requests.insert(q);
  await advanceDeal(ctx, deal.id, "QUOTE_REQUESTED", `Quote requested: ${p.nameEn} × ${input.quantity} ${input.incoterm}`);
  await notify(ctx, { role: "EXPORTER", id: p.companyId }, "QUOTE_REQUESTED", { ko: "신규 견적 요청", en: "New quotation request" }, { ko: `${p.name} ${input.quantity.toLocaleString()}개 (${input.incoterm} ${input.destination})`, en: `${p.nameEn} × ${input.quantity.toLocaleString()} (${input.incoterm} ${input.destination})` }, `/app/deals/${deal.id}`);
  return q;
}

export async function respondQuote(ctx: ServiceContext, input: { id: string; status: QuotationRequest["status"]; quotedUnitPrice?: number | null; quotedLeadTimeDays?: number | null; validUntil?: string | null }) {
  const a = requireActor(ctx);
  const q = await ctx.repos.quotation_requests.get(input.id);
  if (!q) throw new AppError("NOT_FOUND", "Quote not found");
  if (input.status === "QUOTED") {
    if (!ownsCompany(a, q.companyId)) throw new AppError("FORBIDDEN", "Only the exporter can send a quote");
    if (!input.quotedUnitPrice) throw new AppError("VALIDATION", "Unit price required");
  } else if (!ownsBuyer(a, q.buyerId)) throw new AppError("FORBIDDEN", "Only the buyer can accept/decline a quote");
  if (input.status !== "QUOTED" && q.status !== "QUOTED") throw new AppError("INVALID_TRANSITION", "Quote has not been sent yet");
  const u = await ctx.repos.quotation_requests.update(q.id, { status: input.status, quotedUnitPrice: input.quotedUnitPrice ?? q.quotedUnitPrice, quotedLeadTimeDays: input.quotedLeadTimeDays ?? q.quotedLeadTimeDays, validUntil: input.validUntil ?? q.validUntil });
  if (input.status === "QUOTED" && q.dealId) await advanceDeal(ctx, q.dealId, "QUOTE_SENT", `Quote sent: ${input.quotedUnitPrice} ${q.currency}/unit`);
  if (input.status === "ACCEPTED" && q.dealId) await advanceDeal(ctx, q.dealId, "NEGOTIATION", "Buyer accepted quotation — negotiating final terms");
  const target = input.status === "QUOTED" ? { role: "BUYER" as const, id: q.buyerId } : { role: "EXPORTER" as const, id: q.companyId };
  await notify(ctx, target, "DEAL_STAGE_CHANGED", { ko: "견적 상태 변경", en: "Quotation updated" }, { ko: `견적: ${input.status}`, en: `Quotation: ${input.status}` }, q.dealId ? `/app/deals/${q.dealId}` : undefined);
  return u;
}
