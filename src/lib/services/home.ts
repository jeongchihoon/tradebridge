/** Exporter home: one ranked list of what to do now (same code in DEMO and LIVE). */
import type { ServiceContext } from "./context";
import { requireRole } from "./context";
import { AppError } from "@/lib/errors";
import { exporterActions } from "@/features/home/next-actions";

export async function homeActions(ctx: ServiceContext) {
  const a = requireRole(ctx, "EXPORTER");
  if (!a.companyId) throw new AppError("FORBIDDEN", "Create your company profile first");
  const companyId = a.companyId;
  const [company, products, meetings, deals, quotes, samples, tasks, buyers] = await Promise.all([
    ctx.repos.companies.get(companyId), ctx.repos.products.list({ companyId }), ctx.repos.meetings.list({ companyId }),
    ctx.repos.deals.list({ companyId }), ctx.repos.quotation_requests.list({ companyId }), ctx.repos.sample_requests.list({ companyId }),
    ctx.repos.tasks.list({ companyId }), ctx.repos.buyers.list(),
  ]);
  const scheduled = meetings.filter((m) => m.status === "SCHEDULED");
  const completed = meetings.filter((m) => m.status === "COMPLETED").sort((x, y) => y.updatedAt.localeCompare(x.updatedAt)).slice(0, 10);
  const [consents, summaries] = await Promise.all([
    Promise.all(scheduled.map((m) => ctx.repos.meeting_consents.list({ meetingId: m.id }))).then((x) => x.flat()),
    Promise.all(completed.map((m) => ctx.repos.meeting_summaries.list({ meetingId: m.id }))).then((x) => x.flat()),
  ]);
  const names = new Map(buyers.map((b) => [b.id, b.companyName]));
  const actions = exporterActions({ role: "EXPORTER", now: ctx.now(), company, products, meetings, consents, summaries, deals, quotes, samples, tasks, buyerName: (id) => names.get(id) ?? null });
  const activeDeals = deals.filter((d) => d.stage !== "CLOSED").length;
  const upcoming = scheduled.filter((m) => m.scheduledAt && new Date(m.scheduledAt) > ctx.now()).length;
  return { actions, summary: { upcomingMeetings: upcoming, activeDeals, products: products.length } };
}
