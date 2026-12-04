"use client";
/** Buyer home: brands that fit, requests to answer, upcoming meetings, saved brands, new products and profile status. */
import Link from "next/link";
import { Compass } from "lucide-react";
import { useOp, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { MeetingStatusBadge, PageHeader, useFmt } from "@/components/shared";
import { PENDING_RESPONSE, UPCOMING } from "@/features/meetings/state-machine";
import { REWARD_STATUS_LABELS } from "@/config/catalog";
import { Initial } from "@/features/onboarding/kit";
import { ProductTile } from "@/features/partners/profile-cards";
import { NewBrands, ProfileStatus, SavedList, Section } from "./home-parts";

export function BuyerDashboard() {
  const tx = useTx();
  const f = useFmt();
  const companies = useOp("companies.list");
  const products = useOp("products.list", {});
  const meetings = useOp("meetings.list");
  const rewards = useOp("rewards.list");
  const brand = (id: string) => companies.data?.find((c) => c.id === id);
  const ms = meetings.data ?? [];
  const received = ms.filter((m) => PENDING_RESPONSE.includes(m.status) && (m.proposals.at(-1)?.proposedBy ?? m.requestedBy) === "EXPORTER");
  const upcoming = ms.filter((m) => UPCOMING.includes(m.status) && !received.includes(m));
  const newest = [...(products.data ?? [])].filter((p) => p.isPublic).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);
  const rw = rewards.data ?? [];

  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader title={tx({ ko: "홈", en: "Home", ja: "ホーム" })}
        actions={<Button asChild variant="outline"><Link href="/app/discover"><Compass />{tx({ ko: "브랜드 탐색", en: "Discover brands", ja: "ブランド探索" })}</Link></Button>} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <Section title={tx({ ko: "답변할 미팅 요청 · 예정 미팅", en: "Requests to answer & upcoming meetings", ja: "回答待ちの依頼・予定の商談" })} count={received.length} href="/app/meetings" linkLabel={tx({ ko: "전체", en: "All", ja: "すべて" })}>
            {[...received, ...upcoming].length === 0 ? <p className="px-5 py-8 text-[15px] text-muted-foreground">{tx({ ko: "아직 받은 요청이 없습니다. 조건이 맞는 한국 브랜드가 미팅을 요청하면 여기에 표시됩니다.", en: "No requests yet. When a Korean brand that fits your needs requests a meeting, it appears here.", ja: "まだ依頼はありません。条件に合う韓国ブランドから商談の依頼が届くと、ここに表示されます。" })}</p> : (
              <ul className="divide-y" data-testid="home-meetings">
                {[...received, ...upcoming].slice(0, 6).map((m) => {
                  const c = brand(m.companyId);
                  return (
                    <li key={m.id}><Link href={`/app/meetings/${m.id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-muted/50">
                      <Initial name={c?.brandName ?? "·"} src={c?.logoUrl} className="size-10 rounded-lg text-[15px]" />
                      <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{c?.brandName ?? "…"}</span><span className="block truncate text-[13px] text-muted-foreground">{f.dt(m.scheduledAt ?? m.proposals.at(-1)?.startsAt)}</span></span>
                      <MeetingStatusBadge status={m.status} />
                    </Link></li>
                  );
                })}
              </ul>
            )}
          </Section>
          <NewBrands />
          <Section title={tx({ ko: "새로 등록된 제품", en: "Newly listed products", ja: "新着製品" })} href="/app/marketplace" linkLabel={tx({ ko: "제품으로 보기", en: "Browse products", ja: "製品で見る" })}>
            {newest.length === 0 ? <p className="px-5 py-8 text-[15px] text-muted-foreground">{tx({ ko: "아직 등록된 제품이 없습니다.", en: "No products yet.", ja: "製品はまだありません。" })}</p> : (
              <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
                {newest.map((p) => <Link key={p.id} href={`/app/marketplace/${p.id}`} className="block rounded-2xl focus-visible:outline-2"><ProductTile p={p} brandLogo={brand(p.companyId)?.logoUrl} imageClassName="aspect-square" /></Link>)}
              </div>
            )}
          </Section>
        </div>
        <div className="space-y-6">
          <ProfileStatus />
          <SavedList kind="COMPANY" />
          {rw.length > 0 && (
            <Section title={tx({ ko: "미팅 참여 보상", en: "Meeting rewards", ja: "商談参加の報酬" })} href="/app/rewards" linkLabel={tx({ ko: "전체", en: "All", ja: "すべて" })}>
              <ul className="divide-y">{rw.slice(0, 4).map((r) => <li key={r.id} className="flex justify-between px-5 py-3 text-[14px]"><span className="tabular-nums">{f.money(r.amount, r.currency)}</span><span className="text-muted-foreground">{tx(REWARD_STATUS_LABELS[r.status])}</span></li>)}</ul>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
