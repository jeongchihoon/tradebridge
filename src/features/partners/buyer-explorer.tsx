"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, CircleCheck, Search, SlidersHorizontal } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { reasonLabelFor } from "@/features/matching/viewer-labels";
import { DemoBadge, EmptyState, LoadingRows } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger, SheetContent } from "@/components/ui/overlay";
import { Input, Select } from "@/components/ui/primitives";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, CHANNEL_LABELS, COUNTRIES } from "@/config/catalog";
import type { MatchResult } from "@/features/matching/engine";
import { MeetingRequestDialog } from "@/features/meetings/request-dialog";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import type { Buyer, BuyerType, Channel, MatchReason, ProductCategory } from "@/types/domain";
import { Initial } from "@/features/onboarding/kit";
import { BuyerBadges, BuyerProfileCard, Chips } from "./profile-cards";
import { SavePartnerButton } from "./save-button";

type Tx = ReturnType<typeof useTx>;
type Sort = "recommended" | "name" | "newest";

/** Reasons split into "fits" and "to confirm" so a recommendation never reads as a promise. */
export function ReasonList({ reasons, limit = 4, className }: { reasons: MatchReason[]; limit?: number; className?: string }) {
  const tx = useTx();
  const { actor } = useSession();
  const label = (r: MatchReason) => tx(reasonLabelFor(r.label, actor?.role));
  const fits = reasons.filter((r) => r.kind === "match").slice(0, limit);
  const check = reasons.filter((r) => r.kind !== "match").slice(0, Math.max(1, limit - fits.length));
  if (!fits.length && !check.length) return null;
  return (
    <ul className={cn("space-y-1.5 text-[14px] leading-snug", className)}>
      {fits.map((r) => <li key={r.code} className="flex gap-2"><CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /><span>{label(r)}</span></li>)}
      {check.map((r) => <li key={r.code} className="flex gap-2 text-muted-foreground"><CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden /><span>{label(r)}</span></li>)}
    </ul>
  );
}

/**
 * Buyer discovery for brands: AI picks or every partner buyer, search, filters, sort, save, details, meeting.
 * In the setup (`onPrepareMeeting`) the meeting button moves to the meeting step; elsewhere it opens the request form.
 */
export function BuyerExplorer({ companyId, onPrepareMeeting, compactHeader }: { companyId: string; onPrepareMeeting?: (buyerId: string) => void; compactHeader?: React.ReactNode }) {
  const tx = useTx();
  const lang = tx({ ko: "ko", en: "en", ja: "ja" });
  const [tab, setTab] = React.useState<"ai" | "all">("ai");
  const [q, setQ] = React.useState("");
  const [country, setCountry] = React.useState("");
  const [type, setType] = React.useState<"" | BuyerType>("");
  const [channel, setChannel] = React.useState<"" | Channel>("");
  const [category, setCategory] = React.useState<"" | ProductCategory>("");
  const [productId, setProductId] = React.useState("");
  const [onlyOpen, setOnlyOpen] = React.useState(true);
  const [onlyVerified, setOnlyVerified] = React.useState(false);
  const [sort, setSort] = React.useState<Sort>("recommended");
  const [showFilters, setShowFilters] = React.useState(false);
  const products = useOp("products.list", { companyId });
  const buyers = useOp("buyers.list");
  const recs = useOp("matches.buyers", productId ? { productId } : { companyId });
  const match = new Map((recs.data ?? []).map((r, i) => [r.buyerId, { r, rank: i }]));
  const all = (buyers.data ?? []).filter((b) => b.approvalStatus === "APPROVED");
  const aiCount = all.filter((b) => match.get(b.id)?.r.eligible).length;
  const list = all.filter((b) => {
    if (tab === "ai" && !match.get(b.id)?.r.eligible) return false;
    if (q && !`${b.companyName} ${b.description} ${b.sourcingPurpose} ${b.brandsCarried.join(" ")}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (country && b.country !== country && !b.distributionCountries.includes(country)) return false;
    if (type && b.buyerType !== type) return false;
    if (channel && !b.channels.includes(channel)) return false;
    if (category && !b.preferredCategories.includes(category)) return false;
    if (onlyOpen && !b.acceptingMeetings) return false;
    if (onlyVerified && b.verificationStatus !== "VERIFIED") return false;
    return true;
  }).sort((a, b) => sort === "name" ? a.companyName.localeCompare(b.companyName) : sort === "newest" ? b.createdAt.localeCompare(a.createdAt) : (match.get(a.id)?.rank ?? 1e9) - (match.get(b.id)?.rank ?? 1e9));
  const activeFilters = [country, type, channel, category, productId].filter(Boolean).length + (onlyVerified ? 1 : 0);
  const loading = buyers.isLoading || recs.isLoading;
  const changeTab = (t: "ai" | "all") => { setTab(t); track("discover_tab_changed", { tab: t, side: "EXPORTER" }); };
  const opt = <T extends string>(labels: Record<T, { ko: string; en: string }>) => (Object.keys(labels) as T[]).map((k) => <option key={k} value={k}>{tx(labels[k])}</option>);

  return (
    <div>
      <div className="flex flex-col gap-4 border-b pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 rounded-xl bg-muted p-1" role="tablist" aria-label={tx({ ko: "보기", en: "View", ja: "表示" })}>
          {([["ai", tx({ ko: "AI 맞춤 추천", en: "AI picks", ja: "AIおすすめ" }), aiCount], ["all", tx({ ko: "전체 협력 바이어", en: "All partner buyers", ja: "すべてのバイヤー" }), all.length]] as const).map(([k, label, n]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => changeTab(k)} data-testid={`discover-tab-${k}`}
              className={cn("rounded-lg px-4 py-2 text-[15px]", tab === k ? "bg-card font-semibold text-obsidian shadow-xs" : "text-muted-foreground hover:text-foreground")}>
              {label}<span className="ml-1.5 tabular-nums text-subtle-foreground">{loading ? "" : n}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-1 flex-wrap items-center gap-2 lg:justify-end">
          <label className="relative min-w-[220px] flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input className="h-10 pl-9" placeholder={tx({ ko: "회사명, 취급 브랜드, 소싱 목적 검색", en: "Search name, brands carried, sourcing goals", ja: "会社名・取扱ブランド・仕入れ目的で検索" })} value={q} onChange={(e) => setQ(e.target.value)} aria-label={tx({ ko: "바이어 검색", en: "Search buyers", ja: "バイヤー検索" })} />
          </label>
          <Select className="h-10 w-auto" aria-label={tx({ ko: "정렬", en: "Sort", ja: "並び順" })} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="recommended">{tx({ ko: "추천 순", en: "Best fit first", ja: "おすすめ順" })}</option>
            <option value="name">{tx({ ko: "이름 순", en: "Name", ja: "名前順" })}</option>
            <option value="newest">{tx({ ko: "최근 등록 순", en: "Newest", ja: "新着順" })}</option>
          </Select>
          <Button variant={showFilters || activeFilters ? "secondary" : "outline"} className="h-10" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
            <SlidersHorizontal />{tx({ ko: "필터", en: "Filters", ja: "フィルター" })}{activeFilters ? <span className="rounded-full bg-obsidian px-1.5 text-[12px] text-white">{activeFilters}</span> : null}
          </Button>
        </div>
      </div>
      {showFilters && (
        <div className="grid gap-3 border-b py-4 sm:grid-cols-2 lg:grid-cols-6">
          <Select aria-label={tx({ ko: "추천 기준 제품", en: "Match on product", ja: "推薦の基準製品" })} value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">{tx({ ko: "추천 기준: 전체 제품", en: "Match on: all products", ja: "推薦基準：全製品" })}</option>
            {(products.data ?? []).map((p) => <option key={p.id} value={p.id}>{lang === "ko" ? p.name : p.nameEn}</option>)}
          </Select>
          <Select aria-label={tx({ ko: "국가", en: "Country", ja: "国" })} value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="">{tx({ ko: "모든 국가", en: "All countries", ja: "すべての国" })}</option>
            {[...new Set((buyers.data ?? []).map((b) => b.country))].filter((k) => k !== "KR").map((k) => ({ k, n: tx(COUNTRIES[k] ?? { ko: k, en: k }) })).sort((a, b) => a.n.localeCompare(b.n)).map(({ k, n }) => <option key={k} value={k}>{n}</option>)}
          </Select>
          <Select aria-label={tx({ ko: "바이어 유형", en: "Buyer type", ja: "バイヤーのタイプ" })} value={type} onChange={(e) => setType(e.target.value as BuyerType)}><option value="">{tx({ ko: "모든 유형", en: "All types", ja: "すべてのタイプ" })}</option>{opt(BUYER_TYPE_LABELS)}</Select>
          <Select aria-label={tx({ ko: "유통 채널", en: "Channel", ja: "流通チャネル" })} value={channel} onChange={(e) => setChannel(e.target.value as Channel)}><option value="">{tx({ ko: "모든 채널", en: "All channels", ja: "すべてのチャネル" })}</option>{opt(CHANNEL_LABELS)}</Select>
          <Select aria-label={tx({ ko: "찾는 제품", en: "Category", ja: "カテゴリー" })} value={category} onChange={(e) => setCategory(e.target.value as ProductCategory)}><option value="">{tx({ ko: "모든 제품군", en: "All categories", ja: "すべてのカテゴリー" })}</option>{opt(CATEGORY_LABELS)}</Select>
          <div className="flex flex-col justify-center gap-1.5 text-[14px]">
            <label className="flex items-center gap-2"><input type="checkbox" className="size-4" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} />{tx({ ko: "미팅 받는 곳만", en: "Taking meetings", ja: "商談受付中のみ" })}</label>
            <label className="flex items-center gap-2"><input type="checkbox" className="size-4" checked={onlyVerified} onChange={(e) => setOnlyVerified(e.target.checked)} />{tx({ ko: "기업 확인 완료만", en: "Verified only", ja: "確認済みのみ" })}</label>
          </div>
        </div>
      )}
      {compactHeader}
      <p className="mt-4 text-[14px] text-muted-foreground">
        {tab === "ai"
          ? tx({ ko: "입력한 국가·채널·제품 조건과 바이어가 등록한 정보를 비교해 맞는 곳을 먼저 보여줍니다. 점수나 성사 가능성이 아니라, 맞는 근거와 확인이 필요한 조건을 함께 보여줍니다.", en: "Buyers whose registered details fit your countries, channels and products come first, with the reasons and what still needs confirming.", ja: "入力した国・チャネル・製品と、バイヤーが登録した情報を比べて合う相手を先に表示します。スコアではなく、合う根拠と確認が必要な条件を示します。" })
          : tx({ ko: "추천과 상관없이 모든 협력 바이어를 직접 살펴보고 고를 수 있습니다.", en: "Browse every partner buyer and choose for yourself, recommended or not.", ja: "推薦に関係なく、すべてのバイヤーを見て自分で選べます。" })}
      </p>
      <div className="mt-5">
        {loading ? <LoadingRows rows={4} /> : all.length === 0 ? (
          // No reviewed partner buyer on the platform yet: say so plainly instead of "no match".
          <EmptyState title={tx({ ko: "협력 바이어를 확인하는 중입니다", en: "Buyers are joining", ja: "バイヤーを確認しています" })}
            description={tx({ ko: "운영팀이 확인한 바이어만 보이며, 확인이 끝나는 대로 이 목록에 추가됩니다.", en: "Each buyer appears here once our team has reviewed them.", ja: "運営チームが確認したバイヤーだけが、確認が終わりしだいここに表示されます。" })} />
        ) : list.length === 0 ? (
          <EmptyState title={tab === "ai" ? tx({ ko: "지금 조건에 맞는 바이어가 없습니다", en: "No buyers fit right now", ja: "現在条件に合うバイヤーはいません" }) : tx({ ko: "필터에 맞는 바이어가 없습니다", en: "No buyers match these filters", ja: "フィルターに合うバイヤーはいません" })}
            description={tab === "ai" ? tx({ ko: "'전체 협력 바이어'에서 직접 찾아보거나 조건을 넓혀 보세요.", en: "Browse 'All partner buyers', or widen your conditions.", ja: "「すべてのバイヤー」から探すか、条件を広げてください。" }) : undefined}
            action={tab === "ai" ? <Button variant="outline" onClick={() => changeTab("all")}>{tx({ ko: "전체 바이어 보기", en: "See all buyers", ja: "すべて見る" })}</Button> : undefined} />
        ) : (
          <div className="grid gap-4 xl:grid-cols-2" data-testid="buyer-cards">
            {list.map((b) => <BuyerCard key={b.id} b={b} m={match.get(b.id)?.r} companyId={companyId} productId={productId} onPrepareMeeting={onPrepareMeeting} />)}
          </div>
        )}
      </div>
    </div>
  );
}

function BuyerCard({ b, m, companyId, productId, onPrepareMeeting }: { b: Buyer; m?: MatchResult; companyId: string; productId: string; onPrepareMeeting?: (id: string) => void }) {
  const tx = useTx();
  const reasons = m ? [...m.hardFailures, ...m.reasons] : [];
  return (
    <article className="flex flex-col rounded-2xl border bg-card p-5 transition-shadow hover:shadow-[0_20px_40px_-28px_rgba(24,24,24,0.28)]" data-testid="discover-item">
      <div className="flex items-start gap-4">
        <Initial name={b.companyName} src={b.logoUrl} className="size-12 text-[18px]" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><h3 className="text-[17px] font-semibold leading-tight">{b.companyName}</h3><DemoBadge show={b.isDemo} /></div>
          <p className="mt-1 text-[14px] text-muted-foreground">{tx(COUNTRIES[b.country] ?? { ko: b.country, en: b.country })} · {tx(BUYER_TYPE_LABELS[b.buyerType])}</p>
          <BuyerBadges b={b} className="mt-2" />
        </div>
      </div>
      {(b.description || b.sourcingPurpose) && <p className="mt-4 line-clamp-2 text-[14px] leading-relaxed text-foreground/80">{b.sourcingPurpose || b.description}</p>}
      <dl className="mt-4 grid gap-3 text-[13px] sm:grid-cols-2">
        <div><dt className="mb-1.5 font-medium text-subtle-foreground">{tx({ ko: "유통 채널", en: "Channels", ja: "流通チャネル" })}</dt><dd><Chips items={b.channels.slice(0, 3).map((c) => tx(CHANNEL_LABELS[c]))} /></dd></div>
        <div><dt className="mb-1.5 font-medium text-subtle-foreground">{tx({ ko: "찾는 제품", en: "Looking for", ja: "探している製品" })}</dt><dd><Chips items={b.preferredCategories.slice(0, 3).map((c) => tx(CATEGORY_LABELS[c]))} /></dd></div>
      </dl>
      {reasons.length > 0 && (
        <div className="mt-4 rounded-xl bg-background p-4">
          <p className="mb-2 text-[13px] font-semibold">{tx({ ko: "추천 근거", en: "Why it fits", ja: "推薦の根拠" })}</p>
          <ReasonList reasons={reasons} limit={3} />
        </div>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
        <SavePartnerButton kind="BUYER" targetId={b.id} name={b.companyName} />
        <BuyerDetailSheet b={b} reasons={reasons} trigger={<Button variant="ghost" size="sm">{tx({ ko: "상세 보기", en: "Details", ja: "詳細" })}</Button>} />
        <span className="ml-auto">
          {onPrepareMeeting
            ? <Button size="sm" variant="obsidian" disabled={!b.acceptingMeetings} onClick={() => { track("meeting_request_opened", { place: "setup" }); onPrepareMeeting(b.id); }} data-testid={`prepare-${b.id}`}>{tx({ ko: "미팅 준비", en: "Prepare meeting", ja: "商談を準備" })}<ArrowRight /></Button>
            : <MeetingRequestDialog companyId={companyId} buyerId={b.id} counterpartName={b.companyName} defaultProductIds={productId ? [productId] : []}
                trigger={<Button size="sm" variant="obsidian" disabled={!b.acceptingMeetings} data-testid={`request-${b.id}`}>{tx({ ko: "미팅 요청", en: "Request meeting", ja: "商談をリクエスト" })}</Button>} />}
        </span>
      </div>
    </article>
  );
}

export function BuyerDetailSheet({ b, reasons, trigger }: { b: Buyer; reasons: MatchReason[]; trigger: React.ReactNode }) {
  const tx = useTx();
  const { actor } = useSession();
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <SheetContent title={b.companyName}>
        <div className="space-y-6 p-6">
          <BuyerProfileCard b={b} className="border-0 p-0" />
          {reasons.length > 0 && <section className="rounded-xl bg-background p-4"><p className="mb-2 text-[14px] font-semibold">{tx({ ko: "추천 근거", en: "Why it fits", ja: "推薦の根拠" })}</p><ReasonList reasons={reasons} limit={6} /></section>}
          <DetailFacts b={b} tx={tx} />
          {actor?.role === "EXPORTER" && <Button variant="outline" className="w-full" asChild><Link href={`/app/buyers/${b.id}`}>{tx({ ko: "바이어 상세 페이지 열기", en: "Open full profile", ja: "詳細ページを開く" })}</Link></Button>}
        </div>
      </SheetContent>
    </Dialog>
  );
}

function DetailFacts({ b, tx }: { b: Buyer; tx: Tx }) {
  const price = b.priceRange.min != null || b.priceRange.max != null ? `${b.priceRange.min ?? "—"} – ${b.priceRange.max ?? "—"} ${b.priceRange.currency}` : null;
  const moq = b.moqRange.min != null || b.moqRange.max != null ? `${b.moqRange.min ?? "—"} – ${b.moqRange.max ?? "—"}` : null;
  const rows: [string, string | null][] = [
    [tx({ ko: "희망 공급가", en: "Target unit price", ja: "希望単価" }), price],
    [tx({ ko: "희망 주문 수량", en: "Order size", ja: "希望注文数" }), moq],
    [tx({ ko: "필요 인증", en: "Required certifications", ja: "必要な認証" }), b.requiredCertifications.join(", ") || null],
    [tx({ ko: "미팅 언어 · 시간대", en: "Language · time zone", ja: "言語・タイムゾーン" }), `${b.language.toUpperCase()} · ${b.timezone}`],
  ];
  return (
    <dl className="divide-y rounded-xl border text-[14px]">
      {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-4 py-3"><dt className="text-muted-foreground">{k}</dt><dd className={cn("text-right font-medium", !v && "font-normal text-subtle-foreground")}>{v ?? tx({ ko: "미입력 · 미팅에서 확인", en: "Not given. Confirm in the meeting", ja: "未入力・商談で確認" })}</dd></div>)}
    </dl>
  );
}
