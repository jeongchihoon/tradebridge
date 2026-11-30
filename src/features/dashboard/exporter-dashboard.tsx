"use client";
import Link from "next/link";
import { CalendarClock, Handshake, Inbox, Package, Users } from "lucide-react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { DemoBadge, EmptyState, MatchReasons, MeetingStatusBadge, PageHeader, ScorePill, StatCard, useFmt } from "@/components/shared";
import { countryName } from "@/config/catalog";
import { PENDING_RESPONSE, UPCOMING } from "@/features/meetings/state-machine";
import { GettingStarted } from "@/features/help/getting-started";
import { DealStageChart } from "./deal-chart";

export function ExporterDashboard() {
  const tx = useTx();
  const f = useFmt();
  const { actor } = useSession();
  const products = useOp("products.list", { companyId: actor!.companyId! });
  const recs = useOp("matches.buyers", {});
  const meetings = useOp("meetings.list");
  const deals = useOp("deals.list");
  const tasks = useOp("tasks.list");
  const buyers = useOp("buyers.list");
  const toggleTask = useMutate("tasks.update", { silent: false });
  const buyerName = (id: string) => buyers.data?.find((b) => b.id === id)?.companyName ?? "…";

  const ms = meetings.data ?? [];
  const pending = ms.filter((m) => PENDING_RESPONSE.includes(m.status));
  const upcoming = ms.filter((m) => UPCOMING.includes(m.status)).sort((a, b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? ""));
  const activeDeals = (deals.data ?? []).filter((d) => d.stage !== "CLOSED");
  const goodRecs = (recs.data ?? []).filter((r) => r.eligible && r.score >= 60);
  const openTasks = (tasks.data ?? []).filter((t) => !t.done && t.ownerRole === "EXPORTER");
  const activity = ms.filter((m) => m.requestedBy === "BUYER" || m.status !== "REQUESTED").slice(0, 6);

  return (
    <div>
      <PageHeader title={tx({ ko: "홈", en: "Home" })} description={tx({ ko: "오늘 확인할 일과 잘 맞는 바이어를 보여드립니다.", en: "What needs your attention today and your best-matching buyers." })}
        actions={<><Button variant="outline" asChild><Link href="/app/products/new">{tx({ ko: "제품 등록", en: "Add product" })}</Link></Button><Button asChild><Link href="/app/buyers">{tx({ ko: "바이어 찾기", en: "Find buyers" })}</Link></Button></>} />
      <GettingStarted />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label={tx({ ko: "등록 제품", en: "Products" })} value={products.data?.length ?? "–"} icon={Package} />
        <StatCard label={tx({ ko: "잘 맞는 바이어", en: "Well-matched buyers" })} value={recs.data ? goodRecs.length : "–"} icon={Users} />
        <StatCard label={tx({ ko: "답변 기다리는 미팅", en: "Awaiting reply" })} value={meetings.data ? pending.length : "–"} icon={Inbox} hint={tx({ ko: `전체 ${ms.length}건`, en: `${ms.length} total` })} />
        <StatCard label={tx({ ko: "예정 미팅", en: "Upcoming meetings" })} value={meetings.data ? upcoming.length : "–"} icon={CalendarClock} />
        <StatCard label={tx({ ko: "진행 중 거래", en: "Active deals" })} value={deals.data ? activeDeals.length : "–"} icon={Handshake} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between"><CardTitle>{tx({ ko: "우리 제품과 잘 맞는 바이어", en: "Buyers that fit your products" })}</CardTitle><Link href="/app/buyers" className="text-xs text-accent hover:underline">{tx({ ko: "전체 보기", en: "View all" })}</Link></CardHeader>
          <CardContent className="divide-y p-0">
            {(recs.data ?? []).slice(0, 5).map((r) => {
              const b = buyers.data?.find((x) => x.id === r.buyerId);
              if (!b) return null;
              return (
                <Link key={r.buyerId} href={`/app/buyers/${b.id}`} className="flex items-start gap-4 px-5 py-3 hover:bg-muted/50">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-medium">{b.companyName}<DemoBadge show={b.isDemo} /></p>
                    <p className="text-xs text-muted-foreground">{countryName(b.country, f.locale as "ko" | "en")} · {b.buyerType}</p>
                    <div className="mt-2"><MatchReasons reasons={r.reasons.filter((x) => x.kind !== "missing")} limit={3} /></div>
                  </div>
                  <ScorePill score={r.score} eligible={r.eligible} coverage={r.coverage} />
                </Link>
              );
            })}
            {recs.data?.length === 0 && <div className="p-5"><EmptyState /></div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{tx({ ko: "할 일", en: "To-do" })}</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {openTasks.length === 0 && <p className="text-sm text-muted-foreground">{tx({ ko: "남은 업무가 없습니다.", en: "No open tasks." })}</p>}
            {openTasks.slice(0, 7).map((t) => (
              <label key={t.id} className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" onChange={() => toggleTask.mutate({ id: t.id, done: true })} />
                <span className="flex-1">{t.title}<span className="block text-xs text-muted-foreground">{buyerName(t.buyerId)}{t.dueDate ? ` · ${f.d(t.dueDate)}` : ""}</span></span>
              </label>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>{tx({ ko: "예정된 미팅", en: "Upcoming meetings" })}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {upcoming.length === 0 && <p className="text-sm text-muted-foreground">{tx({ ko: "예정된 미팅이 없습니다.", en: "No upcoming meetings." })}</p>}
            {upcoming.slice(0, 5).map((m) => (
              <Link key={m.id} href={`/app/meetings/${m.id}`} className="flex items-center justify-between gap-2 text-sm hover:underline">
                <span className="truncate">{buyerName(m.buyerId)}<span className="block text-xs text-muted-foreground">{f.dt(m.scheduledAt)}</span></span>
                <MeetingStatusBadge status={m.status} />
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{tx({ ko: "최근 바이어 소식", en: "Recent buyer activity" })}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {activity.map((m) => (
              <Link key={m.id} href={`/app/meetings/${m.id}`} className="flex items-center justify-between gap-2 text-sm hover:underline">
                <span className="truncate">{buyerName(m.buyerId)}<span className="block text-xs text-muted-foreground">{f.dt(m.updatedAt)}</span></span>
                <MeetingStatusBadge status={m.status} />
              </Link>
            ))}
            {activity.length === 0 && <p className="text-sm text-muted-foreground">-</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{tx({ ko: "거래 단계별 현황", en: "Deals by stage" })}</CardTitle></CardHeader>
          <CardContent>{deals.data && <DealStageChart deals={deals.data} />}</CardContent>
        </Card>
      </div>
    </div>
  );
}
