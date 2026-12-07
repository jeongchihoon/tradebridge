import type { Actor, NotificationType, Role } from "@/types/domain";
import type { Repositories } from "@/lib/repositories/types";
import type { AgentPlanner, AssistantProvider, BusinessRegistryProvider, CodeMailer, LocalTestAuthProvider, NotificationProvider, ProfileExtractor, RequestTranslationProvider, SummaryProvider } from "@/lib/providers/types";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/utils";

export interface ServiceContext {
  repos: Repositories;
  actor: Actor | null;
  mode: "demo" | "live";
  /** Configured by the provider: demo checkout or external payment confirmation. */
  /** null = the request goes straight to the other side (no payment step). "PENDING" holds it until an admin records an external payment. */
  meetingBundleOnRequest: "SIMULATED" | "PENDING" | null;
  notifier: NotificationProvider;
  summarizer: SummaryProvider | null;
  /** In-app help assistant. DEMO: guide retrieval; LIVE: OpenAI grounded on the guides (null if not configured). */
  assistant?: AssistantProvider | null;
  /** Profile auto-fill from a catalog/deck/web page. DEMO: labelled sample; LIVE: OpenAI (null if not configured). */
  extractor?: ProfileExtractor | null;
  requestTranslator?: RequestTranslationProvider | null;
  /** Post-meeting agent. DEMO: rules; LIVE: OpenAI tool calls (rules if not configured). */
  planner?: AgentPlanner | null;
  localTestAuth?: LocalTestAuthProvider | null;
  /** Business registry lookups (DEMO: simulated; LIVE: NTS / VIES / GLEIF). Missing = everything goes to ops review. */
  registry?: BusinessRegistryProvider | null;
  /** Work-email one-time code delivery. Missing = work-email confirmation unavailable (document review instead). */
  codeMailer?: CodeMailer | null;
  now: () => Date;
  limits: { translationDaily: number; summaryDaily: number; assistantDaily?: number };
}

export const iso = (ctx: ServiceContext) => ctx.now().toISOString();
export const stamp = (ctx: ServiceContext) => { const t = iso(ctx); return { createdAt: t, updatedAt: t }; };

export function requireActor(ctx: ServiceContext): Actor {
  if (!ctx.actor) throw new AppError("UNAUTHENTICATED", "Sign in required");
  return ctx.actor;
}
export function requireRole(ctx: ServiceContext, ...roles: Role[]): Actor {
  const a = requireActor(ctx);
  if (!roles.includes(a.role)) throw new AppError("FORBIDDEN", `Requires role ${roles.join("/")}`);
  return a;
}
export const isAdmin = (a: Actor | null) => a?.role === "ADMIN";
export const ownsCompany = (a: Actor | null, companyId: string) => a?.role === "EXPORTER" && a.companyId === companyId;
export const ownsBuyer = (a: Actor | null, buyerId: string) => a?.role === "BUYER" && a.buyerId === buyerId;

export function partyOf(a: Actor, rec: { companyId: string; buyerId: string }): "EXPORTER" | "BUYER" | null {
  if (ownsCompany(a, rec.companyId)) return "EXPORTER";
  if (ownsBuyer(a, rec.buyerId)) return "BUYER";
  return null;
}
export function assertPartyOrAdmin(a: Actor, rec: { companyId: string; buyerId: string }) {
  if (!isAdmin(a) && !partyOf(a, rec)) throw new AppError("FORBIDDEN", "Not a participant");
}

export async function audit(ctx: ServiceContext, action: string, targetType: string, targetId: string, detail?: string) {
  const a = requireActor(ctx);
  await ctx.repos.audit_logs.insert({ id: newId(), actorRole: a.role, actorId: a.userId, action, targetType, targetId, detail, ...stamp(ctx) });
}

export async function logUsage(ctx: ServiceContext, kind: import("@/types/domain").UsageLog["kind"], provider: import("@/types/domain").UsageLog["provider"], meetingId?: string | null, units = 1) {
  await ctx.repos.usage_logs.insert({ id: newId(), kind, provider, actorId: ctx.actor?.userId ?? "system", meetingId: meetingId ?? null, units, ...stamp(ctx) });
}

export async function enforceDailyCap(ctx: ServiceContext, kind: "TRANSLATION_SESSION" | "SUMMARY" | "ASSISTANT" | "EXTRACT" | "SPECIALIST_SEGMENT" | "TTS", cap: number) {
  const a = requireActor(ctx);
  const since = new Date(ctx.now().getTime() - 24 * 3600_000).toISOString();
  const used = (await ctx.repos.usage_logs.list({ kind, actorId: a.userId })).filter((u) => u.createdAt >= since).length;
  if (used >= cap) throw new AppError("RATE_LIMITED", `Daily limit reached for ${kind} (${cap}/24h)`);
}

type Recipient = { role: Role; id: string };

export async function notify(
  ctx: ServiceContext,
  to: Recipient,
  type: NotificationType,
  title: { ko: string; en: string },
  body: { ko: string; en: string },
  link?: string,
) {
  let email: string | undefined;
  let locale: "ko" | "en" = to.role === "BUYER" ? "en" : "ko";
  if (to.role === "EXPORTER") email = (await ctx.repos.companies.get(to.id))?.contact.email;
  if (to.role === "BUYER") { const b = await ctx.repos.buyers.get(to.id); email = b?.contact.email; locale = b?.language ?? "en"; }
  const n = { id: newId(), recipientRole: to.role, recipientId: to.id, type, title, body, link, read: false, email: { status: "NOT_SENT" as const }, ...stamp(ctx) };
  let delivery: typeof n.email | Awaited<ReturnType<typeof ctx.notifier.sendEmail>> = n.email;
  try {
    delivery = await ctx.notifier.sendEmail(n, email, locale);
  } catch {
    delivery = { status: "FAILED", to: email, error: "send failed" };
  }
  await ctx.repos.notifications.insert({ ...n, email: delivery });
  if (ctx.notifier.name !== "DEMO" && delivery.status !== "NOT_SENT") await logUsage(ctx, "EMAIL", "RESEND");
}

export const ADMIN_RECIPIENT: Recipient = { role: "ADMIN", id: "admin" };
