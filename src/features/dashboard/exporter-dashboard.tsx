"use client";
/**
 * Exporter home as a working dashboard: numbers at a glance, one to-do inbox, the AI assistant's drafts,
 * and what's coming up. No instructions on screen (how-to lives in Settings).
 */
import Link from "next/link";
import { ArrowRight, CalendarClock, CheckCircle2, ClipboardCheck, FileSignature, Handshake, Inbox, Package, Plus, Search, Send, ShieldCheck, Truck, UserRound, Video } from "lucide-react";
import { useOp, useTx } from "@/components/providers/app-providers";
import { Badge, Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingRows, PageHeader, useFmt, useNow } from "@/components/shared";
import type { ActionCard, ActionKind } from "@/features/home/next-actions";
import { AgentPanel } from "@/features/agent/agent-panel";
import { DEAL_STAGE_LABELS } from "@/config/catalog";
import { UPCOMING } from "@/features/meetings/state-machine";
import type { DealStage } from "@/types/domain";
import { cn } from "@/lib/utils";

const KIND_ICON: Record<ActionKind, React.ComponentType<{ className?: string }>> = {
  JOIN_MEETING: Video, GIVE_CONSENT: ShieldCheck, ANSWER_REQUEST: Inbox, CONFIRM_ORDER: FileSignature, SEND_QUOTE: Send,
  APPROVE_MINUTES: ClipboardCheck, PREPARE_SAMPLE: Truck, TASK: CheckCircle2, COMPLETE_PROFILE: UserRound, ADD_PRODUCT: Package,
  FIND_BUYERS: Search, UPCOMING_MEETING: CalendarClock,
};

export function ExporterDashboard() {
  const tx = useTx();
  const q = useOp("home.actions", {}, { refetchInterval: 30_000 });
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={tx({ ko: "홈", en: "Home" })} actions={<>
        <Button variant="outline" asChild><Link href="/app/products/new"><Plus />{tx({ ko: "제품 등록", en: "Add product" })}</Link></Button>
        <Button asChild><Link href="/app/buyers"><Search />{tx({ ko: "바이어 탐색", en: "Discover buyers" })}</Link></Button>
      </>} />
      {q.isLoading && <LoadingRows rows={4} />}
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data && <HomeBody actions={q.data.actions} summary={q.data.summary} />}
    </div>
  );
}

function HomeBody({ actions, summary }: { actions: ActionCard[]; summary: { upcomingMeetings: number; activeDeals: number; products: number } }) {
  const tx = useTx();
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi href="#todo" icon={Inbox} label={tx({ ko: "할 일", en: "To do" })} value={actions.length} tone={actions.length ? "primary" : undefined} />
        <Kpi href="/app/meetings" icon={CalendarClock} label={tx({ ko: "예정 미팅", en: "Upcoming" })} value={summary.upcomingMeetings} />
        <Kpi href="/app/deals" icon={Handshake} label={tx({ ko: "진행 중 거래", en: "Active deals" })} value={summary.activeDeals} />
        <Kpi href="/app/products" icon={Package} label={tx({ ko: "등록 제품", en: "Products" })} value={summary.products} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card id="todo" className="overflow-hidden" data-testid={actions.length ? "home-next-step" : "home-all-clear"}>
            <Head title={tx({ ko: "할 일", en: "To do" })} count={actions.length} />
            {actions.length === 0 ? (
              <div className="flex items-center gap-3 px-5 py-8 text-[15px] text-muted-foreground">
                <CheckCircle2 className="size-5 text-success" aria-hidden />{tx({ ko: "지금 하실 일은 없어요", en: "Nothing to do right now" })}
              </div>
            ) : (
              <ul className="divide-y">{actions.map((a, i) => <TodoRow key={a.id} a={a} first={i === 0} />)}</ul>
            )}
          </Card>
          <AgentPanel />
        </div>
        <div className="space-y-6">
          <UpcomingMeetings />
          <DealPipeline />
        </div>
      </div>
    </div>
  );
}

function Kpi({ href, icon: Icon, label, value, tone }: { href: string; icon: React.ComponentType<{ className?: string }>; label: string; value: number; tone?: "primary" }) {
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-xl border bg-card p-4 shadow-xs transition-colors hover:border-primary/40">
      <span className={cn("flex size-10 items-center justify-center rounded-lg", tone ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}><Icon className="size-5" /></span>
      <span className="min-w-0">
        <span className="block text-sm text-muted-foreground">{label}</span>
        <span className="block text-[22px] font-semibold leading-tight tabular-nums">{value}</span>
      </span>
    </Link>
  );
}

function Head({ title, count, href, linkLabel }: { title: string; count?: number; href?: string; linkLabel?: string }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b px-5 py-3.5">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold">{title}{count ? <Badge tone="primary">{count}</Badge> : null}</h2>
      {href && <Link href={href} className="text-sm text-muted-foreground hover:text-foreground">{linkLabel}</Link>}
    </div>
  );
}

function TodoRow({ a, first }: { a: ActionCard; first: boolean }) {
  const tx = useTx();
  const f = useFmt();
  const Icon = KIND_ICON[a.kind] ?? CheckCircle2;
  const meta = [a.counterpart, a.dueAt ? (a.kind === "ANSWER_REQUEST" ? `${tx({ ko: "기한", en: "Due" })} ${f.dt(a.dueAt)}` : f.dt(a.dueAt)) : null].filter(Boolean).join(" · ");
  return (
    <li className="flex items-center gap-4 px-5 py-3.5">
      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", first ? "bg-primary-soft text-primary" : "bg-muted text-muted-foreground")}><Icon className="size-[18px]" /></span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{tx(a.title)}</p>
        {meta && <p className="truncate text-sm text-muted-foreground">{meta}</p>}
      </div>
      <Button size="sm" variant={first ? "default" : "outline"} asChild><Link href={a.href}>{tx(a.cta)}</Link></Button>
    </li>
  );
}

function UpcomingMeetings() {
  const tx = useTx();
  const f = useFmt();
  const meetings = useOp("meetings.list");
  const buyers = useOp("buyers.list", {});
  const name = (id: string) => buyers.data?.find((b) => b.id === id)?.companyName ?? "";
  const since = new Date(useNow(60_000)).getTime() - 3 * 3600_000;
  const list = (meetings.data ?? []).filter((m) => UPCOMING.includes(m.status) && m.scheduledAt && new Date(m.scheduledAt).getTime() > since).sort((a, b) => a.scheduledAt!.localeCompare(b.scheduledAt!)).slice(0, 4);
  return (
    <Card className="overflow-hidden">
      <Head title={tx({ ko: "다가오는 미팅", en: "Upcoming meetings" })} href="/app/meetings" linkLabel={tx({ ko: "전체", en: "All" })} />
      {list.length === 0 ? <p className="px-5 py-6 text-sm text-muted-foreground">{tx({ ko: "잡힌 미팅이 없어요", en: "No meetings scheduled" })}</p> : (
        <ul className="divide-y">
          {list.map((m) => {
            const d = new Date(m.scheduledAt!);
            return (
              <li key={m.id}>
                <Link href={`/app/meetings/${m.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/50">
                  <span className="flex size-11 shrink-0 flex-col items-center justify-center rounded-lg border text-center leading-none">
                    <span className="text-[11px] text-muted-foreground">{d.getMonth() + 1}/{d.getDate()}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{name(m.buyerId)}</span>
                    <span className="block truncate text-sm text-muted-foreground">{f.dt(m.scheduledAt)}</span>
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

const PIPELINE: DealStage[] = ["MEETING_DONE", "QUOTE_REQUESTED", "QUOTE_SENT", "SAMPLE_REQUESTED", "SAMPLE_SENT", "NEGOTIATION", "CONTRACT_REVIEW", "ORDER_CONFIRMED"];

function DealPipeline() {
  const tx = useTx();
  const deals = useOp("deals.list", {});
  const open = (deals.data ?? []).filter((d) => d.stage !== "CLOSED");
  const counts = PIPELINE.map((s) => ({ s, n: open.filter((d) => d.stage === s).length })).filter((x) => x.n > 0);
  const max = Math.max(1, ...counts.map((x) => x.n));
  return (
    <Card className="overflow-hidden">
      <Head title={tx({ ko: "거래 현황", en: "Deals" })} href="/app/deals" linkLabel={tx({ ko: "전체", en: "All" })} />
      {counts.length === 0 ? <p className="px-5 py-6 text-sm text-muted-foreground">{tx({ ko: "진행 중인 거래가 없어요", en: "No active deals" })}</p> : (
        <ul className="space-y-3 px-5 py-4">
          {counts.map(({ s, n }) => (
            <li key={s}>
              <div className="flex justify-between text-sm"><span>{tx(DEAL_STAGE_LABELS[s])}</span><span className="tabular-nums text-muted-foreground">{n}</span></div>
              <div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-primary" style={{ width: `${(n / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
