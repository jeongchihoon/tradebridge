"use client";
import * as React from "react";
import Link from "next/link";
import { LayoutGrid, List, ShieldCheck } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card, Input, Select, Table, Td, Th } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { DemoBadge, EmptyState, LoadingRows, MatchReasons, PageHeader, ScorePill, SearchInput, useFmt } from "@/components/shared";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, CHANNEL_LABELS, COUNTRIES, countryName } from "@/config/catalog";
import { MeetingRequestDialog } from "@/features/meetings/request-dialog";
import type { Buyer, BuyerType, Channel, ProductCategory } from "@/types/domain";
import type { MatchResult } from "@/features/matching/engine";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics";
import { DiscoverTabs } from "@/features/partners/discover-tabs";
import { SavePartnerButton } from "@/features/partners/save-button";

type Filters = { q: string; country: string; channel: "" | Channel; type: "" | BuyerType; category: "" | ProductCategory; maxPrice: string; moq: string; verified: boolean; available: boolean; productId: string };

export function BuyerSearchView() {
  const tx = useTx();
  const f = useFmt();
  const loc = f.locale as "ko" | "en";
  const { actor } = useSession();
  const [view, setView] = React.useState<"cards" | "table">("cards");
  const [tab, setTab] = React.useState<"ai" | "all">("ai");
  const [fl, setFl] = React.useState<Filters>({ q: "", country: "", channel: "", type: "", category: "", maxPrice: "", moq: "", verified: false, available: true, productId: "" });
  const products = useOp("products.list", { companyId: actor!.companyId! });
  const buyers = useOp("buyers.list");
  const recs = useOp("matches.buyers", { productId: fl.productId || undefined });
  const company = useOp("companies.get", { id: actor!.companyId! });
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setFl((p) => ({ ...p, [k]: v }));
  const byId = new Map((recs.data ?? []).map((r) => [r.buyerId, r]));

  const list = (buyers.data ?? []).filter((b) => {
    if (b.approvalStatus !== "APPROVED") return false;
    if (tab === "ai" && !byId.get(b.id)?.eligible) return false;
    if (fl.q && !`${b.companyName} ${b.description} ${b.sourcingPurpose}`.toLowerCase().includes(fl.q.toLowerCase())) return false;
    if (fl.country && b.country !== fl.country && !b.distributionCountries.includes(fl.country)) return false;
    if (fl.channel && !b.channels.includes(fl.channel)) return false;
    if (fl.type && b.buyerType !== fl.type) return false;
    if (fl.category && !b.preferredCategories.includes(fl.category)) return false;
    if (fl.maxPrice && b.priceRange.min != null && b.priceRange.min > Number(fl.maxPrice)) return false;
    if (fl.moq && b.moqRange.max != null && b.moqRange.max < Number(fl.moq)) return false;
    if (fl.verified && b.verificationStatus !== "VERIFIED") return false;
    if (fl.available && !b.acceptingMeetings) return false;
    return true;
  }).sort((a, b) => (byId.get(b.id)?.score ?? 0) - (byId.get(a.id)?.score ?? 0));

  return (
    <div>
      <PageHeader title={tx({ ko: "바이어 탐색", en: "Discover buyers" })}
        actions={<div className="flex rounded-md border bg-card p-0.5">
          <Button variant={view === "cards" ? "secondary" : "ghost"} size="sm" onClick={() => setView("cards")} aria-pressed={view === "cards"}><LayoutGrid />{tx({ ko: "카드", en: "Cards" })}</Button>
          <Button variant={view === "table" ? "secondary" : "ghost"} size="sm" onClick={() => setView("table")} aria-pressed={view === "table"}><List />{tx({ ko: "테이블", en: "Table" })}</Button>
        </div>} />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <DiscoverTabs tab={tab} onChange={(t) => { setTab(t); track("discover_tab_changed", { tab: t, side: "EXPORTER" }); }} />
        {tab === "ai" && <p className="text-sm text-muted-foreground">{tx({ ko: "필수 조건을 통과한 바이어만, 매칭 조건과 가까운 순서로 보여줍니다.", en: "Only buyers that pass the hard requirements, closest to your match criteria first." })}</p>}
      </div>
      <Card className="mb-4 p-3">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-6">
          <SearchInput value={fl.q} onChange={(v) => set("q", v)} placeholder={tx({ ko: "바이어명·소싱 목적", en: "Name or sourcing goal" })} />
          <Select aria-label="product" value={fl.productId} onChange={(e) => set("productId", e.target.value)}>
            <option value="">{tx({ ko: "매칭 기준: 전체 제품", en: "Match on: all products" })}</option>
            {(products.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.nameEn}</option>)}
          </Select>
          <Select aria-label="country" value={fl.country} onChange={(e) => set("country", e.target.value)}>
            <option value="">{tx({ ko: "국가 전체", en: "All countries" })}</option>
            {Object.entries(COUNTRIES).filter(([k]) => k !== "KR").map(([k, l]) => <option key={k} value={k}>{l[loc]}</option>)}
          </Select>
          <Select aria-label="channel" value={fl.channel} onChange={(e) => set("channel", e.target.value as Channel)}>
            <option value="">{tx({ ko: "유통채널 전체", en: "All channels" })}</option>
            {(Object.keys(CHANNEL_LABELS) as Channel[]).map((k) => <option key={k} value={k}>{CHANNEL_LABELS[k][loc]}</option>)}
          </Select>
          <Select aria-label="type" value={fl.type} onChange={(e) => set("type", e.target.value as BuyerType)}>
            <option value="">{tx({ ko: "기업 유형 전체", en: "All buyer types" })}</option>
            {(Object.keys(BUYER_TYPE_LABELS) as BuyerType[]).map((k) => <option key={k} value={k}>{BUYER_TYPE_LABELS[k][loc]}</option>)}
          </Select>
          <Select aria-label="category" value={fl.category} onChange={(e) => set("category", e.target.value as ProductCategory)}>
            <option value="">{tx({ ko: "소싱 제품군 전체", en: "All categories" })}</option>
            {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((k) => <option key={k} value={k}>{CATEGORY_LABELS[k][loc]}</option>)}
          </Select>
          <Input type="number" aria-label="price" placeholder={tx({ ko: "우리 공급가 (USD)", en: "Our unit price (USD)" })} value={fl.maxPrice} onChange={(e) => set("maxPrice", e.target.value)} />
          <Input type="number" aria-label="moq" placeholder={tx({ ko: "우리 MOQ", en: "Our MOQ" })} value={fl.moq} onChange={(e) => set("moq", e.target.value)} />
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={fl.verified} onChange={(e) => set("verified", e.target.checked)} />{tx({ ko: "검증된 바이어만", en: "Verified only" })}</label>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={fl.available} onChange={(e) => set("available", e.target.checked)} />{tx({ ko: "미팅 가능만", en: "Accepting meetings" })}</label>
        </div>
      </Card>
      {buyers.isLoading || recs.isLoading ? <LoadingRows /> : list.length === 0 ? <EmptyState title={tx({ ko: "조건에 맞는 바이어가 없습니다", en: "No buyers match these filters" })} /> : view === "cards" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="buyer-cards">
          {list.map((b) => <BuyerCard key={b.id} buyer={b} match={byId.get(b.id)} companyId={actor!.companyId!} productId={fl.productId} />)}
        </div>
      ) : (
        <Table>
          <thead><tr><Th>{tx({ ko: "바이어", en: "Buyer" })}</Th><Th>{tx({ ko: "국가", en: "Country" })}</Th><Th>{tx({ ko: "유형", en: "Type" })}</Th><Th>{tx({ ko: "희망가", en: "Price" })}</Th><Th>MOQ</Th><Th>{tx({ ko: "검증", en: "Verified" })}</Th><Th>{tx({ ko: "점수", en: "Score" })}</Th><Th></Th></tr></thead>
          <tbody>{list.map((b) => { const m = byId.get(b.id); return (
            <tr key={b.id}>
              <Td><Link href={`/app/buyers/${b.id}`} className="font-medium hover:underline">{b.companyName}</Link></Td>
              <Td>{countryName(b.country, loc)}</Td><Td>{BUYER_TYPE_LABELS[b.buyerType][loc]}</Td>
              <Td className="tabular-nums">{b.priceRange.min ?? "?"}–{b.priceRange.max ?? "?"} {b.priceRange.currency}</Td>
              <Td className="tabular-nums">{b.moqRange.min ?? "?"}–{b.moqRange.max ?? "?"}</Td>
              <Td>{b.verificationStatus === "VERIFIED" ? <Badge tone="success">✓</Badge> : <Badge tone="outline">{b.verificationStatus}</Badge>}</Td>
              <Td>{m && <ScorePill score={m.score} eligible={m.eligible} />}</Td>
              <Td><MeetingRequestDialog companyId={actor!.companyId!} buyerId={b.id} counterpartName={b.companyName} defaultProductIds={fl.productId ? [fl.productId] : []} trigger={<Button size="sm" variant="outline" disabled={!b.acceptingMeetings}>{tx({ ko: "미팅 요청", en: "Request" })}</Button>} /></Td>
            </tr>); })}</tbody>
        </Table>
      )}
      {company.data && <p className="mt-4 text-xs text-muted-foreground">{tx({ ko: "점수 기준: 제품군 30 · 국가 20 · 가격/MOQ 20 · 유통채널 15 · 응답 이력 10 · 인증 5 (관리자 설정에서 변경 가능). 정보가 없는 항목은 불일치가 아닌 '정보 없음'으로 표시됩니다.", en: "Weights: category 30 · country 20 · price/MOQ 20 · channel 15 · engagement 10 · certification 5 (admin-configurable). Missing data is shown as 'missing', not as a mismatch." })}</p>}
    </div>
  );
}

function BuyerCard({ buyer: b, match, companyId, productId }: { buyer: Buyer; match?: MatchResult; companyId: string; productId: string }) {
  const tx = useTx();
  const f = useFmt();
  const loc = f.locale as "ko" | "en";
  const rate = b.stats.requestsReceived > 0 ? Math.round((b.stats.responded / b.stats.requestsReceived) * 100) : null;
  return (
    <Card className={cn("flex flex-col p-4", match && !match.eligible && "opacity-75")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/app/buyers/${b.id}`} className="flex items-center gap-2 font-medium hover:underline">{b.companyName}</Link>
          <p className="mt-0.5 text-xs text-muted-foreground">{countryName(b.country, loc)} · {BUYER_TYPE_LABELS[b.buyerType][loc]}</p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <DemoBadge show={b.isDemo} />
            {b.verificationStatus === "VERIFIED" && <Badge tone="success"><ShieldCheck className="size-3" />{tx({ ko: "검증됨", en: "Verified" })}</Badge>}
            {b.partnerStatus === "ACTIVE" && <Badge tone="primary">{tx({ ko: "협력 바이어", en: "Partner" })}</Badge>}
            {!b.acceptingMeetings && <Badge tone="outline">{tx({ ko: "미팅 일시중단", en: "Paused" })}</Badge>}
          </div>
        </div>
        {match && <ScorePill score={match.score} eligible={match.eligible} coverage={match.coverage} />}
      </div>
      <p className="mt-3 line-clamp-2 text-xs text-muted-foreground">{b.sourcingPurpose}</p>
      <div className="mt-3 flex-1">{match && <MatchReasons reasons={[...match.hardFailures, ...match.reasons]} limit={4} />}</div>
      <div className="mt-3 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
        <span>{rate == null ? tx({ ko: "응답 이력 없음", en: "No history yet" }) : tx({ ko: `응답률 ${rate}%`, en: `Response ${rate}%` })}</span>
        <span className="flex gap-2"><SavePartnerButton kind="BUYER" targetId={b.id} name={b.companyName} />
        <MeetingRequestDialog companyId={companyId} buyerId={b.id} counterpartName={b.companyName} defaultProductIds={productId ? [productId] : []}
          trigger={<Button size="sm" disabled={!b.acceptingMeetings} data-testid={`request-${b.id}`}>{tx({ ko: "미팅 요청", en: "Request meeting" })}</Button>} /></span>
      </div>
    </Card>
  );
}
