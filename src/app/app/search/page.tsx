"use client";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { MeetingStatusBadge, PageHeader } from "@/components/shared";

function SearchResults() {
  const tx = useTx();
  const { actor } = useSession();
  const q = (useSearchParams().get("q") ?? "").trim();
  const ql = q.toLowerCase();
  const products = useOp("products.list", { q });
  const buyers = useOp("buyers.list", undefined, { enabled: actor!.role !== "BUYER" });
  const companies = useOp("companies.list");
  const meetings = useOp("meetings.list");
  const matchedBuyers = (buyers.data ?? []).filter((b) => `${b.companyName} ${b.country} ${b.sourcingPurpose}`.toLowerCase().includes(ql));
  const matchedCompanies = (companies.data ?? []).filter((c) => `${c.name} ${c.nameEn} ${c.brandName}`.toLowerCase().includes(ql));
  const nameOf = (cid: string, bid: string) => actor!.role === "BUYER" ? companies.data?.find((c) => c.id === cid)?.brandName ?? "" : `${companies.data?.find((c) => c.id === cid)?.brandName ?? ""} × ${buyers.data?.find((b) => b.id === bid)?.companyName ?? ""}`;
  const matchedMeetings = (meetings.data ?? []).filter((m) => `${m.message} ${nameOf(m.companyId, m.buyerId)}`.toLowerCase().includes(ql));
  const productHref = (id: string) => (actor!.role === "EXPORTER" ? `/app/products/${id}` : `/app/marketplace/${id}`);
  return (
    <div>
      <PageHeader title={tx({ ko: `"${q}" 검색 결과`, en: `Results for "${q}"` })} />
      <div className="grid gap-4 md:grid-cols-2">
        <Card><CardHeader><CardTitle>{tx({ ko: "제품", en: "Products" })} ({products.data?.length ?? 0})</CardTitle></CardHeader><CardContent className="space-y-1">{(products.data ?? []).slice(0, 10).map((p) => <Link key={p.id} href={productHref(p.id)} className="block text-sm hover:underline">{p.nameEn} <span className="text-xs text-muted-foreground">{p.brand}</span></Link>)}</CardContent></Card>
        {actor!.role !== "BUYER" && <Card><CardHeader><CardTitle>{tx({ ko: "바이어", en: "Buyers" })} ({matchedBuyers.length})</CardTitle></CardHeader><CardContent className="space-y-1">{matchedBuyers.slice(0, 10).map((b) => <Link key={b.id} href={`/app/buyers/${b.id}`} className="block text-sm hover:underline">{b.companyName}</Link>)}</CardContent></Card>}
        <Card><CardHeader><CardTitle>{tx({ ko: "브랜드", en: "Brands" })} ({matchedCompanies.length})</CardTitle></CardHeader><CardContent className="space-y-1">{matchedCompanies.slice(0, 10).map((c) => <Link key={c.id} href={actor!.role === "BUYER" ? `/app/marketplace?company=${c.id}` : "#"} className="block text-sm hover:underline">{c.brandName} <span className="text-xs text-muted-foreground">{c.nameEn}</span></Link>)}</CardContent></Card>
        <Card><CardHeader><CardTitle>{tx({ ko: "미팅", en: "Meetings" })} ({matchedMeetings.length})</CardTitle></CardHeader><CardContent className="space-y-1">{matchedMeetings.slice(0, 10).map((m) => <Link key={m.id} href={`/app/meetings/${m.id}`} className="flex items-center justify-between text-sm hover:underline">{nameOf(m.companyId, m.buyerId)}<MeetingStatusBadge status={m.status} /></Link>)}</CardContent></Card>
      </div>
    </div>
  );
}
export default function Page() { return <Suspense><SearchResults /></Suspense>; }
