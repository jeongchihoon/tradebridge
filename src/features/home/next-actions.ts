/**
 * "What should I do now?" for the exporter home. Pure: takes stored records, returns ranked action cards.
 * The exporter sees outcomes and one clear next step; the machinery (scores, filters, kanban) stays elsewhere.
 * Later, AI agent proposals after a meeting join this same list (kind "AGENT_PROPOSAL").
 */
import type { Company, Deal, Meeting, MeetingConsent, MeetingSummary, Product, QuotationRequest, Role, SampleRequest, Task } from "@/types/domain";
import { PENDING_RESPONSE } from "@/features/meetings/state-machine";

type L = { ko: string; en: string };
export type ActionKind =
  | "JOIN_MEETING" | "GIVE_CONSENT" | "ANSWER_REQUEST" | "CONFIRM_ORDER" | "SEND_QUOTE" | "APPROVE_MINUTES"
  | "PREPARE_SAMPLE" | "TASK" | "COMPLETE_PROFILE" | "ADD_PRODUCT" | "FIND_BUYERS" | "UPCOMING_MEETING";

export interface ActionCard {
  id: string;
  kind: ActionKind;
  priority: number;
  title: L;
  detail: L;
  cta: L;
  href: string;
  /** Who it concerns, shown under the title. */
  counterpart?: string | null;
  dueAt?: string | null;
}

export interface HomeInput {
  role: Extract<Role, "EXPORTER">;
  now: Date;
  company: Company | null;
  products: Product[];
  meetings: Meeting[];
  consents: MeetingConsent[];
  summaries: MeetingSummary[];
  deals: Deal[];
  quotes: QuotationRequest[];
  samples: SampleRequest[];
  tasks: Task[];
  buyerName: (id: string) => string | null;
}

const H = 3_600_000;

export function exporterActions(i: HomeInput): ActionCard[] {
  const out: ActionCard[] = [];
  const t = i.now.getTime();
  const name = (id: string) => i.buyerName(id);

  for (const m of i.meetings) {
    if (m.bundlePayment === "PENDING") continue;
    const at = m.scheduledAt ? new Date(m.scheduledAt).getTime() : null;
    const counterpart = name(m.buyerId);
    if (m.status === "IN_PROGRESS" || (m.status === "SCHEDULED" && at !== null && at - t <= 15 * 60_000 && t - at <= m.durationMin * 60_000)) {
      out.push({ id: `join-${m.id}`, kind: "JOIN_MEETING", priority: 100, counterpart, dueAt: m.scheduledAt,
        title: { ko: "지금 미팅에 들어가세요", en: "Join your meeting now" },
        detail: { ko: "AI 통역이 켜진 상태로 시작합니다.", en: "AI interpreting starts automatically." },
        cta: { ko: "미팅 입장", en: "Join meeting" }, href: `/app/meetings/${m.id}/room` });
      continue;
    }
    if (m.status === "SCHEDULED" && at !== null && at > t) {
      const mine = i.consents.find((c) => c.meetingId === m.id && c.role === "EXPORTER");
      if (!mine?.transcription && at - t <= 48 * H) {
        out.push({ id: `consent-${m.id}`, kind: "GIVE_CONSENT", priority: 85, counterpart, dueAt: m.scheduledAt,
          title: { ko: "미팅 전에 통역 동의를 해 주세요", en: "Give interpreting consent before the meeting" },
          detail: { ko: "한 번만 누르면 됩니다. 동의해야 AI 통역과 회의록을 쓸 수 있습니다.", en: "One tap. Needed for AI interpreting and minutes." },
          cta: { ko: "동의하기", en: "Give consent" }, href: `/app/meetings/${m.id}` });
      }
      out.push({ id: `upcoming-${m.id}`, kind: "UPCOMING_MEETING", priority: at - t <= 24 * H ? 45 : 20, counterpart, dueAt: m.scheduledAt,
        title: { ko: "예정된 미팅", en: "Upcoming meeting" },
        detail: { ko: "시간이 되면 여기서 바로 입장할 수 있습니다.", en: "You can join from here when it's time." },
        cta: { ko: "미팅 보기", en: "View" }, href: `/app/meetings/${m.id}` });
      continue;
    }
    const lastProposer = m.proposals.at(-1)?.proposedBy ?? m.requestedBy;
    if (PENDING_RESPONSE.includes(m.status) && lastProposer === "BUYER") {
      const deadline = new Date(m.respondBy).getTime();
      out.push({ id: `answer-${m.id}`, kind: "ANSWER_REQUEST", priority: deadline - t < 24 * H ? 92 : 80, counterpart, dueAt: m.respondBy,
        title: { ko: "바이어가 미팅을 요청했습니다", en: "A buyer wants to meet" },
        detail: { ko: "가능한 시간을 하나 고르면 일정이 잡힙니다.", en: "Pick one of the times to schedule it." },
        cta: { ko: "시간 고르기", en: "Pick a time" }, href: `/app/meetings/${m.id}` });
    }
    if (m.status === "COMPLETED") {
      const s = i.summaries.find((x) => x.meetingId === m.id);
      if (s && !s.approvedBy.includes("EXPORTER")) {
        out.push({ id: `minutes-${m.id}`, kind: "APPROVE_MINUTES", priority: 65, counterpart,
          title: { ko: "회의록을 확인해 주세요", en: "Check the meeting minutes" },
          detail: { ko: "AI가 정리한 내용입니다. 맞으면 승인을 누르면 됩니다.", en: "AI wrote them. Approve if correct." },
          cta: { ko: "회의록 보기", en: "Open minutes" }, href: `/app/meetings/${m.id}` });
      }
    }
  }

  for (const d of i.deals) {
    if (d.stage !== "CLOSED" && (d.orderConfirmedBy ?? []).includes("BUYER") && !(d.orderConfirmedBy ?? []).includes("EXPORTER")) {
      out.push({ id: `order-${d.id}`, kind: "CONFIRM_ORDER", priority: 90, counterpart: name(d.buyerId),
        title: { ko: "바이어가 주문을 확인했습니다", en: "The buyer confirmed an order" },
        detail: { ko: "조건이 맞으면 우리 쪽도 확인을 눌러 주세요.", en: "Confirm on your side if the terms are right." },
        cta: { ko: "주문 확인", en: "Confirm order" }, href: `/app/deals/${d.id}` });
    }
  }
  for (const q of i.quotes.filter((x) => x.status === "REQUESTED")) {
    out.push({ id: `quote-${q.id}`, kind: "SEND_QUOTE", priority: 72, counterpart: name(q.buyerId),
      title: { ko: "견적 요청이 왔습니다", en: "Quote requested" },
      detail: { ko: `${q.quantity.toLocaleString()}개 · ${q.incoterm} ${q.destination}`, en: `${q.quantity.toLocaleString()} units · ${q.incoterm} ${q.destination}` },
      cta: { ko: "견적 보내기", en: "Send quote" }, href: q.dealId ? `/app/deals/${q.dealId}` : "/app/deals" });
  }
  for (const s of i.samples.filter((x) => x.status === "REQUESTED" || x.status === "APPROVED")) {
    out.push({ id: `sample-${s.id}`, kind: "PREPARE_SAMPLE", priority: 60, counterpart: name(s.buyerId),
      title: { ko: "샘플 발송이 필요합니다", en: "Samples to ship" },
      detail: { ko: `${s.quantity}개 · 받는 곳: ${s.shippingAddress}. 보낸 뒤 운송장 번호만 적어 주세요.`, en: `${s.quantity} units to ${s.shippingAddress}. Add the tracking number after shipping.` },
      cta: { ko: "발송 정보 입력", en: "Add shipping info" }, href: s.dealId ? `/app/deals/${s.dealId}` : "/app/deals" });
  }
  for (const task of i.tasks.filter((x) => !x.done && x.ownerRole === "EXPORTER")) {
    const overdue = task.dueDate ? new Date(task.dueDate).getTime() < t : false;
    out.push({ id: `task-${task.id}`, kind: "TASK", priority: overdue ? 70 : 40, counterpart: name(task.buyerId), dueAt: task.dueDate ?? null,
      title: { ko: task.title, en: task.title },
      detail: overdue ? { ko: "기한이 지났습니다.", en: "Overdue." } : { ko: "후속으로 할 일입니다.", en: "Follow-up task." },
      cta: { ko: "열기", en: "Open" }, href: task.dealId ? `/app/deals/${task.dealId}` : task.meetingId ? `/app/meetings/${task.meetingId}` : "/app/deals" });
  }

  const c = i.company;
  if (c && (!c.description?.trim() || c.targetCountries.length === 0 || c.productCategories.length === 0)) {
    out.push({ id: "profile", kind: "COMPLETE_PROFILE", priority: 55,
      title: { ko: "회사 소개를 채워 주세요", en: "Complete your company profile" },
      detail: { ko: "카탈로그나 홈페이지 주소를 주시면 AI가 입력란을 채웁니다.", en: "Give us a catalog or website and AI fills it in." },
      cta: { ko: "자료로 채우기", en: "Fill from documents" }, href: "/app/company" });
  }
  if (i.products.length === 0) {
    out.push({ id: "product", kind: "ADD_PRODUCT", priority: 54,
      title: { ko: "제품을 1개 이상 등록해 주세요", en: "Add at least one product" },
      detail: { ko: "카탈로그를 올리면 제품도 AI가 찾아 줍니다.", en: "Upload a catalog and AI finds your products." },
      cta: { ko: "제품 등록", en: "Add product" }, href: "/app/products/new" });
  }
  if (i.products.length > 0 && i.meetings.length === 0) {
    out.push({ id: "buyers", kind: "FIND_BUYERS", priority: 35,
      title: { ko: "조건이 맞는 바이어가 있습니다", en: "Buyers that fit you" },
      detail: { ko: "추천 바이어를 보고 미팅을 신청하세요.", en: "See recommended buyers and request a meeting." },
      cta: { ko: "추천 바이어 보기", en: "See buyers" }, href: "/app/buyers" });
  }
  return out.sort((a, b) => b.priority - a.priority || (a.dueAt ?? "~").localeCompare(b.dueAt ?? "~"));
}
