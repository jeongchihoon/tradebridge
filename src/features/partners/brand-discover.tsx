"use client";
/** Buyer: discover Korean brands. "AI picks" ranks brands against the buyer's sourcing conditions; "All" lists every approved brand. */
import * as React from "react";
import Link from "next/link";
import { Package } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { EmptyState, ErrorState, LoadingRows, PageHeader, SearchInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/primitives";
import { CATEGORY_LABELS } from "@/config/catalog";
import { MeetingRequestDialog } from "@/features/meetings/request-dialog";
import { track } from "@/lib/analytics";
import type { ProductCategory } from "@/types/domain";
import { DiscoverTabs } from "./discover-tabs";
import { PartnerCard } from "./partner-card";
import { SavePartnerButton } from "./save-button";

export function BrandDiscoverView() {
  const tx = useTx();
  const { actor } = useSession();
  const [tab, setTab] = React.useState<"ai" | "all">("ai");
  const [q, setQ] = React.useState("");
  const [category, setCategory] = React.useState<"" | ProductCategory>("");
  const companies = useOp("companies.list");
  const matches = useOp("matches.companies");
  const products = useOp("products.list", {});
  const byMatch = new Map((matches.data ?? []).map((m) => [m.companyId, m]));
  const counts = new Map<string, number>();
  for (const p of products.data ?? []) if (p.isPublic) counts.set(p.companyId, (counts.get(p.companyId) ?? 0) + 1);
  const approved = (companies.data ?? []).filter((c) => c.approvalStatus === "APPROVED");
  const base = tab === "ai" ? approved.filter((c) => byMatch.get(c.id)?.eligible).sort((a, b) => (byMatch.get(b.id)?.score ?? 0) - (byMatch.get(a.id)?.score ?? 0)) : [...approved].sort((a, b) => a.brandName.localeCompare(b.brandName));
  const list = base.filter((c) => (!q || `${c.brandName} ${c.nameEn} ${c.description}`.toLowerCase().includes(q.toLowerCase())) && (!category || c.productCategories.includes(category)));
  const loading = companies.isLoading || (tab === "ai" && matches.isLoading);
  const changeTab = (t: "ai" | "all") => { setTab(t); track("discover_tab_changed", { tab: t, side: "BUYER" }); };

  return (
    <div>
      <PageHeader title={tx({ ko: "브랜드 탐색", en: "Discover brands", ja: "ブランド探索" })} actions={<Button variant="outline" asChild><Link href="/app/marketplace"><Package />{tx({ ko: "제품으로 보기", en: "Browse products", ja: "製品で見る" })}</Link></Button>} />
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <DiscoverTabs tab={tab} onChange={changeTab} />
        <div className="flex flex-1 flex-col gap-2 sm:flex-row md:justify-end">
          <div className="sm:w-64"><SearchInput value={q} onChange={setQ} placeholder={tx({ ko: "브랜드 검색", en: "Search brands", ja: "ブランド検索" })} /></div>
          <Select aria-label={tx({ ko: "제품 종류", en: "Category", ja: "カテゴリー" })} className="sm:w-48" value={category} onChange={(e) => setCategory(e.target.value as ProductCategory | "")}>
            <option value="">{tx({ ko: "모든 제품 종류", en: "All categories", ja: "すべてのカテゴリー" })}</option>
            {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((c) => <option key={c} value={c}>{tx(CATEGORY_LABELS[c])}</option>)}
          </Select>
        </div>
      </div>
      {tab === "ai" && <p className="mb-4 text-sm text-muted-foreground">{tx({ ko: "소싱 조건(제품 종류·가격·MOQ·인증·국가)과 맞는 브랜드를 보여줍니다. 조건은 '소싱 조건'에서 바꿀 수 있습니다.", en: "Brands that fit your sourcing preferences (category, price, MOQ, certifications, country). Change them in Sourcing Preferences.", ja: "仕入れ条件（カテゴリー・価格・MOQ・認証・国）に合うブランドを表示します。条件は「仕入れ条件」で変更できます。" })}</p>}
      {loading ? <LoadingRows rows={5} /> : companies.error ? <ErrorState error={companies.error} onRetry={() => companies.refetch()} /> : !list.length ? (
        <EmptyState title={tx({ ko: "조건에 맞는 브랜드가 없습니다", en: "No brands match", ja: "条件に合うブランドはありません" })}
          description={tab === "ai" ? tx({ ko: "'전체' 탭에서 모든 브랜드를 볼 수 있습니다.", en: "See every brand in the 'All' tab.", ja: "「すべて」タブで全ブランドを見られます。" }) : tx({ ko: "검색어나 제품 종류를 바꿔 보세요.", en: "Try another search or category.", ja: "検索語やカテゴリーを変えてみてください。" })} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="discover-list">
          {list.map((c) => {
            const m = byMatch.get(c.id);
            const n = counts.get(c.id) ?? 0;
            return <PartnerCard key={c.id} testId="discover-item" name={c.brandName} meta={`${c.nameEn} · ${tx({ ko: `공개 제품 ${n}개`, en: `${n} public products`, ja: `公開製品 ${n}件` })}`}
              tags={c.productCategories.map((k) => tx(CATEGORY_LABELS[k]))} reasons={tab === "ai" ? m?.reasons.filter((r) => r.kind === "match") : undefined}
              actions={<><SavePartnerButton kind="COMPANY" targetId={c.id} name={c.brandName} />{actor?.buyerId && <MeetingRequestDialog companyId={c.id} buyerId={actor.buyerId} counterpartName={c.brandName} trigger={<Button size="sm" onClick={() => track("meeting_request_opened", { side: "BUYER" })}>{tx({ ko: "미팅 요청", en: "Request meeting", ja: "商談をリクエスト" })}</Button>} />}</>} />;
          })}
        </ul>
      )}
    </div>
  );
}
