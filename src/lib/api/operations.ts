/**
 * API contract. Every operation is defined ONCE here:
 *   - DEMO: the browser client runs `handler` directly against localStorage repositories.
 *   - LIVE: the browser client calls `method path`; src/app/api/[...path]/route.ts runs the
 *     same handler server-side with Supabase repositories and the authenticated actor.
 * docs/API.md is generated from this list by hand — keep them in sync.
 */
import { z } from "zod";
import type { ServiceContext } from "@/lib/services/context";
import { requireActor } from "@/lib/services/context";
import * as S from "@/lib/validation/schemas";
import * as catalog from "@/lib/services/catalog";
import * as meetings from "@/lib/services/meetings";
import * as room from "@/lib/services/room";
import * as deals from "@/lib/services/deals";
import * as requests from "@/lib/services/requests";
import * as admin from "@/lib/services/admin";
import * as dataExport from "@/lib/services/data-export";
import * as assistant from "@/lib/services/assistant";
import * as auth from "@/lib/services/auth";
import * as testing from "@/lib/services/testing";
import * as sourcing from "@/lib/services/sourcing";
import * as profiles from "@/lib/services/profiles";
import * as home from "@/lib/services/home";
import * as agent from "@/lib/services/agent";
import * as onboarding from "@/lib/services/onboarding";
import * as verify from "@/lib/services/verify";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/utils";

export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

export interface OpDef<In extends z.ZodTypeAny, Out> {
  method: HttpMethod;
  path: string;
  input: In;
  handler: (ctx: ServiceContext, input: z.output<In>) => Promise<Out>;
  demoOnly?: boolean;
}

const op = <In extends z.ZodTypeAny, Out>(method: HttpMethod, path: string, input: In, handler: (ctx: ServiceContext, input: z.output<In>) => Promise<Out>, extra?: { demoOnly?: boolean }): OpDef<In, Out> => ({ method, path, input, handler, ...extra });

const id = z.object({ id: z.string().min(1) });
const meetingId = S.meetingIdSchema;

export const ops = {
  me: op("GET", "/api/me", S.empty, async (ctx) => {
    const a = requireActor(ctx);
    const [company, buyer] = await Promise.all([a.companyId ? ctx.repos.companies.get(a.companyId) : null, a.buyerId ? ctx.repos.buyers.get(a.buyerId) : null]);
    return { actor: a, company, buyer };
  }),

  "companies.list": op("GET", "/api/companies", S.empty, (ctx) => catalog.listCompanies(ctx)),
  "companies.get": op("GET", "/api/companies/:id", id, (ctx, i) => catalog.getCompany(ctx, i)),
  "companies.create": op("POST", "/api/companies", S.companyUpdateSchema, (ctx, i) => catalog.createCompany(ctx, i)),
  "companies.update": op("PATCH", "/api/companies/:id", S.companyUpdateSchema.extend({ id: z.string() }), (ctx, i) => catalog.updateCompany(ctx, i)),

  "buyers.list": op("GET", "/api/buyers", S.empty, (ctx) => catalog.listBuyers(ctx)),
  "buyers.get": op("GET", "/api/buyers/:id", id, (ctx, i) => catalog.getBuyer(ctx, i)),
  "buyers.create": op("POST", "/api/buyers", S.buyerUpdateSchema, (ctx, i) => catalog.createBuyer(ctx, i)),
  "buyers.setAcceptingMeetings": op("PATCH", "/api/buyers/:id/accepting-meetings", S.acceptingMeetingsSchema, (ctx, i) => catalog.setAcceptingMeetings(ctx, i)),
  "buyers.update": op("PATCH", "/api/buyers/:id", S.buyerUpdateSchema.extend({ id: z.string() }), (ctx, i) => catalog.updateBuyer(ctx, i)),

  "products.list": op("GET", "/api/products", S.productListSchema, (ctx, i) => catalog.listProducts(ctx, i)),
  "products.get": op("GET", "/api/products/:id", id, (ctx, i) => catalog.getProduct(ctx, i)),
  "products.create": op("POST", "/api/products", S.productInputSchema, (ctx, i) => catalog.createProduct(ctx, i)),
  "products.update": op("PATCH", "/api/products/:id", S.productInputSchema.extend({ id: z.string() }), (ctx, i) => catalog.updateProduct(ctx, i)),
  "products.delete": op("DELETE", "/api/products/:id", id, (ctx, i) => catalog.deleteProduct(ctx, i)),

  "favorites.list": op("GET", "/api/favorites", S.empty, (ctx) => catalog.listFavorites(ctx)),
  "favorites.toggle": op("POST", "/api/favorites", z.object({ productId: z.string() }), (ctx, i) => catalog.toggleFavorite(ctx, i)),

  "matches.buyers": op("GET", "/api/matches/buyers", z.object({ companyId: z.string().optional(), productId: z.string().optional() }).default({}), (ctx, i) => admin.recommendBuyers(ctx, i)),
  "matches.companies": op("GET", "/api/matches/companies", S.empty, (ctx) => admin.recommendCompanies(ctx)),
  "matches.detail": op("GET", "/api/matches/detail", z.object({ buyerId: z.string(), companyId: z.string(), productId: z.string().optional() }), (ctx, i) => admin.matchDetail(ctx, i)),
  "matches.list": op("GET", "/api/matches", S.empty, (ctx) => admin.listMatches(ctx)),
  "matches.create": op("POST", "/api/matches", S.manualMatchSchema, (ctx, i) => admin.createManualMatch(ctx, i)),

  "meetings.list": op("GET", "/api/meetings", S.empty, (ctx) => meetings.listMeetings(ctx)),
  "meetings.get": op("GET", "/api/meetings/:id", id, (ctx, i) => meetings.getMeeting(ctx, i)),
  "meetings.translateRequest": op("POST", "/api/meetings/:id/request-translation", S.requestTranslationSchema, (ctx, i) => meetings.translateRequest(ctx, i)),
  "auth.localTestLogin": op("POST", "/api/auth/local-test-login", S.localTestLoginSchema, (ctx, i) => auth.localTestLogin(ctx, i)),
  "testing.quickMeeting": op("POST", "/api/testing/quick-meeting", S.empty, (ctx) => testing.quickTestMeeting(ctx)),
  "testing.endMeeting": op("POST", "/api/testing/end-meeting", S.empty, (ctx) => testing.endTestMeeting(ctx)),
  "demands.list": op("GET", "/api/buyer-demands", z.object({ buyerId: z.string().optional() }), (ctx, i) => sourcing.listDemands(ctx, i)),
  "demands.create": op("POST", "/api/buyer-demands", S.buyerDemandCreateSchema, (ctx, i) => sourcing.createDemand(ctx, i)),
  "demands.update": op("PATCH", "/api/buyer-demands/:id", S.buyerDemandUpdateSchema, (ctx, i) => sourcing.updateDemand(ctx, i)),
  "verifications.list": op("GET", "/api/verifications", S.verificationListSchema, (ctx, i) => sourcing.listVerifications(ctx, i)),
  "verifications.upsert": op("POST", "/api/verifications", S.verificationUpsertSchema, (ctx, i) => sourcing.upsertVerification(ctx, i)),
  "verification.me": op("GET", "/api/verification/me", S.empty, (ctx) => verify.myVerification(ctx)),
  "verification.identity.get": op("GET", "/api/verification/identity", S.empty, (ctx) => verify.getIdentity(ctx)),
  "verification.identity.save": op("POST", "/api/verification/identity", S.identitySchema, (ctx, i) => verify.saveIdentity(ctx, i)),
  "verification.auto": op("POST", "/api/verification/auto", S.empty, (ctx) => verify.autoVerify(ctx)),
  "verification.workEmail.start": op("POST", "/api/verification/work-email", S.workEmailStartSchema, (ctx, i) => verify.startWorkEmail(ctx, i)),
  "verification.workEmail.confirm": op("POST", "/api/verification/work-email/confirm", S.workEmailConfirmSchema, (ctx, i) => verify.confirmWorkEmail(ctx, i)),
  "feedback.list": op("GET", "/api/meeting-feedback", z.object({ meetingId: z.string().optional() }), (ctx, i) => sourcing.listFeedback(ctx, i)),
  "feedback.submit": op("POST", "/api/meeting-feedback", S.meetingFeedbackSchema, (ctx, i) => sourcing.submitFeedback(ctx, i)),
  "meetings.opsCost": op("PATCH", "/api/admin/meetings/:id/ops-cost", S.meetingOpsCostSchema, (ctx, i) => sourcing.setOpsCost(ctx, i)),
  "profiles.extract": op("POST", "/api/profile-extract", S.profileExtractSchema, (ctx, i) => profiles.extractProfile(ctx, i)),
  "onboarding.get": op("GET", "/api/onboarding", S.empty, (ctx) => onboarding.getOnboarding(ctx)),
  "onboarding.save": op("PATCH", "/api/onboarding", S.onboardingSaveSchema, (ctx, i) => onboarding.saveOnboarding(ctx, i)),
  "saved.list": op("GET", "/api/saved-partners", S.empty, (ctx) => onboarding.listSavedPartners(ctx)),
  "saved.toggle": op("POST", "/api/saved-partners", S.savedPartnerToggleSchema, (ctx, i) => onboarding.toggleSavedPartner(ctx, i)),
  "home.actions": op("GET", "/api/home/actions", S.empty, (ctx) => home.homeActions(ctx)),
  "agent.list": op("GET", "/api/agent/suggestions", S.agentListSchema, (ctx, i) => agent.listSuggestions(ctx, i)),
  "agent.act": op("POST", "/api/agent/suggestions/:id", S.agentActSchema, (ctx, i) => agent.actOnSuggestion(ctx, i)),
  "agent.run": op("POST", "/api/meetings/:meetingId/agent", S.agentRunSchema, (ctx, i) => agent.rerunAgent(ctx, i)),
  "assistant.ask": op("POST", "/api/assistant", S.assistantAskSchema, (ctx, i) => assistant.askAssistant(ctx, i)),
  "meetings.request": op("POST", "/api/meeting-requests", S.meetingRequestSchema, (ctx, i) => meetings.requestMeeting(ctx, i)),
  "meetings.confirmPayment": op("POST", "/api/meetings/:id/confirm-payment", z.object({ id: z.string().uuid(), reference: z.string().trim().min(6).max(120) }), (ctx, i) => meetings.confirmMeetingPayment(ctx, i)),
  "meetings.act": op("POST", "/api/meetings/:id/actions", S.meetingActionSchema, (ctx, i) => meetings.actOnMeeting(ctx, i)),
  "meetings.replacements": op("GET", "/api/meetings/:id/replacements", id, (ctx, i) => meetings.suggestReplacements(ctx, i)),

  "messages.list": op("GET", "/api/meetings/:meetingId/messages", meetingId, (ctx, i) => room.listMessages(ctx, i)),
  "messages.send": op("POST", "/api/meetings/:meetingId/messages", S.messageSchema, (ctx, i) => room.sendMessage(ctx, i)),
  "consents.list": op("GET", "/api/meetings/:meetingId/consents", meetingId, (ctx, i) => room.listConsents(ctx, i)),
  "consents.set": op("POST", "/api/meetings/:meetingId/consents", S.consentSchema, (ctx, i) => room.setConsent(ctx, i)),
  "glossary.meeting": op("GET", "/api/meetings/:meetingId/glossary", meetingId, (ctx, i) => room.getMeetingGlossary(ctx, i)),
  "transcripts.list": op("GET", "/api/meetings/:meetingId/transcripts", meetingId, (ctx, i) => room.listSegments(ctx, i)),
  "transcripts.add": op("POST", "/api/meetings/:meetingId/transcripts", S.segmentInputSchema, (ctx, i) => room.addSegment(ctx, i)),
  "issues.list": op("GET", "/api/meetings/:meetingId/issues", meetingId, (ctx, i) => room.listIssues(ctx, i)),
  "issues.setStatus": op("PATCH", "/api/translation-issues/:id", S.issueStatusSchema, (ctx, i) => room.setIssueStatus(ctx, i)),
  "terms.list": op("GET", "/api/meetings/:meetingId/terms", meetingId, (ctx, i) => room.listTerms(ctx, i)),
  "terms.extract": op("POST", "/api/meetings/:meetingId/terms", meetingId, (ctx, i) => room.extractTerms(ctx, i)),
  "terms.confirm": op("PATCH", "/api/trade-terms/:id", S.termConfirmSchema, (ctx, i) => room.confirmTerm(ctx, i)),
  "summary.get": op("GET", "/api/meetings/:meetingId/summary", meetingId, (ctx, i) => room.getSummary(ctx, i)),
  "summary.generate": op("POST", "/api/meetings/summary", meetingId, (ctx, i) => room.generateSummary(ctx, i)),
  "summary.update": op("PATCH", "/api/summaries/:id", S.summaryUpdateSchema, (ctx, i) => room.updateSummary(ctx, i)),
  "summary.approve": op("POST", "/api/summaries/:id/approve", id, (ctx, i) => room.approveSummary(ctx, i)),

  "deals.list": op("GET", "/api/deals", S.empty, (ctx) => deals.listDeals(ctx)),
  "deals.get": op("GET", "/api/deals/:id", id, (ctx, i) => deals.getDeal(ctx, i)),
  "deals.create": op("POST", "/api/deals", S.dealCreateSchema, (ctx, i) => deals.createDeal(ctx, i)),
  "deals.stage": op("PATCH", "/api/deals/:id/stage", S.dealStageSchema, (ctx, i) => deals.changeDealStage(ctx, i)),
  "deals.terms": op("PATCH", "/api/deals/:id/terms", S.dealTermsSchema, (ctx, i) => deals.updateDealTerms(ctx, i)),
  "deals.note": op("POST", "/api/deals/:id/notes", S.dealNoteSchema, (ctx, i) => deals.addDealNote(ctx, i)),

  "tasks.list": op("GET", "/api/tasks", S.empty, (ctx) => deals.listTasks(ctx)),
  "tasks.create": op("POST", "/api/tasks", S.taskInputSchema, (ctx, i) => deals.createTask(ctx, i)),
  "tasks.update": op("PATCH", "/api/tasks/:id", S.taskUpdateSchema, (ctx, i) => deals.updateTask(ctx, i)),
  "tasks.delete": op("DELETE", "/api/tasks/:id", id, (ctx, i) => deals.deleteTask(ctx, i)),

  "samples.list": op("GET", "/api/samples", S.empty, (ctx) => requests.listSamples(ctx)),
  "samples.create": op("POST", "/api/samples", S.sampleInputSchema, (ctx, i) => requests.createSample(ctx, i)),
  "samples.status": op("PATCH", "/api/samples/:id", S.sampleStatusSchema, (ctx, i) => requests.updateSampleStatus(ctx, i)),
  "quotes.list": op("GET", "/api/quotations", S.empty, (ctx) => requests.listQuotes(ctx)),
  "quotes.create": op("POST", "/api/quotations", S.quoteInputSchema, (ctx, i) => requests.createQuote(ctx, i)),
  "quotes.respond": op("PATCH", "/api/quotations/:id", S.quoteRespondSchema, (ctx, i) => requests.respondQuote(ctx, i)),

  "rewards.list": op("GET", "/api/rewards", S.empty, (ctx) => admin.listRewards(ctx)),
  "rewards.act": op("POST", "/api/admin/rewards/:id", S.rewardActionSchema, (ctx, i) => admin.actOnReward(ctx, i)),

  "notifications.list": op("GET", "/api/notifications", S.empty, (ctx) => admin.listNotifications(ctx)),
  "notifications.read": op("PATCH", "/api/notifications/:id", id, (ctx, i) => admin.markNotificationRead(ctx, i)),
  "notifications.readAll": op("POST", "/api/notifications/read-all", S.empty, (ctx) => admin.markAllNotificationsRead(ctx)),

  "glossary.list": op("GET", "/api/glossary", S.empty, (ctx) => admin.listGlossary(ctx)),
  "glossary.create": op("POST", "/api/admin/glossary", S.glossaryInputSchema, (ctx, i) => admin.createGlossaryTerm(ctx, i)),
  "glossary.update": op("PATCH", "/api/admin/glossary/:id", S.glossaryInputSchema.extend({ id: z.string() }), (ctx, i) => admin.updateGlossaryTerm(ctx, i)),
  "glossary.delete": op("DELETE", "/api/admin/glossary/:id", id, (ctx, i) => admin.deleteGlossaryTerm(ctx, i)),

  "settings.get": op("GET", "/api/settings", S.empty, (ctx) => { requireActor(ctx); return admin.getSettings(ctx); }),
  "settings.update": op("PATCH", "/api/admin/settings", S.settingsSchema, (ctx, i) => admin.updateSettings(ctx, i)),
  "admin.approval": op("POST", "/api/admin/approvals", S.approvalSchema, (ctx, i) => admin.setApproval(ctx, i)),
  "admin.stats": op("GET", "/api/admin/stats", S.empty, (ctx) => admin.platformStats(ctx)),
  "admin.audit": op("GET", "/api/admin/audit", S.empty, (ctx) => admin.listAudit(ctx)),
  "admin.exportSummary": op("GET", "/api/admin/export", S.empty, (ctx) => dataExport.exportSummary(ctx)),
  "admin.exportTable": op("GET", "/api/admin/export/:table", S.exportTableSchema, (ctx, i) => dataExport.exportTable(ctx, i)),
  "admin.sweep": op("POST", "/api/admin/sweep", S.empty, async (ctx) => { requireActor(ctx); return meetings.sweepMeetings(ctx); }),

  /** DEMO ONLY: record the simulated counterpart's consent. Rejected in LIVE. */
  "demo.simulateCounterpartConsent": op("POST", "/api/demo/consent", meetingId, async (ctx, { meetingId: mid }) => {
    if (ctx.mode !== "demo") throw new AppError("FORBIDDEN", "Demo-only operation");
    const a = requireActor(ctx);
    const m = await ctx.repos.meetings.get(mid);
    if (!m) throw new AppError("NOT_FOUND", "Meeting not found");
    const role = a.role === "EXPORTER" ? "BUYER" : "EXPORTER";
    const existing = (await ctx.repos.meeting_consents.list({ meetingId: mid, role }))[0];
    const t = ctx.now().toISOString();
    if (existing) return ctx.repos.meeting_consents.update(existing.id, { transcription: true, storeTranscript: true, aiSummary: true });
    return ctx.repos.meeting_consents.insert({ id: newId(), meetingId: mid, role, userId: "demo-simulated-counterpart", transcription: true, storeTranscript: true, aiSummary: true, createdAt: t, updatedAt: t });
  }, { demoOnly: true }),
} as const;

export type Ops = typeof ops;
export type OpName = keyof Ops;
export type OpInput<N extends OpName> = z.input<Ops[N]["input"]>;
export type OpOutput<N extends OpName> = Awaited<ReturnType<Ops[N]["handler"]>>;

/** Resolve "METHOD /api/x/y" to an operation + path params. Literal segments win over params. */
export function matchOperation(method: string, pathname: string): { name: OpName; params: Record<string, string> } | null {
  const parts = pathname.replace(/\/+$/, "").split("/");
  let best: { name: OpName; params: Record<string, string>; literals: number } | null = null;
  for (const [name, def] of Object.entries(ops) as [OpName, Ops[OpName]][]) {
    if (def.method !== method) continue;
    const segs = def.path.split("/");
    if (segs.length !== parts.length) continue;
    const params: Record<string, string> = {};
    let literals = 0;
    let ok = true;
    for (let i = 0; i < segs.length; i++) {
      if (segs[i].startsWith(":")) params[segs[i].slice(1)] = decodeURIComponent(parts[i]);
      else if (segs[i] === parts[i]) literals++;
      else { ok = false; break; }
    }
    if (ok && (!best || literals > best.literals)) best = { name, params, literals };
  }
  return best ? { name: best.name, params: best.params } : null;
}

/** Build the concrete URL for a LIVE call; path params are taken from the input. */
export function buildRequest(name: OpName, input: Record<string, unknown> = {}) {
  const def = ops[name];
  const rest = { ...input };
  const path = def.path.replace(/:([a-zA-Z]+)/g, (_, k: string) => {
    const v = rest[k];
    if (def.method === "GET" || def.method === "DELETE") delete rest[k];
    return encodeURIComponent(String(v ?? ""));
  });
  if (def.method === "GET" || def.method === "DELETE") {
    const qs = Object.keys(rest).length ? `?input=${encodeURIComponent(JSON.stringify(rest))}` : "";
    return { method: def.method, url: path + qs, body: undefined as string | undefined };
  }
  return { method: def.method, url: path, body: JSON.stringify(rest) };
}
