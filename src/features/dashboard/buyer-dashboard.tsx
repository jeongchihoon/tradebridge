"use client";
import Link from "next/link";
import { CalendarClock, Gift, Handshake, Heart, Inbox } from "lucide-react";
import { useOp, useTx } from "@/components/providers/app-providers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { DemoBadge, MatchReasons, MeetingStatusBadge, PageHeader, ProductImage, ScorePill, StatCard, useFmt } from "@/components/shared";
import { PENDING_RESPONSE, UPCOMING } from "@/features/meetings/state-machine";
import { GettingStarted } from "@/features/help/getting-started";
import { REWARD_STATUS_LABELS } from "@/config/catalog";

export function BuyerDashboard() {
  const tx = useTx();
  const f = useFmt();
  const recs = useOp("matches.companies");
  const companies = useOp("companies.list");
  const products = useOp("products.list", {});
  const favs = useOp("favorites.list");
  const meetings = useOp("meetings.list");
  const deals = useOp("deals.list");
  const rewards = useOp("rewards.list");
  const cName = (id: string) => companies.data?.find((c) => c.id === id)?.brandName ?? "…";
  const ms = meetings.data ?? [];
  const received = ms.filter((m) => PENDING_RESPONSE.includes(m.status) && (m.proposals.at(-1)?.proposedBy ?? m.requestedBy) === "EXPORTER");
  const upcoming = ms.filter((m) => UPCOMING.includes(m.status));
  const newest = (products.data ?? []).slice(0, 4);
  const favProducts = (products.data ?? []).filter((p) => favs.data?.some((x) => x.productId === p.id));
  const pendingReward = (rewards.data ?? []).filter((r) => ["ELIGIBLE", "APPROVED", "PENDING_ATTENDANCE"].includes(r.status)).reduce((a, r) => a + r.amount, 0);

  return (
    <div>
      <PageHeader title={tx({ ko: "홈", en: "Home" })} description={tx({ ko: "답해야 할 미팅 요청과 다가오는 일정을 한눈에 봅니다.", en: "Meeting requests to answer and what's coming up." })}
        actions={<Button asChild><Link href="/app/marketplace">{tx({ ko: "제품 탐색", en: "Browse products" })}</Link></Button>} />
      <GettingStarted />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label={tx({ ko: "받은 미팅 요청", en: "Requests to answer" })} value={meetings.data ? received.length : "–"} icon={Inbox} />
        <StatCard label={tx({ ko: "예정 미팅", en: "Upcoming meetings" })} value={meetings.data ? upcoming.length : "–"} icon={CalendarClock} />
        <StatCard label={tx({ ko: "관심 제품", en: "Saved products" })} value={favs.data?.length ?? "–"} icon={Heart} />
        <StatCard label={tx({ ko: "진행 중 거래", en: "Active deals" })} value={deals.data ? deals.data.filter((d) => d.stage !== "CLOSED").length : "–"} icon={Handshake} />
        <StatCard label={tx({ ko: "지급 예정 보상", en: "Pending rewards" })} value={rewards.data ? f.money(pendingReward, "USD") : "–"} icon={Gift} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>{tx({ ko: "추천 한국 브랜드", en: "Recommended Korean brands" })}</CardTitle></CardHeader>
          <CardContent className="divide-y p-0">
            {(recs.data ?? []).slice(0, 5).map((r) => (
              <Link key={r.companyId} href={`/app/marketplace?company=${r.companyId}`} className="flex items-start gap-4 px-5 py-3 hover:bg-muted/50">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-medium">{cName(r.companyId)}<DemoBadge /></p>
                  <div className="mt-2"><MatchReasons reasons={r.reasons.filter((x) => x.kind !== "missing")} limit={3} /></div>
                </div>
                <ScorePill score={r.score} eligible={r.eligible} coverage={r.coverage} />
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{tx({ ko: "받은 미팅 요청 · 예정 미팅", en: "Requests & upcoming" })}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {[...received, ...upcoming].slice(0, 6).map((m) => (
              <Link key={m.id} href={`/app/meetings/${m.id}`} className="flex items-center justify-between gap-2 text-sm hover:underline">
                <span className="truncate">{cName(m.companyId)}<span className="block text-xs text-muted-foreground">{f.dt(m.scheduledAt ?? m.proposals.at(-1)?.startsAt)}</span></span>
                <MeetingStatusBadge status={m.status} />
              </Link>
            ))}
            {received.length + upcoming.length === 0 && <p className="text-sm text-muted-foreground">-</p>}
          </CardContent>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>{tx({ ko: "신규 등록 제품", en: "New products" })}</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {newest.map((p) => (
              <Link key={p.id} href={`/app/marketplace/${p.id}`} className="overflow-hidden rounded-md border hover:shadow-sm">
                <ProductImage src={p.images[0]?.url} alt={p.nameEn} className="aspect-[4/3] w-full" />
                <div className="p-2"><p className="truncate text-xs text-muted-foreground">{p.brand}</p><p className="truncate text-sm font-medium">{p.nameEn}</p></div>
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{tx({ ko: "관심 제품 · 보상 내역", en: "Saved & rewards" })}</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {favProducts.slice(0, 4).map((p) => <Link key={p.id} href={`/app/marketplace/${p.id}`} className="block truncate hover:underline">♥ {p.nameEn}</Link>)}
            <div className="border-t pt-3">
              {(rewards.data ?? []).slice(0, 4).map((r) => <p key={r.id} className="flex justify-between text-xs"><span>{f.money(r.amount, r.currency)}</span><span className="text-muted-foreground">{tx(REWARD_STATUS_LABELS[r.status])}</span></p>)}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
