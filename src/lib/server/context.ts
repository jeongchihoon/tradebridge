import "server-only";
import { env, getAppMode, integrationStatus } from "@/config/env";
import { AppError } from "@/lib/errors";
import type { Actor, Profile } from "@/types/domain";
import type { ServiceContext } from "@/lib/services/context";
import { createSupabaseRepositories, rowToDomain } from "@/lib/repositories/supabase";
import { hideDemoRows } from "@/lib/repositories/hide-demo";
import { createSupabaseServiceClient, createSupabaseUserClient } from "@/lib/supabase/server";
import { createResendProvider, noEmailProvider } from "@/lib/providers/resend";
import { createOpenAISummaryProvider } from "@/lib/openai/summary-provider";
import { createOpenAIAssistantProvider } from "@/lib/openai/assistant-provider";
import { createOpenAIProfileExtractor } from "@/lib/openai/profile-extractor";
import { createRequestTranslator } from "@/lib/openai/request-translator";
import { createOpenAIAgentPlanner } from "@/lib/openai/agent-planner";
import { ruleAgentPlanner } from "@/lib/providers/demo";
import { localTestAuth } from "@/lib/supabase/local-test-auth";
import { createLiveBusinessRegistry, createResendCodeMailer } from "@/lib/server/business-registry";

const configured = (k: string) => integrationStatus().find((s) => s.key === k)?.configured ?? false;

/**
 * Builds the LIVE service context for a request:
 *   - authenticates via Supabase session cookie (JWT verified by Supabase Auth: getUser())
 *   - loads role from `profiles` (role is never taken from the client)
 * DEMO requests never reach this (the demo client runs in the browser).
 */
export async function buildLiveContext(): Promise<ServiceContext> {
  if (getAppMode() !== "live") throw new AppError("DEMO_MODE_CLIENT_STORE", "DEMO mode keeps data in the browser; server data APIs are LIVE-only.");
  if (!configured("supabase")) throw new AppError("NOT_CONFIGURED", "Supabase is not configured (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY / SUPABASE_SECRET_KEY)");
  const userClient = await createSupabaseUserClient();
  const { data: { user } } = await userClient.auth.getUser();
  let actor: Actor | null = null;
  const service = createSupabaseServiceClient();
  if (user) {
    const { data } = await service.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (data) {
      const p = rowToDomain<Profile>(data);
      actor = { userId: p.id, role: p.role, name: p.fullName, email: p.email, locale: p.locale, timezone: p.timezone, companyId: p.companyId ?? null, buyerId: p.buyerId ?? null };
    }
  }
  return {
    // Fictional demo rows in the production database are hidden from real users (admins and the test pair still see them).
    repos: hideDemoRows(createSupabaseRepositories(service), actor),
    actor,
    mode: "live",
    // Trial period (user decision 2026-12-07): no payment step, requests reach the other side at once.
    // Set back to "PENDING" to require an admin-recorded external payment again.
    meetingBundleOnRequest: null,
    notifier: configured("resend") ? createResendProvider() : noEmailProvider,
    summarizer: configured("openaiSummary") ? createOpenAISummaryProvider() : null,
    assistant: configured("openaiSummary") ? createOpenAIAssistantProvider() : null,
    extractor: configured("openaiSummary") ? createOpenAIProfileExtractor() : null,
    requestTranslator: env.openaiApiKey && env.assistantModel ? createRequestTranslator() : null,
    planner: env.openaiApiKey && env.agentModel ? createOpenAIAgentPlanner() : ruleAgentPlanner,
    localTestAuth: env.localTestLoginEnabled ? localTestAuth : null,
    registry: createLiveBusinessRegistry(),
    codeMailer: configured("resend") ? createResendCodeMailer() : null,
    now: () => new Date(),
    limits: { translationDaily: env.translationDailyCap, summaryDaily: env.summaryDailyCap, assistantDaily: env.assistantDailyCap },
  };
}
