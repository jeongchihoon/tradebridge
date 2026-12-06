import { describe, expect, it } from "vitest";
import { makeWorld } from "./helpers";
import { hideDemoRows } from "@/lib/repositories/hide-demo";
import { TEST_PAIR } from "@/lib/testing-pair";
import type { Actor } from "@/types/domain";

const realBuyer: Actor = { userId: "u-real", role: "BUYER", name: "Real Buyer", email: "real@example.com", locale: "en", timezone: "UTC", companyId: null, buyerId: "b-real" };

describe("LIVE hides fictional demo rows from real users", () => {
  it("drops demo companies, buyers and products from lists and lookups for a real user", async () => {
    const w = makeWorld();
    const repos = hideDemoRows(w.repos, realBuyer);
    expect((await w.repos.companies.list()).length).toBeGreaterThan(0);
    expect(await repos.companies.list()).toEqual([]);
    expect(await repos.buyers.list()).toEqual([]);
    expect(await repos.products.list()).toEqual([]);
    expect(await repos.companies.get(TEST_PAIR.companyId)).toBeNull();
    // Other collections are untouched.
    expect((await repos.meetings.list()).length).toBe((await w.repos.meetings.list()).length);
  });

  it("keeps real rows visible", async () => {
    const w = makeWorld();
    const [c] = await w.repos.companies.list();
    await w.repos.companies.update(c.id, { isDemo: false });
    const repos = hideDemoRows(w.repos, realBuyer);
    expect((await repos.companies.list()).map((x) => x.id)).toEqual([c.id]);
    expect((await repos.companies.get(c.id))?.id).toBe(c.id);
  });

  it("admins and the fixed test accounts still see demo rows", async () => {
    const w = makeWorld();
    const admin: Actor = { ...realBuyer, role: "ADMIN", buyerId: null };
    const testBuyer: Actor = { ...realBuyer, buyerId: TEST_PAIR.buyerId };
    expect(hideDemoRows(w.repos, admin)).toBe(w.repos);
    expect(hideDemoRows(w.repos, testBuyer)).toBe(w.repos);
    expect(hideDemoRows(w.repos, null)).not.toBe(w.repos);
  });
});
