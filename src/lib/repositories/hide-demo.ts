import type { Actor } from "@/types/domain";
import { isTestPairActor } from "@/lib/testing-pair";
import type { Repo, Repositories } from "./types";

/**
 * LIVE only: the fictional demo companies, buyers and products seeded into the production database (is_demo = true)
 * must never look like real partners to real users (user decision 2026-12-06). They stay in the database (nothing
 * is deleted) and remain visible to admins and to the two fixed test accounts, whose company and buyer are demo rows.
 */
const HIDDEN: (keyof Repositories)[] = ["companies", "buyers", "products"];

export const seesDemoRows = (actor: Actor | null) => !!actor && (actor.role === "ADMIN" || isTestPairActor(actor));

function withoutDemo<T extends { id: string; isDemo?: boolean }>(repo: Repo<T>): Repo<T> {
  return {
    ...repo,
    list: async (where) => (await repo.list(where)).filter((r) => !r.isDemo),
    get: async (id) => { const r = await repo.get(id); return r && !r.isDemo ? r : null; },
  };
}

export function hideDemoRows(repos: Repositories, actor: Actor | null): Repositories {
  if (seesDemoRows(actor)) return repos;
  const out = { ...repos } as Record<keyof Repositories, unknown>;
  for (const k of HIDDEN) out[k] = withoutDemo(repos[k] as unknown as Repo<{ id: string; isDemo?: boolean }>);
  return out as Repositories;
}
