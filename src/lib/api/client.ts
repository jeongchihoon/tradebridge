"use client";
import { ops, buildRequest, type OpInput, type OpName, type OpOutput } from "./operations";
import { AppError, type ApiErrorBody } from "@/lib/errors";
import type { Actor } from "@/types/domain";
import type { ServiceContext } from "@/lib/services/context";
import { createMemoryRepositories } from "@/lib/repositories/memory";
import { localSnapshotStore } from "@/lib/demo/store";
import { demoNotificationProvider, demoProfileExtractor, demoRequestTranslator, ruleAgentPlanner, ruleAssistantProvider, ruleSummaryProvider, demoBusinessRegistry, demoCodeMailer } from "@/lib/providers/demo";
import { hideOtherPartiesContacts } from "@/lib/services/contact-privacy";

export interface ApiClient {
  call<N extends OpName>(name: N, input?: OpInput<N>): Promise<OpOutput<N>>;
}

/** DEMO: business logic runs in the browser against localStorage. No network calls. */
export function createDemoClient(getActor: () => Actor | null): ApiClient {
  const repos = createMemoryRepositories(localSnapshotStore);
  return {
    async call(name, input) {
      const def = ops[name];
      const parsed = def.input.safeParse(input ?? {});
      if (!parsed.success) throw new AppError("VALIDATION", "Invalid input", parsed.error.flatten());
      const ctx: ServiceContext = {
        repos, actor: getActor(), mode: "demo", meetingBundleOnRequest: null, notifier: demoNotificationProvider, summarizer: ruleSummaryProvider, assistant: ruleAssistantProvider, extractor: demoProfileExtractor, requestTranslator: demoRequestTranslator, planner: ruleAgentPlanner, registry: demoBusinessRegistry, codeMailer: demoCodeMailer,
        now: () => new Date(), limits: { translationDaily: 1000, summaryDaily: 1000 },
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return hideOtherPartiesContacts(ctx.actor, await (def.handler as any)(ctx, parsed.data));
    },
  };
}

/** LIVE: calls Next.js route handlers; the session cookie authenticates the user. */
export function createLiveClient(): ApiClient {
  return {
    async call(name, input) {
      const req = buildRequest(name, (input ?? {}) as Record<string, unknown>);
      const res = await fetch(req.url, { method: req.method, body: req.body, headers: req.body ? { "Content-Type": "application/json" } : undefined, credentials: "same-origin" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const e = (json as ApiErrorBody | null)?.error;
        throw new AppError(e?.code ?? "UPSTREAM", e?.message ?? `Request failed (${res.status})`, e?.details);
      }
      return json;
    },
  };
}
