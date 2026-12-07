"use client";
/** Building blocks shared by the brand and buyer home screens. Real data only — no made-up numbers. */
import Link from "next/link";
import { ArrowRight, Bookmark, Check, CircleDashed } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { LoadingRows } from "@/components/shared";
import { BUYER_TYPE_LABELS, COUNTRIES } from "@/config/catalog";
import { Initial } from "@/features/onboarding/kit";
import { ReasonList } from "@/features/partners/buyer-explorer";
import { BuyerBadges, NoPhoto } from "@/features/partners/profile-cards";
import { cn } from "@/lib/utils";

type Tx = ReturnType<typeof useTx>;
const country = (tx: Tx, c: string) => tx(COUNTRIES[c] ?? { ko: c, en: c });

export function Section({ title, href, linkLabel, children, className, count }: { title: string; href?: string; linkLabel?: string; children: React.ReactNode; className?: string; count?: number }) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex items-center justify-between gap-2 border-b px-5 py-3.5">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold">{title}{count ? <span className="rounded-full bg-primary-soft px-2 text-[13px] font-semibold text-primary">{count}</span> : null}</h2>
        {href && <Link href={href} className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[14px] text-muted-foreground hover:text-foreground">{linkLabel}<ArrowRight className="size-3.5" aria-hidden /></Link>}
      </div>
      {children}
    </Card>
  );
}

/** Buyers the brand's conditions fit best, with the concrete reasons. */
export function NewBuyers({ companyId }: { companyId: string }) {
  const tx = useTx();
  const matches = useOp("matches.buyers", { companyId });
  const buyers = useOp("buyers.list");
  const byId = new Map((buyers.data ?? []).map((b) => [b.id, b]));
  const top = (matches.data ?? []).filter((m) => m.eligible && byId.get(m.buyerId)?.approvalStatus === "APPROVED").slice(0, 3);
  return (
    <Section title={tx({ ko: "조건에 맞는 바이어", en: "Buyers that fit", ja: "条件に合うバイヤー" })} href="/app/buyers" linkLabel={tx({ ko: "바이어 탐색", en: "Discover", ja: "探索" })}>
      {matches.isLoading || buyers.isLoading ? <div className="p-5"><LoadingRows rows={3} /></div> : top.length === 0 ? (
        <p className="px-5 py-8 text-[15px] text-muted-foreground">{tx({ ko: "지금은 조건에 맞는 바이어가 없습니다. '바이어 조건'을 넓혀 보세요.", en: "No buyers fit right now. Try widening your buyer conditions.", ja: "現在条件に合うバイヤーはいません。" })}</p>
      ) : (
        <ul className="grid divide-y md:grid-cols-3 md:divide-x md:divide-y-0" data-testid="home-new-buyers">
          {top.map((m) => {
            const b = byId.get(m.buyerId)!;
            return (
              <li key={b.id} className="flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <Initial name={b.companyName} src={b.logoUrl} className="size-11 text-[16px]" />
                  <div className="min-w-0">
                    <Link href={`/app/buyers/${b.id}`} className="block truncate text-[15px] font-semibold hover:underline">{b.companyName}</Link>
                    <p className="truncate text-[13px] text-muted-foreground">{country(tx, b.country)} · {tx(BUYER_TYPE_LABELS[b.buyerType])}</p>
                  </div>
                </div>
                <BuyerBadges b={b} className="mt-3" />
                <ReasonList reasons={m.reasons} limit={3} className="mt-3 flex-1" />
                <Button variant="outline" size="sm" className="mt-4 self-start" asChild><Link href={`/app/buyers/${b.id}`}>{tx({ ko: "자세히 보기", en: "View", ja: "詳細" })}</Link></Button>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

/** Brands the buyer's sourcing preferences fit best, shown through their own product photos. */
export function NewBrands() {
  const tx = useTx();
  const matches = useOp("matches.companies");
  const companies = useOp("companies.list");
  const products = useOp("products.list", {});
  const byId = new Map((companies.data ?? []).map((c) => [c.id, c]));
  const top = (matches.data ?? []).filter((m) => m.eligible && byId.get(m.companyId)?.approvalStatus === "APPROVED").slice(0, 3);
  const photo = (id: string) => byId.get(id)?.coverUrl ?? (products.data ?? []).find((p) => p.companyId === id && p.images[0])?.images[0]?.url;
  return (
    <Section title={tx({ ko: "조건에 맞는 한국 브랜드", en: "Korean brands that fit", ja: "条件に合う韓国ブランド" })} href="/app/discover" linkLabel={tx({ ko: "브랜드 탐색", en: "Discover", ja: "探索" })}>
      {matches.isLoading || companies.isLoading ? <div className="p-5"><LoadingRows rows={3} /></div> : top.length === 0 ? (
        <p className="px-5 py-8 text-[15px] text-muted-foreground">{(companies.data ?? []).some((c) => c.approvalStatus === "APPROVED")
          ? tx({ ko: "지금은 조건에 맞는 브랜드가 없습니다.", en: "No brands fit your sourcing preferences yet.", ja: "現在条件に合うブランドはありません。" })
          : tx({ ko: "아직 가입한 브랜드가 없습니다. 새 브랜드가 가입하면 여기에 바로 보입니다.", en: "No brands have joined yet. New brands appear here as soon as they sign up.", ja: "まだ登録したブランドがありません。新しいブランドが登録するとすぐここに表示されます。" })}</p>
      ) : (
        <ul className="grid gap-4 p-5 md:grid-cols-3" data-testid="home-new-brands">
          {top.map((m) => {
            const c = byId.get(m.companyId)!;
            const img = photo(c.id);
            return (
              <li key={c.id} className="overflow-hidden rounded-xl border">
                <Link href={`/app/companies/${c.id}`} className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element -- uploaded image */}
                  {img ? <img src={img} alt="" className="aspect-[16/10] w-full object-cover" /> : <NoPhoto className="aspect-[16/10] w-full" label={c.brandName} />}
                </Link>
                <div className="p-4">
                  <div className="flex items-center gap-2.5"><Initial name={c.brandName} src={c.logoUrl} className="size-8 rounded-lg text-[13px]" /><Link href={`/app/companies/${c.id}`} className="line-clamp-2 min-w-0 text-[15px] font-semibold leading-snug hover:underline">{c.brandName}</Link></div>
                  <ReasonList reasons={m.reasons} limit={2} className="mt-3" />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

/** Saved partners, most recent first. */
export function SavedList({ kind }: { kind: "BUYER" | "COMPANY" }) {
  const tx = useTx();
  const saved = useOp("saved.list");
  const buyers = useOp("buyers.list", undefined, { enabled: kind === "BUYER" });
  const companies = useOp("companies.list", undefined, { enabled: kind === "COMPANY" });
  const items = (saved.data ?? []).filter((s) => s.kind === kind).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map((s) => {
    if (kind === "BUYER") { const b = buyers.data?.find((x) => x.id === s.targetId); return b && { id: b.id, name: b.companyName, logo: b.logoUrl, meta: country(tx, b.country), href: `/app/buyers/${b.id}` }; }
    const c = companies.data?.find((x) => x.id === s.targetId); return c && { id: c.id, name: c.brandName, logo: c.logoUrl, meta: c.nameEn, href: `/app/companies/${c.id}` };
  }).filter(Boolean) as { id: string; name: string; logo?: string | null; meta: string; href: string }[];
  return (
    <Section title={kind === "BUYER" ? tx({ ko: "저장한 바이어", en: "Saved buyers", ja: "保存したバイヤー" }) : tx({ ko: "저장한 브랜드", en: "Saved brands", ja: "保存したブランド" })} href="/app/saved" linkLabel={tx({ ko: "전체", en: "All", ja: "すべて" })}>
      {saved.isLoading ? <div className="p-5"><LoadingRows rows={2} /></div> : items.length === 0 ? (
        <p className="flex items-center gap-2 px-5 py-6 text-[14px] text-muted-foreground"><Bookmark className="size-4" aria-hidden />{tx({ ko: "저장한 곳이 없습니다", en: "Nothing saved yet", ja: "保存した相手はいません" })}</p>
      ) : (
        <ul className="divide-y">{items.map((x) => (
          <li key={x.id}><Link href={x.href} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/50">
            <Initial name={x.name} src={x.logo} className="size-9 rounded-lg text-[14px]" />
            <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{x.name}</span><span className="block truncate text-[13px] text-muted-foreground">{x.meta}</span></span>
          </Link></li>
        ))}</ul>
      )}
    </Section>
  );
}

/** The user's own profile: how complete it is and whether partners can see it yet. */
export function ProfileStatus() {
  const tx = useTx();
  const { actor } = useSession();
  const seller = actor?.role === "EXPORTER";
  const company = useOp("companies.get", { id: actor?.companyId ?? "" }, { enabled: seller && !!actor?.companyId });
  const buyer = useOp("buyers.get", { id: actor?.buyerId ?? "" }, { enabled: !seller && !!actor?.buyerId });
  const products = useOp("products.list", { companyId: actor?.companyId ?? "" }, { enabled: seller && !!actor?.companyId });
  const trust = useOp("verification.me", undefined, { enabled: !!(actor?.companyId || actor?.buyerId) });
  const c = company.data; const b = buyer.data;
  if (!c && !b) return <Section title={tx({ ko: "내 프로필", en: "Your profile", ja: "プロフィール" })}><div className="p-5"><LoadingRows rows={3} /></div></Section>;
  const name = c ? c.brandName : b!.companyName;
  const approved = (c ?? b)!.approvalStatus === "APPROVED";
  const checks = c ? [
    { ok: !!c.logoUrl, t: tx({ ko: "로고", en: "Logo", ja: "ロゴ" }), href: "/app/company" },
    { ok: !!c.description, t: tx({ ko: "브랜드 소개", en: "Brand story", ja: "ブランド紹介" }), href: "/app/company" },
    { ok: (products.data ?? []).length > 0, t: tx({ ko: "제품 1개 이상", en: "At least one product", ja: "製品1件以上" }), href: "/app/products" },
    { ok: (products.data ?? []).some((p) => p.images.length > 0), t: tx({ ko: "제품 사진", en: "Product photos", ja: "製品写真" }), href: "/app/products" },
    { ok: c.targetCountries.length > 0, t: tx({ ko: "바이어 조건", en: "Buyer conditions", ja: "バイヤー条件" }), href: "/app/preferences" },
  ] : [
    { ok: !!b!.logoUrl, t: tx({ ko: "로고", en: "Logo", ja: "ロゴ" }), href: "/app/profile" },
    { ok: !!b!.description, t: tx({ ko: "회사 소개", en: "About your company", ja: "会社紹介" }), href: "/app/profile" },
    { ok: b!.channels.length > 0 && (b!.keyAccounts ?? []).length > 0, t: tx({ ko: "유통 채널·거래처", en: "Channels and key accounts", ja: "チャネル・取引先" }), href: "/app/distribution" },
    { ok: b!.preferredCategories.length > 0 || !!b!.preferredCategoryOther, t: tx({ ko: "소싱 조건", en: "Sourcing preferences", ja: "仕入れ条件" }), href: "/app/sourcing" },
  ];
  // The company and contact check comes first: partners decide on it before anything else.
  checks.unshift({ ok: !!trust.data?.verified, t: trust.data?.canRequest && !trust.data.verified ? tx({ ko: "회사·담당자 확인(확인 중)", en: "Company and contact check (in review)", ja: "会社・担当者の確認（確認中）" }) : tx({ ko: "회사·담당자 확인", en: "Company and contact check", ja: "会社・担当者の確認" }), href: c ? "/app/company" : "/app/profile" });
  const left = checks.filter((x) => !x.ok);
  return (
    <Section title={tx({ ko: "내 프로필", en: "Your profile", ja: "プロフィール" })} href={c ? "/app/company" : "/app/profile"} linkLabel={tx({ ko: "수정", en: "Edit", ja: "編集" })}>
      <div className="flex items-center gap-3 px-5 pt-4">
        <Initial name={name} src={c?.logoUrl ?? b?.logoUrl} className="size-11 text-[16px]" />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold">{name}</p>
          <p className={cn("inline-flex items-center gap-1.5 text-[13px]", approved ? "text-success" : "text-deep")}><span className={cn("size-1.5 rounded-full", approved ? "bg-current" : "bg-silver")} aria-hidden />{approved ? (c ? tx({ ko: "바이어에게 공개 중", en: "Visible to buyers", ja: "公開中" }) : tx({ ko: "브랜드에게 공개 중", en: "Visible to brands", ja: "公開中" })) : tx({ ko: "공개 중지됨", en: "Hidden", ja: "非公開" })}</p>
        </div>
      </div>
      <ul className="space-y-1 px-5 pb-4 pt-3">
        {checks.map((x) => (
          <li key={x.t}><Link href={x.href} className="flex items-center gap-2.5 rounded-md py-1 text-[14px] hover:text-primary">
            {x.ok ? <Check className="size-4 text-success" aria-hidden /> : <CircleDashed className="size-4 text-subtle-foreground" aria-hidden />}
            <span className={x.ok ? "text-muted-foreground" : "font-medium"}>{x.t}</span>
          </Link></li>
        ))}
      </ul>
      {left.length > 0 && <p className="border-t bg-background px-5 py-3 text-[13px] text-muted-foreground">{c ? tx({ ko: `${left.length}개 항목을 채우면 상대가 더 쉽게 판단할 수 있습니다.`, en: `Fill in ${left.length} more to help partners decide.`, ja: `あと${left.length}項目` }) : tx({ ko: `${left.length}개 항목을 채울수록 더 잘 맞는 브랜드가 연락합니다.`, en: `Fill in ${left.length} more and better-fitting brands will reach out.`, ja: `あと${left.length}項目を入力すると、より合うブランドから連絡が届きます。` })}</p>}
    </Section>
  );
}
