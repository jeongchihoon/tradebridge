"use client";
/**
 * Exporter home: "what to do now" — one big next step, then the rest in order.
 * Everything else (scores, filters, deal board) is one tap away but not on this screen.
 */
import Link from "next/link";
import { ArrowRight, CalendarClock, CheckCircle2, Handshake, Package, Search } from "lucide-react";
import { useOp, useTx } from "@/components/providers/app-providers";
import { Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingRows, PageHeader, useFmt } from "@/components/shared";
import type { ActionCard } from "@/features/home/next-actions";
import { AgentPanel } from "@/features/agent/agent-panel";

export function ExporterDashboard() {
  const tx = useTx();
  const q = useOp("home.actions", {}, { refetchInterval: 30_000 });
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={tx({ ko: "홈", en: "Home" })} description={tx({ ko: "지금 하실 일만 순서대로 보여 드려요. 나머지는 저희가 진행합니다.", en: "Only what you need to do now, in order. We handle the rest." })} />
      {q.isLoading && <LoadingRows rows={3} />}
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data && <HomeBody actions={q.data.actions} summary={q.data.summary} />}
    </div>
  );
}

function HomeBody({ actions, summary }: { actions: ActionCard[]; summary: { upcomingMeetings: number; activeDeals: number; products: number } }) {
  const tx = useTx();
  const [first, ...rest] = actions;
  return (
    <div className="space-y-6">
      {first ? <NextStep a={first} /> : (
        <Card className="flex items-start gap-4 p-6" data-testid="home-all-clear">
          <CheckCircle2 className="mt-0.5 size-7 shrink-0 text-success" aria-hidden />
          <div>
            <p className="text-[19px] font-semibold tracking-tight">{tx({ ko: "지금 하실 일은 없어요", en: "Nothing to do right now" })}</p>
            <p className="mt-1 text-[15px] text-muted-foreground">{tx({ ko: "잘 맞는 바이어와 미팅이 잡히면 여기에 바로 알려 드릴게요.", en: "We'll show it here as soon as a meeting with a good-fit buyer is set." })}</p>
          </div>
        </Card>
      )}

      <AgentPanel />

      {rest.length > 0 && (
        <section aria-labelledby="then">
          <h2 id="then" className="mb-2 text-[15px] font-semibold text-muted-foreground">{tx({ ko: "그다음 할 일", en: "Next" })}</h2>
          <Card className="divide-y overflow-hidden">
            {rest.map((a) => <ActionRow key={a.id} a={a} />)}
          </Card>
        </section>
      )}

      <section aria-label={tx({ ko: "바로가기", en: "Shortcuts" })} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Shortcut href="/app/meetings" icon={CalendarClock} label={tx({ ko: "예정 미팅", en: "Upcoming" })} value={summary.upcomingMeetings} />
        <Shortcut href="/app/deals" icon={Handshake} label={tx({ ko: "진행 중 거래", en: "Active deals" })} value={summary.activeDeals} />
        <Shortcut href="/app/products" icon={Package} label={tx({ ko: "등록 제품", en: "Products" })} value={summary.products} />
        <Shortcut href="/app/buyers" icon={Search} label={tx({ ko: "추천 바이어", en: "Buyers" })} />
      </section>
    </div>
  );
}

function When({ a }: { a: ActionCard }) {
  const f = useFmt();
  const tx = useTx();
  if (!a.counterpart && !a.dueAt) return null;
  return (
    <p className="text-sm text-muted-foreground">
      {a.counterpart}{a.counterpart && a.dueAt ? " · " : ""}{a.dueAt ? (a.kind === "ANSWER_REQUEST" ? `${tx({ ko: "답변 기한", en: "Reply by" })} ${f.dt(a.dueAt)}` : f.dt(a.dueAt)) : ""}
    </p>
  );
}

function NextStep({ a }: { a: ActionCard }) {
  const tx = useTx();
  return (
    <Card className="border-primary/30 bg-primary-soft/40 p-6 sm:p-7" data-testid="home-next-step">
      <p className="text-sm font-semibold text-primary">{tx({ ko: "지금 할 일", en: "Do this now" })}</p>
      <h2 className="mt-1 text-[22px] font-semibold leading-snug tracking-tight">{tx(a.title)}</h2>
      <div className="mt-1"><When a={a} /></div>
      <p className="mt-2 text-[15px] text-foreground/80">{tx(a.detail)}</p>
      <Button size="lg" className="mt-5 w-full sm:w-auto" asChild><Link href={a.href}>{tx(a.cta)}<ArrowRight /></Link></Button>
    </Card>
  );
}

function ActionRow({ a }: { a: ActionCard }) {
  const tx = useTx();
  return (
    <Link href={a.href} className="flex items-center gap-4 px-5 py-4 hover:bg-muted/50">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium">{tx(a.title)}</p>
        <When a={a} />
      </div>
      <span className="shrink-0 text-sm font-medium text-accent">{tx(a.cta)}</span>
    </Link>
  );
}

function Shortcut({ href, icon: Icon, label, value }: { href: string; icon: React.ComponentType<{ className?: string }>; label: string; value?: number }) {
  return (
    <Link href={href} className="rounded-lg border bg-card p-4 hover:bg-muted/50">
      <Icon className="size-5 text-muted-foreground" aria-hidden />
      <p className="mt-2 text-sm text-muted-foreground">{label}</p>
      {value !== undefined && <p className="text-xl font-semibold tabular-nums">{value}</p>}
    </Link>
  );
}
