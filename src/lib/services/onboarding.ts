/**
 * Step-by-step setup after sign-up, and saved partners.
 * Progress only records where the user is; the company / buyer / product data itself is saved with the
 * existing catalog services at each step, so the same rules (approval, ownership) apply.
 */
import type { OnboardingProgress, SavedPartner } from "@/types/domain";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/utils";
import { iso, requireRole, stamp, type ServiceContext } from "./context";

export const ONBOARDING_STEPS = {
  EXPORTER: ["company", "products", "preferences", "matches", "meeting", "complete"],
  BUYER: ["company", "distribution", "sourcing", "discovery", "meeting", "welcome"],
} as const;

export async function getOnboarding(ctx: ServiceContext): Promise<OnboardingProgress | null> {
  const a = requireRole(ctx, "EXPORTER", "BUYER");
  return ctx.repos.onboarding_progress.get(a.userId);
}

export async function saveOnboarding(ctx: ServiceContext, input: { step: number; done?: string[]; completed?: boolean }): Promise<OnboardingProgress> {
  const a = requireRole(ctx, "EXPORTER", "BUYER");
  const role = a.role as "EXPORTER" | "BUYER";
  const keys: readonly string[] = ONBOARDING_STEPS[role];
  for (const d of input.done ?? []) if (!keys.includes(d.replace(/:skipped$/, ""))) throw new AppError("VALIDATION", `Unknown setup step: ${d}`);
  // The first step creates the profile. Later steps need it, so progress cannot jump past it.
  const hasProfile = role === "EXPORTER" ? Boolean(a.companyId) : Boolean(a.buyerId);
  if (!hasProfile && (input.step > 0 || input.completed)) throw new AppError("CONFLICT", "Save your company details first");
  const existing = await ctx.repos.onboarding_progress.get(a.userId);
  const doneSteps = [...new Set([...(existing?.doneSteps ?? []).filter((d) => !(input.done ?? []).some((n) => n.replace(/:skipped$/, "") === d.replace(/:skipped$/, ""))), ...(input.done ?? [])])];
  const completedAt = input.completed ? existing?.completedAt ?? iso(ctx) : existing?.completedAt ?? null;
  if (existing) return ctx.repos.onboarding_progress.update(a.userId, { step: input.step, doneSteps, completedAt });
  return ctx.repos.onboarding_progress.insert({ id: a.userId, role, step: input.step, doneSteps, completedAt, ...stamp(ctx) });
}

// ── Saved partners ───────────────────────────────────────────
export async function listSavedPartners(ctx: ServiceContext): Promise<SavedPartner[]> {
  const a = requireRole(ctx, "EXPORTER", "BUYER");
  return ctx.repos.saved_partners.list({ userId: a.userId });
}

export async function toggleSavedPartner(ctx: ServiceContext, input: { kind: "BUYER" | "COMPANY"; targetId: string }) {
  const a = requireRole(ctx, "EXPORTER", "BUYER");
  // Exporters save buyers; buyers save brands. Only approved (visible) profiles can be saved.
  if ((a.role === "EXPORTER") !== (input.kind === "BUYER")) throw new AppError("FORBIDDEN", "Not allowed");
  const target = input.kind === "BUYER" ? await ctx.repos.buyers.get(input.targetId) : await ctx.repos.companies.get(input.targetId);
  const existing = (await ctx.repos.saved_partners.list({ userId: a.userId, targetId: input.targetId }))[0];
  if (existing) { await ctx.repos.saved_partners.remove(existing.id); return { saved: false }; }
  if (!target || target.approvalStatus !== "APPROVED") throw new AppError("NOT_FOUND", "Not found");
  await ctx.repos.saved_partners.insert({ id: newId(), userId: a.userId, kind: input.kind, targetId: input.targetId, ...stamp(ctx) });
  return { saved: true };
}
