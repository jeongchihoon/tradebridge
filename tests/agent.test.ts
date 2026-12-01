import { describe, expect, it } from "vitest";
import { makeWorld, NOW } from "./helpers";
import * as agent from "@/lib/services/agent";
import * as catalog from "@/lib/services/catalog";
import * as room from "@/lib/services/room";
import { ruleAgentPlanner } from "@/lib/providers/demo";
import { collectDocs, dedupe, meetingSlots, shortDocName, validateProposal, type AgentWorld } from "@/features/agent/plan";
import type { MeetingSummary, TranscriptSegment } from "@/types/domain";

const cert = { name: "CPNP_certificate.pdf", size: 1000, mimeType: "application/pdf", url: "storage/cpnp.pdf" };
const productInput = {
  name: "테스트 앰플", nameEn: "Test Ampoule", brand: "HANUL LAB", category: "SKINCARE" as const, description: "desc", keyIngredients: ["Niacinamide"], differentiators: ["x"],
  volume: "30ml", unitPrice: 4, priceNegotiable: false, currency: "USD" as const, moq: 1000, leadTimeDays: 30, sampleAvailable: true, targetCountries: ["CA"],
  certifications: ["CPNP"], documents: [cert], tradeTerms: { incoterms: ["FOB" as const] }, images: [], isPublic: true,
};

const seg = (id: string, speakerRole: "EXPORTER" | "BUYER", sourceText: string, i: number): TranscriptSegment => ({
  id, meetingId: "", speakerRole, sourceLang: speakerRole === "BUYER" ? "en" : "ko", targetLang: speakerRole === "BUYER" ? "ko" : "en",
  sourceText, translatedText: sourceText, offsetMs: i * 1000, createdAt: NOW.toISOString(), updatedAt: NOW.toISOString(),
});

/** A finished meeting where the buyer asked for CPNP + MSDS, a price, samples and a next call. */
async function finishedMeeting() {
  const w = makeWorld();
  const ex = { ...w.exporter(), planner: ruleAgentPlanner };
  const product = await catalog.createProduct(ex, productInput);
  const m = w.store.read().meetings.find((x) => x.companyId === ex.actor!.companyId)!;
  await w.repos.meetings.update(m.id, { status: "COMPLETED", productIds: [product.id] });
  // Start from a clean meeting: no seeded notes, terms or sample requests for this pair.
  for (const x of await w.repos.meeting_summaries.list({ meetingId: m.id })) await w.repos.meeting_summaries.remove(x.id);
  for (const x of await w.repos.extracted_trade_terms.list({ meetingId: m.id })) await w.repos.extracted_trade_terms.remove(x.id);
  for (const x of await w.repos.sample_requests.list({ buyerId: m.buyerId })) await w.repos.sample_requests.remove(x.id);
  const lines = [
    seg("s1", "BUYER", "Could you send the CPNP certificate and the MSDS?", 0),
    seg("s2", "BUYER", "What is the price for 3,000 units?", 1),
    seg("s3", "BUYER", "We'd like 10 samples first.", 2),
    seg("s4", "EXPORTER", "다음 미팅에서 조건을 정리하죠.", 3),
  ];
  for (const l of lines) await w.repos.transcripts.insert({ ...l, meetingId: m.id });
  const summary: MeetingSummary = {
    id: "sum-1", meetingId: m.id, provider: "DEMO_RULES", participants: [], heldAt: NOW.toISOString(), products: [], qa: [], buyerInterests: [],
    discussedTerms: {}, agreed: [], open: [], sampleRequested: true, quoteRequested: true, followUpMeetingNeeded: true,
    followUps: [{ text: { ko: "전성분표 확인하기", en: "Check the ingredient list" }, owner: "EXPORTER" }],
    status: "DRAFT", approvedBy: [], createdAt: NOW.toISOString(), updatedAt: NOW.toISOString(),
  };
  await w.repos.meeting_summaries.insert(summary);
  return { w, ex, m, product };
}

describe("post-meeting agent", () => {
  it("knows what it has: sends the registered CPNP, reminds to upload the missing MSDS", async () => {
    const { ex, m } = await finishedMeeting();
    const out = await agent.runAgent(ex, { meetingId: m.id });
    const send = out.find((s) => s.kind === "SEND_DOCUMENTS")!;
    expect(send.status).toBe("PROPOSED");
    expect(send.payload.fileNames).toEqual(["CPNP_certificate.pdf"]);
    const upload = out.find((s) => s.kind === "REMIND" && /MSDS/.test(s.title.ko))!;
    expect(upload.status).toBe("DONE"); // internal → already on the to-do list
  });

  it("does internal things at once and asks before anything reaches the buyer", async () => {
    const { w, ex, m } = await finishedMeeting();
    const messagesBefore = (await w.repos.meeting_messages.list({ meetingId: m.id })).length;
    const out = await agent.runAgent(ex, { meetingId: m.id });
    const kinds = out.map((s) => s.kind);
    expect(kinds).toEqual(expect.arrayContaining(["SEND_DOCUMENTS", "SEND_QUOTE", "SEND_MESSAGE", "PROPOSE_MEETING", "REMIND", "CREATE_TASK"]));
    for (const s of out) expect(s.status).toBe(s.needsConfirm ? "PROPOSED" : "DONE");
    const tasks = await w.repos.tasks.list({ meetingId: m.id });
    expect(tasks.map((t) => t.title).join("|")).toMatch(/샘플 발송 준비하기/);
    expect(tasks.some((t) => t.title === "전성분표 확인하기")).toBe(true);
    const quote = out.find((s) => s.kind === "SEND_QUOTE")!;
    expect(quote.payload).toMatchObject({ unitPrice: 4, quantity: 1000, priceSource: "PRODUCT" }) // no heard quantity → MOQ, never a guess;
    // Nothing was sent yet.
    expect(await w.repos.meeting_messages.list({ meetingId: m.id })).toHaveLength(messagesBefore);
  });

  it("re-running does not repeat answered suggestions or duplicate to-dos", async () => {
    const { w, ex, m } = await finishedMeeting();
    const first = await agent.runAgent(ex, { meetingId: m.id });
    await agent.actOnSuggestion(ex, { id: first.find((s) => s.kind === "SEND_MESSAGE")!.id, decision: "dismiss" });
    const tasksBefore = (await w.repos.tasks.list({ meetingId: m.id })).length;
    const second = await agent.runAgent(ex, { meetingId: m.id });
    expect(second.some((s) => s.kind === "SEND_MESSAGE")).toBe(false);
    expect(second.some((s) => s.kind === "REMIND" || s.kind === "CREATE_TASK")).toBe(false);
    expect((await w.repos.tasks.list({ meetingId: m.id })).length).toBe(tasksBefore);
  });

  it("sends files and a quote only after the exporter says yes", async () => {
    const { w, ex, m } = await finishedMeeting();
    const out = await agent.runAgent(ex, { meetingId: m.id });
    const docs = await agent.actOnSuggestion(ex, { id: out.find((s) => s.kind === "SEND_DOCUMENTS")!.id, decision: "accept" });
    expect(docs.status).toBe("DONE");
    const deal = (await w.repos.deals.list({ companyId: m.companyId, buyerId: m.buyerId })).find((d) => d.stage !== "CLOSED")!;
    expect(deal.files.map((f) => f.name)).toContain("CPNP_certificate.pdf");
    // The buyer reads English; the exporter reads the Korean the assistant prepared.
    const sent = (await w.repos.meeting_messages.list({ meetingId: m.id })).find((x) => x.body.includes("CPNP_certificate.pdf"))!;
    expect(sent.translation).toMatchObject({ lang: "ko" });
    expect(sent.translation!.text).toMatch(/파일: CPNP_certificate\.pdf/);
    const quote = await agent.actOnSuggestion(ex, { id: out.find((s) => s.kind === "SEND_QUOTE")!.id, decision: "accept", edits: { unitPrice: 3.8 } });
    expect(quote.status).toBe("DONE");
    const q = (await w.repos.quotation_requests.list({ companyId: m.companyId })).find((x) => x.status === "QUOTED")!;
    expect(q.quotedUnitPrice).toBe(3.8);
    expect((await w.repos.deals.get(deal.id))!.stage).not.toBe("ORDER_CONFIRMED");
    const buyerNotes = (await w.repos.notifications.list({ recipientRole: "BUYER", recipientId: m.buyerId })).map((n) => n.title.en);
    expect(buyerNotes).toEqual(expect.arrayContaining(["New documents shared", "Quotation received"]));
  });

  it("only the exporter who owns it can answer, and the buyer sees none", async () => {
    const { w, ex, m } = await finishedMeeting();
    const out = await agent.runAgent(ex, { meetingId: m.id });
    await expect(agent.actOnSuggestion(w.buyer(), { id: out[0].id, decision: "accept" })).rejects.toThrow();
    expect(await agent.listSuggestions(w.buyer(), {})).toEqual([]);
    expect((await agent.listSuggestions(ex, { meetingId: m.id })).length).toBe(out.length);
  });

  it("runs right after the notes are drafted, with Korean to-dos and no duplicates", async () => {
    const { w, ex, m } = await finishedMeeting();
    for (const x of await w.repos.meeting_summaries.list({ meetingId: m.id })) await w.repos.meeting_summaries.remove(x.id);
    for (const role of ["EXPORTER", "BUYER"] as const) {
      await w.repos.meeting_consents.insert({ id: `c-${role}`, meetingId: m.id, role, userId: role, transcription: true, storeTranscript: true, aiSummary: true, createdAt: NOW.toISOString(), updatedAt: NOW.toISOString() });
    }
    await room.generateSummary(ex, { meetingId: m.id });
    const suggestions = await w.repos.agent_suggestions.list({ meetingId: m.id });
    expect(suggestions.some((x) => x.status === "PROPOSED")).toBe(true);
    const exporterTasks = (await w.repos.tasks.list({ meetingId: m.id })).filter((t) => t.ownerRole === "EXPORTER" && t.createdAt >= NOW.toISOString()).map((t) => t.title);
    expect(new Set(exporterTasks).size).toBe(exporterTasks.length);
    expect(exporterTasks.every((t) => /[가-힣]/.test(t))).toBe(true);
    expect((await w.repos.notifications.list({ recipientRole: "EXPORTER", type: "AGENT_SUGGESTIONS" })).length).toBe(1);
  });

  it("a buyer reply after the meeting reaches the exporter as a notification", async () => {
    const { w, m } = await finishedMeeting();
    await room.sendMessage(w.buyer(), { meetingId: m.id, body: "Address: 100 Example St, Toronto" });
    const n = await w.repos.notifications.list({ recipientRole: "EXPORTER", recipientId: m.companyId });
    expect(n.some((x) => x.title.ko === "새 메시지" && x.link === `/app/meetings/${m.id}`)).toBe(true);
  });
});

describe("agent validation (pure)", () => {
  it("drops unknown files/products and never invents a price", async () => {
    const { w, ex, m, product } = await finishedMeeting();
    const s = w.store.read();
    const company = s.companies.find((c) => c.id === ex.actor!.companyId)!;
    const products = s.products.filter((p) => p.companyId === company.id);
    const world: AgentWorld = {
      now: NOW, meeting: { ...m, productIds: [product.id] }, company, buyer: s.buyers.find((b) => b.id === m.buyerId)!, deal: null, products,
      docs: collectDocs(company, products), quotes: [], samples: [], tasks: [], summary: s.meeting_summaries[0], terms: [], segments: [],
    };
    expect(validateProposal({ tool: "send_documents", args: { doc_keys: ["p:fake:0"], missing: [] } }, world)).toEqual([]);
    expect(validateProposal({ tool: "send_quote", args: { product_id: "nope" } }, world)).toEqual([]);
    const noPrice = { ...world, products: products.map((p) => ({ ...p, unitPrice: null })) };
    const [q] = validateProposal({ tool: "send_quote", args: { product_id: product.id, unit_price: null } }, noPrice);
    expect(q.payload).toMatchObject({ unitPrice: null, priceSource: "MISSING" });
    const d = validateProposal({ tool: "create_task", args: { title_ko: "전성분표 확인하기" } }, world);
    expect(dedupe(d, [], ["전성분표 확인하기"])).toEqual([]);
  });

  it("keeps document reminders short and skips a new meeting when one is already open", async () => {
    const { w, ex, m, product } = await finishedMeeting();
    const s = w.store.read();
    const company = s.companies.find((c) => c.id === ex.actor!.companyId)!;
    const products = s.products.filter((p) => p.companyId === company.id);
    const world: AgentWorld = {
      now: NOW, meeting: { ...m, productIds: [product.id] }, company, buyer: s.buyers.find((b) => b.id === m.buyerId)!, deal: null, products,
      docs: collectDocs(company, products), quotes: [], samples: [], tasks: [], summary: s.meeting_summaries[0], terms: [], segments: [],
    };
    expect(shortDocName("CPNP certificate/document for Cica Barrier Cream")).toBe("CPNP");
    const [r] = validateProposal({ tool: "send_documents", args: { doc_keys: [], missing: ["MSDS for Cica Barrier Cream", "CPNP certificate"] } }, world);
    expect(r.title.ko).toBe("MSDS·CPNP 파일을 올려 주세요");
    expect(validateProposal({ tool: "propose_meeting", args: { duration_min: 30 } }, world)).toHaveLength(1);
    expect(validateProposal({ tool: "propose_meeting", args: { duration_min: 30 } }, { ...world, hasOpenMeeting: true })).toEqual([]);
  });

  it("proposes meeting times inside the buyer's hours and Korean business hours, 2+ days ahead", () => {
    const slots = meetingSlots({ timezone: "America/Toronto", availability: [{ weekday: 2, startHour: 18, endHour: 22 }] }, NOW);
    expect(slots.length).toBeGreaterThan(0);
    for (const t of slots) {
      const d = new Date(t);
      expect(d.getTime() - NOW.getTime()).toBeGreaterThanOrEqual(48 * 3600_000);
      const toronto = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Toronto", hour: "numeric", hourCycle: "h23" }).format(d));
      const seoul = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", hour: "numeric", hourCycle: "h23" }).format(d));
      expect(toronto >= 18 && toronto < 22).toBe(true);
      expect(seoul >= 9 && seoul < 19).toBe(true);
    }
  });
});
