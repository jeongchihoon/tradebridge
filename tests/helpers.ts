import { createMemoryRepositories, objectStore } from "@/lib/repositories/memory";
import { createSeed, DEMO_PERSONAS } from "@/lib/demo/seed";
import { demoBusinessRegistry, demoCodeMailer, demoNotificationProvider, ruleSummaryProvider } from "@/lib/providers/demo";
import type { ServiceContext } from "@/lib/services/context";
import type { Actor, Profile } from "@/types/domain";

export const NOW = new Date("2026-12-01T00:00:00.000Z");

export function makeWorld() {
  const store = objectStore(createSeed(NOW));
  const repos = createMemoryRepositories(store);
  let clock = NOW.getTime();
  const ctxFor = (profileId: string): ServiceContext => {
    const p = store.read().profiles.find((x: Profile) => x.id === profileId)!;
    const actor: Actor = { userId: p.id, role: p.role, name: p.fullName, email: p.email, locale: p.locale, timezone: p.timezone, companyId: p.companyId, buyerId: p.buyerId };
    return { repos, actor, mode: "demo", meetingBundleOnRequest: "SIMULATED", notifier: demoNotificationProvider, summarizer: ruleSummaryProvider, registry: demoBusinessRegistry, codeMailer: demoCodeMailer, now: () => new Date(clock), limits: { translationDaily: 5, summaryDaily: 5 } };
  };
  return {
    store, repos,
    exporter: () => ctxFor(DEMO_PERSONAS.exporter),
    buyer: () => ctxFor(DEMO_PERSONAS.buyer),
    admin: () => ctxFor(DEMO_PERSONAS.admin),
    as: ctxFor,
    advance: (hours: number) => { clock += hours * 3600_000; },
  };
}
