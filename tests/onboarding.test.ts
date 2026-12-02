import { describe, expect, it } from "vitest";
import { makeWorld } from "./helpers";
import * as onboarding from "@/lib/services/onboarding";

describe("step-by-step setup progress", () => {
  it("saves the step to resume at and marks the setup complete once", async () => {
    const w = makeWorld();
    const ctx = w.exporter();
    expect(await onboarding.getOnboarding(ctx)).toBeNull();
    await onboarding.saveOnboarding(ctx, { step: 0 });
    let p = await onboarding.saveOnboarding(ctx, { step: 2, done: ["company", "products:skipped"] });
    expect(p).toMatchObject({ id: ctx.actor!.userId, role: "EXPORTER", step: 2, completedAt: null });
    expect(p.doneSteps).toEqual(["company", "products:skipped"]);
    // Doing a skipped step later replaces the "skipped" mark.
    p = await onboarding.saveOnboarding(ctx, { step: 2, done: ["products"] });
    expect(p.doneSteps).toEqual(["company", "products"]);
    p = await onboarding.saveOnboarding(ctx, { step: 5, done: ["complete"], completed: true });
    const first = p.completedAt;
    expect(first).toBeTruthy();
    w.advance(1);
    p = await onboarding.saveOnboarding(ctx, { step: 5, completed: true });
    expect(p.completedAt).toBe(first);
  });

  it("rejects steps of the other role and moving past the first step without a profile", async () => {
    const w = makeWorld();
    await expect(onboarding.saveOnboarding(w.buyer(), { step: 1, done: ["products"] })).rejects.toThrow(/Unknown setup step/);
    const fresh = w.exporter();
    fresh.actor = { ...fresh.actor!, companyId: null };
    await expect(onboarding.saveOnboarding(fresh, { step: 1, done: ["company"] })).rejects.toThrow(/company details first/);
    await expect(onboarding.saveOnboarding(fresh, { step: 0 })).resolves.toMatchObject({ step: 0 });
  });

  it("is not available to admins", async () => {
    const w = makeWorld();
    await expect(onboarding.getOnboarding(w.admin())).rejects.toThrow();
  });
});

describe("saved partners", () => {
  it("lets exporters save approved buyers and buyers save approved brands, privately", async () => {
    const w = makeWorld();
    const data = w.store.read();
    const buyer = data.buyers.find((b) => b.approvalStatus === "APPROVED")!;
    const company = data.companies.find((c) => c.approvalStatus === "APPROVED")!;
    const ex = w.exporter();
    expect(await onboarding.toggleSavedPartner(ex, { kind: "BUYER", targetId: buyer.id })).toEqual({ saved: true });
    expect((await onboarding.listSavedPartners(ex)).map((s) => s.targetId)).toEqual([buyer.id]);
    // The buyer's own list doesn't include the exporter's saves.
    expect(await onboarding.listSavedPartners(w.buyer())).toEqual([]);
    expect(await onboarding.toggleSavedPartner(w.buyer(), { kind: "COMPANY", targetId: company.id })).toEqual({ saved: true });
    expect(await onboarding.toggleSavedPartner(ex, { kind: "BUYER", targetId: buyer.id })).toEqual({ saved: false });
    expect(await onboarding.listSavedPartners(ex)).toEqual([]);
  });

  it("refuses the wrong kind and profiles that are not approved", async () => {
    const w = makeWorld();
    const data = w.store.read();
    const company = data.companies.find((c) => c.approvalStatus === "APPROVED")!;
    await expect(onboarding.toggleSavedPartner(w.exporter(), { kind: "COMPANY", targetId: company.id })).rejects.toThrow();
    const buyer = data.buyers[0];
    await w.repos.buyers.update(buyer.id, { approvalStatus: "PENDING" });
    await expect(onboarding.toggleSavedPartner(w.exporter(), { kind: "BUYER", targetId: buyer.id })).rejects.toThrow(/Not found/);
  });
});
