"use client";


import * as React from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { DemoBadge, EmptyState, ErrorState, LoadingRows, RawImg } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger, SheetContent } from "@/components/ui/overlay";
import { Input, Select } from "@/components/ui/primitives";
import { CATEGORY_LABELS, CERTIFICATIONS } from "@/config/catalog";
import { MeetingRequestDialog } from "@/features/meetings/request-dialog";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import type { Company, MatchReason, Product, ProductCategory } from "@/types/domain";
import { Initial } from "@/features/onboarding/kit";
import { ReasonList } from "./buyer-explorer";
import { BrandProfileCard, NoPhoto, ProductTile } from "./profile-cards";
import { SavePartnerButton } from "./save-button";

type Sort = "recommended" | "name" | "products";

/**
 * Brand discovery for buyers, built like a catalog: the brand's own product photos first, then the trade facts.
 * Only approved brands and their public products are shown; nothing is generated.
 */
export function BrandExplorer({ onPrepareMeeting }: { onPrepareMeeting?: (companyId: string) => void }) {
  const tx = useTx();
  const { actor } = useSession();
  const [tab, setTab] = React.useState<"ai" | "all">("ai");
  const [q, setQ] = React.useState("");
  const [category, setCategory] = React.useState<"" | ProductCategory>("");
  const [cert, setCert] = React.useState("");
  const [sort, setSort] = React.useState<Sort>("recommended");
  const companies = useOp("companies.list");
  const matches = useOp("matches.companies");
  const products = useOp("products.list", {});
  const match = new Map((matches.data ?? []).map((m, i) => [m.companyId, { m, rank: i }]));
  const byCompany = new Map<string, Product[]>();
  for (const p of products.data ?? []) if (p.isPublic) byCompany.set(p.companyId, [...(byCompany.get(p.companyId) ?? []), p]);
  const approved = (companies.data ?? []).filter((c) => c.approvalStatus === "APPROVED");
  // "Picked for you" leaves out brands whose categories the buyer does not source, even when nothing else rules them out.
  const picked = (id: string) => { const m = match.get(id)?.m; return !!m?.eligible && !m.reasons.some((r) => r.code === "CATEGORY_MISMATCH"); };
  const aiCount = approved.filter((c) => picked(c.id)).length;
  const list = approved.filter((c) => {
    if (tab === "ai" && !picked(c.id)) return false;
    const ps = byCompany.get(c.id) ?? [];
    if (q && !`${c.brandName} ${c.nameEn} ${c.name} ${c.description} ${ps.map((p) => `${p.nameEn} ${p.name} ${p.keyIngredients.join(" ")}`).join(" ")}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (category && !c.productCategories.includes(category) && !ps.some((p) => p.category === category)) return false;
    if (cert && !c.certifications.includes(cert) && !ps.some((p) => p.certifications.includes(cert))) return false;
    return true;
  }).sort((a, b) => sort === "name" ? a.brandName.localeCompare(b.brandName) : sort === "products" ? (byCompany.get(b.id)?.length ?? 0) - (byCompany.get(a.id)?.length ?? 0) : (match.get(a.id)?.rank ?? 1e9) - (match.get(b.id)?.rank ?? 1e9));
  const loading = companies.isLoading || matches.isLoading || products.isLoading;
  const changeTab = (t: "ai" | "all") => { setTab(t); track("discover_tab_changed", { tab: t, side: "BUYER" }); };
  const cats = Object.keys(CATEGORY_LABELS) as ProductCategory[];

  return (
    <div>
      <div className="flex flex-col gap-4 border-b pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 rounded-xl bg-muted p-1" role="tablist" aria-label={tx({ ko: "보기", en: "View", ja: "表示" })}>
          {([["ai", tx({ ko: "AI 맞춤 추천", en: "Picked for you", ja: "AIおすすめ" }), aiCount], ["all", tx({ ko: "전체 브랜드", en: "All brands", ja: "すべてのブランド" }), approved.length]] as const).map(([k, label, n]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => changeTab(k)} data-testid={`discover-tab-${k}`}
              className={cn("rounded-lg px-4 py-2 text-[15px]", tab === k ? "bg-card font-semibold text-obsidian shadow-xs" : "text-muted-foreground hover:text-foreground")}>
              {label}<span className="ml-1.5 tabular-nums text-subtle-foreground">{loading ? "" : n}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-1 flex-wrap items-center gap-2 lg:justify-end">
          <label className="relative min-w-[220px] flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input className="h-10 pl-9" placeholder={tx({ ko: "브랜드, 제품, 성분 검색", en: "Search brands, products, ingredients", ja: "ブランド・製品・成分で検索" })} value={q} onChange={(e) => setQ(e.target.value)} aria-label={tx({ ko: "브랜드 검색", en: "Search brands", ja: "ブランド検索" })} />
          </label>
          <Select className="h-10 w-auto" aria-label={tx({ ko: "인증", en: "Certification", ja: "認証" })} value={cert} onChange={(e) => setCert(e.target.value)}>
            <option value="">{tx({ ko: "모든 인증", en: "Any certification", ja: "すべての認証" })}</option>
            {CERTIFICATIONS.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select className="h-10 w-auto" aria-label={tx({ ko: "정렬", en: "Sort", ja: "並び順" })} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="recommended">{tx({ ko: "추천 순", en: "Best fit first", ja: "おすすめ順" })}</option>
            <option value="products">{tx({ ko: "제품 많은 순", en: "Most products", ja: "製品数順" })}</option>
            <option value="name">{tx({ ko: "이름 순", en: "Name", ja: "名前順" })}</option>
          </Select>
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto py-4" role="group" aria-label={tx({ ko: "제품 종류", en: "Category", ja: "カテゴリー" })}>
        {(["", ...cats] as const).map((c) => (
          <button key={c || "all"} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}
            className={cn("shrink-0 rounded-full border px-4 py-2 text-[14px]", category === c ? "border-obsidian bg-obsidian font-medium text-white" : "bg-card hover:bg-muted")}>
            {c ? tx(CATEGORY_LABELS[c]) : tx({ ko: "전체", en: "All", ja: "すべて" })}
          </button>
        ))}
      </div>
      <p className="text-[14px] text-muted-foreground">
        {tab === "ai"
          ? tx({ ko: "구매 조건(제품 종류·가격·MOQ·인증·국가)과 브랜드가 등록한 정보를 비교해 맞는 곳을 먼저 보여줍니다.", en: "Brands whose registered products fit your sourcing terms (category, price, MOQ, certifications, country) come first.", ja: "仕入れ条件（カテゴリー・価格・MOQ・認証・国）とブランドの登録情報を比べ、合うブランドを先に表示します。" })
          : tx({ ko: "운영팀 확인을 마친 모든 브랜드입니다.", en: "Every brand our team has reviewed.", ja: "運営チームの確認を終えたすべてのブランドです。" })}
      </p>
      <div className="mt-5">
        {loading ? <LoadingRows rows={4} /> : companies.error ? <ErrorState error={companies.error} onRetry={() => companies.refetch()} /> : approved.length === 0 ? (
          // No reviewed brand on the platform yet (e.g. right after launch): say so plainly instead of "no match".
          <EmptyState title={tx({ ko: "브랜드를 확인하는 중입니다", en: "Brands are joining", ja: "ブランドを確認しています" })}
            description={tx({ ko: "운영팀이 확인한 브랜드만 보이며, 확인이 끝나는 대로 이 목록에 추가됩니다.", en: "Each brand appears here once our team has reviewed it.", ja: "運営チームが確認したブランドだけが、確認が終わりしだいここに表示されます。" })} />
        ) : list.length === 0 ? (
          <EmptyState title={tx({ ko: "조건에 맞는 브랜드가 없습니다", en: "No brands match", ja: "条件に合うブランドはありません" })}
            description={tab === "ai" ? tx({ ko: "'전체 브랜드'에서 직접 찾아보거나 구매 조건을 넓혀 보세요.", en: "Browse 'All brands', or widen your sourcing terms.", ja: "「すべてのブランド」から探すか、条件を広げてください。" }) : tx({ ko: "검색어나 필터를 바꿔 보세요.", en: "Try another search or filter.", ja: "検索語やフィルターを変えてみてください。" })}
            action={tab === "ai" ? <Button variant="outline" onClick={() => changeTab("all")}>{tx({ ko: "전체 브랜드 보기", en: "See all brands", ja: "すべて見る" })}</Button> : undefined} />
        ) : (
          <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" data-testid="discover-list">
            {list.map((c) => <BrandCard key={c.id} c={c} products={byCompany.get(c.id) ?? []} reasons={match.get(c.id)?.m.reasons ?? []} buyerId={actor?.buyerId ?? null} onPrepareMeeting={onPrepareMeeting} />)}
          </ul>
        )}
      </div>
    </div>
  );
}

function BrandCard({ c, products, reasons, buyerId, onPrepareMeeting }: { c: Company; products: Product[]; reasons: MatchReason[]; buyerId: string | null; onPrepareMeeting?: (id: string) => void }) {
  const tx = useTx();
  const lang = tx({ ko: "ko", en: "en", ja: "ja" });
  const withPhoto = products.filter((p) => p.images[0]?.url);
  const hero = c.coverUrl ?? withPhoto[0]?.images[0]?.url ?? null;
  const thumbs = (withPhoto.length ? withPhoto : products).slice(hero && !c.coverUrl ? 1 : 0, (hero && !c.coverUrl ? 1 : 0) + 3);
  return (
    <li className="group flex flex-col overflow-hidden rounded-2xl border bg-card transition-shadow hover:shadow-[0_24px_48px_-32px_rgba(24,24,24,0.32)]" data-testid="discover-item">
      <div className="relative aspect-[16/10] overflow-hidden">
        {hero ? (<RawImg src={hero} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" />) : <NoPhoto label={c.brandName} className="absolute inset-0" />}
        <div className="absolute left-3 top-3"><DemoBadge show={c.isDemo} /></div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-3">
          <Initial name={c.brandName} src={c.logoUrl} className="size-10 text-[15px]" />
          <div className="min-w-0">
            <h3 className="truncate text-[17px] font-semibold">{c.brandName}</h3>
            <p className="truncate text-[13px] text-muted-foreground">{lang === "ko" ? c.name : c.nameEn} · {c.productCategories.slice(0, 2).map((k) => tx(CATEGORY_LABELS[k])).join(", ")}</p>
          </div>
        </div>
        {thumbs.length > 0 && (
          <ul className="mt-4 grid grid-cols-3 gap-2">
            {thumbs.map((p) => (
              <li key={p.id} className="min-w-0">
                <div className="relative aspect-square overflow-hidden rounded-lg">{p.images[0]?.url ? (<RawImg src={p.images[0].url} alt="" className="absolute inset-0 size-full object-cover" />) : <NoPhoto category={p.category} className="absolute inset-0 [&_span:last-child]:hidden" />}</div>
                <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-muted-foreground">{lang === "ko" ? p.name : p.nameEn}</p>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[13px] text-subtle-foreground">{tx({ ko: `공개 제품 ${products.length}개`, en: `${products.length} public products`, ja: `公開製品 ${products.length}件` })}{c.certifications.length ? ` · ${c.certifications.slice(0, 3).join(", ")}` : ""}</p>
        {reasons.length > 0 && <ReasonList reasons={reasons} limit={2} className="mt-3" />}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
          <SavePartnerButton kind="COMPANY" targetId={c.id} name={c.brandName} />
          <BrandDetailSheet c={c} products={products} reasons={reasons} trigger={<Button variant="ghost" size="sm">{tx({ ko: "브랜드 보기", en: "View brand", ja: "ブランドを見る" })}</Button>} />
          <span className="ml-auto">
            {onPrepareMeeting
              ? <Button size="sm" variant="obsidian" onClick={() => { track("meeting_request_opened", { place: "setup", side: "BUYER" }); onPrepareMeeting(c.id); }} data-testid={`prepare-${c.id}`}>{tx({ ko: "미팅 준비", en: "Prepare meeting", ja: "商談を準備" })}<ArrowRight /></Button>
              : buyerId && <MeetingRequestDialog companyId={c.id} buyerId={buyerId} counterpartName={c.brandName} trigger={<Button size="sm" variant="obsidian" onClick={() => track("meeting_request_opened", { side: "BUYER" })}>{tx({ ko: "미팅 요청", en: "Request meeting", ja: "商談をリクエスト" })}</Button>} />}
          </span>
        </div>
      </div>
    </li>
  );
}

export function BrandDetailSheet({ c, products, reasons, trigger }: { c: Company; products: Product[]; reasons: MatchReason[]; trigger: React.ReactNode }) {
  const tx = useTx();
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <SheetContent title={c.brandName} className="max-w-[720px]">
        <div className="space-y-6 p-6">
          <BrandProfileCard c={c} />
          {reasons.length > 0 && <section className="rounded-xl bg-background p-4"><p className="mb-2 text-[14px] font-semibold">{tx({ ko: "추천 근거", en: "Why it fits", ja: "推薦の根拠" })}</p><ReasonList reasons={reasons} limit={6} /></section>}
          <section>
            <h3 className="mb-3 text-[16px] font-semibold">{tx({ ko: "공개 제품", en: "Products", ja: "公開製品" })}</h3>
            {products.length ? (
              <div className="grid gap-4 sm:grid-cols-2">{products.map((p) => <Link key={p.id} href={`/app/marketplace/${p.id}`} className="block rounded-2xl focus-visible:outline-2"><ProductTile p={p} /></Link>)}</div>
            ) : <p className="text-[14px] text-muted-foreground">{tx({ ko: "아직 공개한 제품이 없습니다.", en: "No public products yet.", ja: "公開製品はまだありません。" })}</p>}
          </section>
        </div>
      </SheetContent>
    </Dialog>
  );
}
