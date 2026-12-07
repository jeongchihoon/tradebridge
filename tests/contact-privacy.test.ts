import { describe, expect, it } from "vitest";
import * as catalog from "@/lib/services/catalog";
import { hideOtherPartiesContacts } from "@/lib/services/contact-privacy";
import { makeWorld } from "./helpers";

describe("contact details stay inside the platform", () => {
  it("hides another company's and another buyer's email and phone, keeps the contact name", async () => {
    const w = makeWorld();
    const buyerCtx = w.buyer(), exporterCtx = w.exporter();
    const companies = hideOtherPartiesContacts(buyerCtx.actor, await catalog.listCompanies(buyerCtx));
    expect(companies.length).toBeGreaterThan(0);
    for (const c of companies) {
      expect(c.contact.email).toBe("");
      expect(c.contact).not.toHaveProperty("phone");
      expect(c.contact.name).toBeTruthy();
    }
    const buyers = hideOtherPartiesContacts(exporterCtx.actor, await catalog.listBuyers(exporterCtx));
    for (const b of buyers) expect(b.contact.email).toBe("");
  });

  it("keeps a party's own contact and everything for the team", async () => {
    const w = makeWorld();
    const ex = w.exporter();
    const own = hideOtherPartiesContacts(ex.actor, await catalog.getCompany(ex, { id: ex.actor!.companyId! }));
    expect(own.contact.email).toContain("@");
    const adm = w.admin();
    const all = hideOtherPartiesContacts(adm.actor, await catalog.listCompanies(adm));
    expect(all.every((c) => c.contact.email.includes("@"))).toBe(true);
  });

  it("works on nested results and leaves other data untouched", () => {
    const actor = { userId: "u", role: "BUYER", name: "", email: "", locale: "en", timezone: "UTC", companyId: null, buyerId: "b1" } as const;
    const input = { deal: { company: { id: "c1", brandName: "X", contact: { name: "Kim", title: "CEO", email: "kim@x.kr", phone: "010" } } }, n: 3, list: ["a"] };
    const out = hideOtherPartiesContacts(actor, input);
    expect(out.deal.company.contact).toEqual({ name: "Kim", title: "CEO", email: "" });
    expect(out.n).toBe(3);
    expect(input.deal.company.contact.email).toBe("kim@x.kr"); // the original is not mutated
  });
});
