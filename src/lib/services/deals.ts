import type { Deal, DealStage, Meeting, Role, Task } from "@/types/domain";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/utils";
import { DEAL_STAGES, DEAL_STAGE_LABELS } from "@/config/catalog";
import { assertPartyOrAdmin, isAdmin, notify, ownsBuyer, ownsCompany, partyOf, requireActor, stamp, type ServiceContext } from "./context";

const stageIdx = (s: DealStage) => DEAL_STAGES.indexOf(s);
const other = (r: Role): Role => (r === "EXPORTER" ? "BUYER" : "EXPORTER");

async function actorName(ctx: ServiceContext) {
  return ctx.actor?.name ?? "system";
}

export async function listDeals(ctx: ServiceContext) {
  const a = requireActor(ctx);
  return (await ctx.repos.deals.list())
    .filter((d) => isAdmin(a) || ownsCompany(a, d.companyId) || ownsBuyer(a, d.buyerId))
    .sort((x, y) => y.updatedAt.localeCompare(x.updatedAt));
}

export async function getDeal(ctx: ServiceContext, { id }: { id: string }) {
  const a = requireActor(ctx);
  const d = await ctx.repos.deals.get(id);
  if (!d) throw new AppError("NOT_FOUND", "Deal not found");
  assertPartyOrAdmin(a, d);
  const [activities, tasks, samples, quotes] = await Promise.all([
    ctx.repos.deal_activities.list({ dealId: id }),
    ctx.repos.tasks.list({ dealId: id }),
    ctx.repos.sample_requests.list({ dealId: id }),
    ctx.repos.quotation_requests.list({ dealId: id }),
  ]);
  return { deal: d, activities: activities.sort((x, y) => y.createdAt.localeCompare(x.createdAt)), tasks, samples, quotes };
}

async function addActivity(ctx: ServiceContext, deal: Deal, type: import("@/types/domain").DealActivity["type"], body: string, fromStage?: DealStage, toStage?: DealStage) {
  await ctx.repos.deal_activities.insert({ id: newId(), dealId: deal.id, actorRole: ctx.actor?.role ?? "ADMIN", actorName: await actorName(ctx), type, body, fromStage: fromStage ?? null, toStage: toStage ?? null, ...stamp(ctx) });
}

export async function createDeal(ctx: ServiceContext, input: { companyId: string; buyerId: string; productIds: string[]; title: string; meetingId?: string }) {
  const a = requireActor(ctx);
  if (!isAdmin(a) && !partyOf(a, input)) throw new AppError("FORBIDDEN", "Not a party to this deal");
  const d: Deal = { id: newId(), companyId: input.companyId, buyerId: input.buyerId, productIds: input.productIds, meetingIds: input.meetingId ? [input.meetingId] : [], title: input.title, stage: "MEETING_DONE", keyTerms: {}, files: [], orderConfirmedBy: [], isDemo: ctx.mode === "demo", ...stamp(ctx) };
  await ctx.repos.deals.insert(d);
  await addActivity(ctx, d, "NOTE", "Deal created");
  return d;
}

/** Finds the open deal for the pair, or opens one at MEETING_DONE. */
export async function ensureDealForMeeting(ctx: ServiceContext, m: Meeting) {
  const open = (await ctx.repos.deals.list({ companyId: m.companyId, buyerId: m.buyerId })).find((d) => d.stage !== "CLOSED");
  if (open) {
    if (!open.meetingIds.includes(m.id)) await ctx.repos.deals.update(open.id, { meetingIds: [...open.meetingIds, m.id], productIds: [...new Set([...open.productIds, ...m.productIds])] });
    return open;
  }
  const [company, buyer] = await Promise.all([ctx.repos.companies.get(m.companyId), ctx.repos.buyers.get(m.buyerId)]);
  const d: Deal = { id: newId(), companyId: m.companyId, buyerId: m.buyerId, productIds: m.productIds, meetingIds: [m.id], title: `${company?.brandName ?? ""} × ${buyer?.companyName ?? ""}`, stage: "MEETING_DONE", keyTerms: {}, files: [], orderConfirmedBy: [], isDemo: ctx.mode === "demo", ...stamp(ctx) };
  await ctx.repos.deals.insert(d);
  await addActivity(ctx, d, "STAGE_CHANGE", "Meeting completed", undefined, "MEETING_DONE");
  return d;
}

/** Find or create the deal for a buyer/company pair (used by sample & quote requests). */
export async function ensureDeal(ctx: ServiceContext, companyId: string, buyerId: string, productId: string) {
  const open = (await ctx.repos.deals.list({ companyId, buyerId })).find((d) => d.stage !== "CLOSED");
  if (open) {
    if (!open.productIds.includes(productId)) await ctx.repos.deals.update(open.id, { productIds: [...open.productIds, productId] });
    return open;
  }
  const [company, buyer] = await Promise.all([ctx.repos.companies.get(companyId), ctx.repos.buyers.get(buyerId)]);
  return createDeal(ctx, { companyId, buyerId, productIds: [productId], title: `${company?.brandName ?? ""} × ${buyer?.companyName ?? ""}` });
}

/** Moves a deal forward automatically (never backwards) when a request event happens. */
export async function advanceDeal(ctx: ServiceContext, dealId: string, to: DealStage, reason: string) {
  const d = await ctx.repos.deals.get(dealId);
  if (!d || stageIdx(to) <= stageIdx(d.stage) || d.stage === "ORDER_CONFIRMED" || d.stage === "CLOSED") return d;
  const u = await ctx.repos.deals.update(d.id, { stage: to });
  await addActivity(ctx, d, "STAGE_CHANGE", reason, d.stage, to);
  return u;
}

export async function changeDealStage(ctx: ServiceContext, input: { id: string; stage: DealStage; closedReason?: "WON" | "LOST"; note?: string }) {
  const a = requireActor(ctx);
  const d = await ctx.repos.deals.get(input.id);
  if (!d) throw new AppError("NOT_FOUND", "Deal not found");
  const role = partyOf(a, d);
  if (!role && !isAdmin(a)) throw new AppError("FORBIDDEN", "Not a party to this deal");
  if (input.stage === d.stage) return d;
  if (input.stage === "ORDER_CONFIRMED") {
    // Requires explicit confirmation by BOTH parties. Never set by AI.
    if (!role) throw new AppError("FORBIDDEN", "Only the trading parties can confirm an order");
    const confirmed = [...new Set([...(d.orderConfirmedBy ?? []), role])];
    const both = confirmed.includes("EXPORTER") && confirmed.includes("BUYER");
    const u = await ctx.repos.deals.update(d.id, { orderConfirmedBy: confirmed, ...(both ? { stage: "ORDER_CONFIRMED" as const } : {}) });
    await addActivity(ctx, d, both ? "STAGE_CHANGE" : "NOTE", both ? "Order confirmed by both parties" : `Order confirmation by ${role} (waiting for ${other(role)})`, both ? d.stage : undefined, both ? "ORDER_CONFIRMED" : undefined);
    await notify(ctx, { role: other(role), id: other(role) === "EXPORTER" ? d.companyId : d.buyerId }, "DEAL_STAGE_CHANGED",
      { ko: both ? "주문 확정" : "주문 확정 요청", en: both ? "Order confirmed" : "Order confirmation requested" },
      { ko: both ? `${d.title} 주문이 양측 확인으로 확정되었습니다.` : `${d.title}: 상대방이 주문 확정을 요청했습니다. 확인해 주세요.`, en: both ? `${d.title} order confirmed by both parties.` : `${d.title}: the other party confirmed the order. Please confirm.` }, `/app/deals/${d.id}`);
    return u;
  }
  if (input.stage === "CLOSED" && !input.closedReason) throw new AppError("VALIDATION", "Closing a deal requires a reason (WON/LOST)");
  const leavingConfirmed = d.stage === "ORDER_CONFIRMED";
  const u = await ctx.repos.deals.update(d.id, { stage: input.stage, closedReason: input.stage === "CLOSED" ? input.closedReason : null, ...(leavingConfirmed && input.stage !== "CLOSED" ? { orderConfirmedBy: [] } : {}) });
  await addActivity(ctx, d, "STAGE_CHANGE", input.note || `${DEAL_STAGE_LABELS[d.stage].en} → ${DEAL_STAGE_LABELS[input.stage].en}`, d.stage, input.stage);
  const targets: Role[] = role ? [other(role)] : ["EXPORTER", "BUYER"];
  for (const r of targets) {
    await notify(ctx, { role: r, id: r === "EXPORTER" ? d.companyId : d.buyerId }, "DEAL_STAGE_CHANGED", { ko: "거래 상태 변경", en: "Deal stage changed" },
      { ko: `${d.title}: ${DEAL_STAGE_LABELS[input.stage].ko}`, en: `${d.title}: ${DEAL_STAGE_LABELS[input.stage].en}` }, `/app/deals/${d.id}`);
  }
  return u;
}

export async function updateDealTerms(ctx: ServiceContext, input: { id: string; keyTerms: Record<string, string> }) {
  const a = requireActor(ctx);
  const d = await ctx.repos.deals.get(input.id);
  if (!d) throw new AppError("NOT_FOUND", "Deal not found");
  assertPartyOrAdmin(a, d);
  const u = await ctx.repos.deals.update(d.id, { keyTerms: input.keyTerms });
  await addActivity(ctx, d, "TERMS", `Key terms updated: ${Object.entries(input.keyTerms).map(([k, v]) => `${k}=${v}`).join(", ")}`);
  return u;
}

export async function addDealNote(ctx: ServiceContext, input: { id: string; body: string; file?: import("@/types/domain").FileRef }) {
  const a = requireActor(ctx);
  const d = await ctx.repos.deals.get(input.id);
  if (!d) throw new AppError("NOT_FOUND", "Deal not found");
  assertPartyOrAdmin(a, d);
  if (input.file) await ctx.repos.deals.update(d.id, { files: [...d.files, input.file] });
  await addActivity(ctx, d, input.file ? "FILE" : "NOTE", input.body);
  return { ok: true };
}

// ── Tasks ───────────────────────────────────────────────────
export async function listTasks(ctx: ServiceContext) {
  const a = requireActor(ctx);
  return (await ctx.repos.tasks.list()).filter((t) => isAdmin(a) || ownsCompany(a, t.companyId) || ownsBuyer(a, t.buyerId));
}

export async function createTask(ctx: ServiceContext, input: { dealId?: string | null; meetingId?: string | null; title: string; ownerRole: Role; dueDate?: string | null }) {
  const a = requireActor(ctx);
  const parent = input.dealId ? await ctx.repos.deals.get(input.dealId) : input.meetingId ? await ctx.repos.meetings.get(input.meetingId) : null;
  if (!parent) throw new AppError("VALIDATION", "Task must belong to a deal or meeting");
  assertPartyOrAdmin(a, parent);
  const t: Task = { id: newId(), dealId: input.dealId ?? null, meetingId: input.meetingId ?? null, companyId: parent.companyId, buyerId: parent.buyerId, title: input.title, ownerRole: input.ownerRole, dueDate: input.dueDate ?? null, done: false, ...stamp(ctx) };
  return ctx.repos.tasks.insert(t);
}

export async function updateTask(ctx: ServiceContext, input: { id: string; done?: boolean; title?: string; dueDate?: string | null }) {
  const a = requireActor(ctx);
  const t = await ctx.repos.tasks.get(input.id);
  if (!t) throw new AppError("NOT_FOUND", "Task not found");
  assertPartyOrAdmin(a, t);
  const { id, ...patch } = input;
  return ctx.repos.tasks.update(id, patch);
}

export async function deleteTask(ctx: ServiceContext, { id }: { id: string }) {
  const a = requireActor(ctx);
  const t = await ctx.repos.tasks.get(id);
  if (!t) throw new AppError("NOT_FOUND", "Task not found");
  assertPartyOrAdmin(a, t);
  await ctx.repos.tasks.remove(id);
  return { ok: true };
}
