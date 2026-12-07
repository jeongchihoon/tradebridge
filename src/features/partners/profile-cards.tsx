"use client";

import { RawImg } from "@/components/shared";

import * as React from "react";
import { BadgeCheck, CalendarCheck, Globe, Handshake, MapPin, Store } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, CHANNEL_LABELS, COMPANY_BUSINESS_TYPE_LABELS, COUNTRIES } from "@/config/catalog";
import { cn } from "@/lib/utils";
import type { Buyer, Company, Product, ProductCategory } from "@/types/domain";
import { Initial } from "@/features/onboarding/kit";

type Tx = ReturnType<typeof useTx>;
const countryLabel = (tx: Tx, c: string) => tx(COUNTRIES[c] ?? { ko: c, en: c });
const host = (url?: string) => { try { return url ? new URL(url).host.replace(/^www\./, "") : ""; } catch { return url ?? ""; } };

/** Neutral stand-in when a product or brand has no photo yet. Never a stock photo, so it can't be mistaken for the real product. */
export function NoPhoto({ category, label, className }: { category?: ProductCategory; label?: string; className?: string }) {
  const tx = useTx();
  return (
    <div className={cn("flex flex-col items-center justify-center gap-1 bg-porcelain text-center", className)}>
      <span className="text-[13px] font-medium text-muted-foreground">{label ?? (category ? tx(CATEGORY_LABELS[category]) : "")}</span>
      <span className="text-[12px] text-subtle-foreground">{tx({ ko: "등록된 사진 없음", en: "No photo yet", ja: "写真未登録" })}</span>
    </div>
  );
}

export function Chips({ items, tone = "outline" }: { items: string[]; tone?: "outline" | "soft" }) {
  if (!items.length) return null;
  return <div className="flex flex-wrap gap-1.5">{items.map((x) => <span key={x} className={cn("rounded-md px-2 py-1 text-[13px]", tone === "soft" ? "bg-muted text-foreground" : "border")}>{x}</span>)}</div>;
}

function Facet({ title, children }: { title: string; children: React.ReactNode }) {
  return <div><p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-subtle-foreground">{title}</p>{children}</div>;
}
const Missing = ({ tx }: { tx: Tx }) => <p className="text-[14px] text-subtle-foreground">{tx({ ko: "아직 입력하지 않았습니다", en: "Not provided yet", ja: "未入力" })}</p>;

export type BrandDraft = Pick<Company, "name" | "nameEn" | "brandName"> & Partial<Pick<Company, "logoUrl" | "coverUrl" | "businessType" | "location" | "website" | "description" | "descriptionEn" | "currentExportCountries" | "certifications" | "productCategories" | "approvalStatus" | "targetCountries">>;

/** The brand profile as buyers see it. Used live in the setup and on the brand detail page. */
export function BrandProfileCard({ c, className, children }: { c: BrandDraft; className?: string; children?: React.ReactNode }) {
  const tx = useTx();
  const lang = tx({ ko: "ko", en: "en", ja: "ja" });
  const desc = lang === "ko" ? c.description : c.descriptionEn || c.description;
  const display = c.brandName || c.nameEn || c.name;
  return (
    <article className={cn("overflow-hidden rounded-2xl border bg-card", className)} data-testid="brand-profile-card">
      <div className="surface-porcelain-cover relative h-32 sm:h-40">
        {c.coverUrl && (<RawImg src={c.coverUrl} alt="" className="absolute inset-0 size-full object-cover" />)}
      </div>
      <div className="px-5 pb-6 sm:px-6">
        <div className="relative z-10 -mt-8 flex items-end justify-between gap-3">
          <Initial name={display || "B"} src={c.logoUrl} className="size-16 border-4 border-card text-[22px]" />
          {c.approvalStatus === "APPROVED" && <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[12px] font-medium text-success"><BadgeCheck className="size-3.5" aria-hidden />{tx({ ko: "운영팀 확인", en: "Reviewed", ja: "確認済み" })}</span>}
        </div>
        <h3 className="mt-3 text-[21px] font-semibold leading-tight">{display || tx({ ko: "브랜드명", en: "Brand name", ja: "ブランド名" })}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-muted-foreground">
          {(c.nameEn || c.name) && <span>{lang === "ko" ? c.name || c.nameEn : c.nameEn || c.name}</span>}
          {c.businessType && <span className="inline-flex items-center gap-1"><Store className="size-3.5" aria-hidden />{tx(COMPANY_BUSINESS_TYPE_LABELS[c.businessType])}</span>}
          {c.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{c.location}</span>}
          {c.website && <span className="inline-flex min-w-0 max-w-full items-center gap-1"><Globe className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{host(c.website)}</span></span>}
        </p>
        <p className={cn("mt-4 whitespace-pre-line text-[15px] leading-relaxed", desc ? "text-foreground/85" : "text-subtle-foreground")}>{desc || tx({ ko: "브랜드 소개를 입력하면 여기에 보입니다.", en: "Your brand story will appear here.", ja: "ブランド紹介を入力するとここに表示されます。" })}</p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Facet title={tx({ ko: "제품 카테고리", en: "Categories", ja: "カテゴリー" })}>{c.productCategories?.length ? <Chips items={c.productCategories.map((x) => tx(CATEGORY_LABELS[x]))} /> : <Missing tx={tx} />}</Facet>
          <Facet title={tx({ ko: "현재 수출 국가", en: "Currently exporting to", ja: "現在の輸出国" })}>{c.currentExportCountries?.length ? <Chips items={c.currentExportCountries.map((x) => countryLabel(tx, x))} /> : <Missing tx={tx} />}</Facet>
          {/* Shown next to current exports so "You're in one of the brand's target markets" can be checked on the card. */}
          {!!c.targetCountries?.length && <Facet title={tx({ ko: "희망 진출 시장", en: "Target markets", ja: "進出希望市場" })}><Chips items={c.targetCountries.map((x) => countryLabel(tx, x))} /></Facet>}
        </div>
        {!!c.certifications?.length && <div className="mt-5"><Facet title={tx({ ko: "보유 인증", en: "Certifications", ja: "保有認証" })}><Chips items={c.certifications} tone="soft" /></Facet></div>}
        {children}
      </div>
    </article>
  );
}

export type BuyerDraft = Pick<Buyer, "companyName" | "country"> & Partial<Pick<Buyer, "logoUrl" | "buyerType" | "website" | "description" | "channels" | "distributionCountries" | "keyAccounts" | "brandsCarried" | "preferredCategories" | "preferredCategoryOther" | "storeCount" | "verificationStatus" | "partnerStatus" | "acceptingMeetings" | "approvalStatus">>;

/** The buyer company profile as brands see it. Used live in the setup and on the buyer detail page. */
export function BuyerProfileCard({ b, className, children }: { b: BuyerDraft; className?: string; children?: React.ReactNode }) {
  const tx = useTx();
  return (
    <article className={cn("rounded-2xl border bg-card p-5 sm:p-6", className)} data-testid="buyer-profile-card">
      <div className="flex items-start gap-4">
        <Initial name={b.companyName || "B"} src={b.logoUrl} className="size-14 text-[20px]" />
        <div className="min-w-0 flex-1">
          <h3 className="text-[20px] font-semibold leading-tight">{b.companyName || tx({ ko: "회사명", en: "Company name", ja: "会社名" })}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-muted-foreground">
            {b.country && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{countryLabel(tx, b.country)}</span>}
            {b.buyerType && <span className="inline-flex items-center gap-1"><Store className="size-3.5" aria-hidden />{tx(BUYER_TYPE_LABELS[b.buyerType])}</span>}
            {b.website && <span className="inline-flex min-w-0 max-w-full items-center gap-1"><Globe className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{host(b.website)}</span></span>}
          </p>
          <BuyerBadges b={b} className="mt-2" />
        </div>
      </div>
      <p className={cn("mt-4 whitespace-pre-line text-[15px] leading-relaxed", b.description ? "text-foreground/85" : "text-subtle-foreground")}>{b.description || tx({ ko: "회사 소개를 입력하면 여기에 보입니다.", en: "Your company introduction will appear here.", ja: "会社紹介を入力するとここに表示されます。" })}</p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <Facet title={tx({ ko: "유통 채널", en: "Channels", ja: "流通チャネル" })}>{b.channels?.length ? <Chips items={b.channels.map((x) => tx(CHANNEL_LABELS[x]))} /> : <Missing tx={tx} />}</Facet>
        <Facet title={tx({ ko: "판매 국가", en: "Sells in", ja: "販売国" })}>{b.distributionCountries?.length ? <Chips items={b.distributionCountries.map((x) => countryLabel(tx, x))} /> : <Missing tx={tx} />}</Facet>
        <Facet title={tx({ ko: "찾는 제품", en: "Looking for", ja: "探している製品" })}>{b.preferredCategories?.length || b.preferredCategoryOther ? <Chips items={[...(b.preferredCategories ?? []).map((x) => tx(CATEGORY_LABELS[x])), ...(b.preferredCategoryOther ? [b.preferredCategoryOther] : [])]} /> : <Missing tx={tx} />}</Facet>
        <Facet title={tx({ ko: "주요 납품처", en: "Key accounts", ja: "主な納品先" })}>{b.keyAccounts?.length ? <Chips items={b.keyAccounts} tone="soft" /> : <Missing tx={tx} />}</Facet>
      </div>
      {(!!b.brandsCarried?.length || b.storeCount != null) && (
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {!!b.brandsCarried?.length && <Facet title={tx({ ko: "취급 브랜드", en: "Brands carried", ja: "取扱ブランド" })}><Chips items={b.brandsCarried} tone="soft" /></Facet>}
          {b.storeCount != null && <Facet title={tx({ ko: "매장 수", en: "Stores", ja: "店舗数" })}><p className="text-[15px]">{tx({ ko: `${b.storeCount.toLocaleString()}곳 (회사 입력)`, en: `${b.storeCount.toLocaleString()} (self-reported)`, ja: `${b.storeCount.toLocaleString()}店舗（自己申告）` })}</p></Facet>}
        </div>
      )}
      {children}
    </article>
  );
}

/** Review / partner / meeting badges, only from stored status fields. */
export function BuyerBadges({ b, className }: { b: Pick<BuyerDraft, "verificationStatus" | "partnerStatus" | "acceptingMeetings">; className?: string }) {
  const tx = useTx();
  const items: { k: string; icon: React.ComponentType<{ className?: string }>; t: string; cls: string }[] = [];
  if (b.verificationStatus === "VERIFIED") items.push({ k: "v", icon: BadgeCheck, t: tx({ ko: "기업 확인 완료", en: "Verified company", ja: "企業確認済み" }), cls: "bg-success-soft text-success" });
  else if (b.verificationStatus === "IN_REVIEW") items.push({ k: "v", icon: BadgeCheck, t: tx({ ko: "기업 확인 중", en: "Verification in progress", ja: "企業確認中" }), cls: "bg-muted text-muted-foreground" });
  if (b.partnerStatus === "ACTIVE") items.push({ k: "p", icon: Handshake, t: tx({ ko: "협력 바이어", en: "Partner buyer", ja: "協力バイヤー" }), cls: "bg-porcelain text-obsidian" });
  if (b.acceptingMeetings) items.push({ k: "m", icon: CalendarCheck, t: tx({ ko: "미팅 받는 중", en: "Taking meetings", ja: "商談受付中" }), cls: "bg-primary-soft text-primary" });
  if (!items.length) return null;
  return <div className={cn("flex flex-wrap gap-1.5", className)}>{items.map((x) => <span key={x.k} className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium", x.cls)}><x.icon className="size-3.5" aria-hidden />{x.t}</span>)}</div>;
}

export type ProductDraft = Pick<Product, "name" | "nameEn" | "brand"> & Partial<Pick<Product, "category" | "images" | "volume" | "moq" | "unitPrice" | "priceNegotiable" | "currency" | "certifications" | "keyIngredients" | "differentiators" | "leadTimeDays" | "sampleAvailable">>;

/** Catalog tile: photo first, then the trade facts buyers compare. */
export function ProductTile({ p, brandLogo, className, footer, imageClassName }: { p: ProductDraft; brandLogo?: string | null; className?: string; footer?: React.ReactNode; imageClassName?: string }) {
  const tx = useTx();
  const lang = tx({ ko: "ko", en: "en", ja: "ja" });
  const title = lang === "ko" ? p.name || p.nameEn : p.nameEn || p.name;
  const img = p.images?.[0]?.url;
  const price = p.priceNegotiable || p.unitPrice == null ? tx({ ko: "가격 협의", en: "Price on request", ja: "価格は応相談" }) : `${p.currency ?? "USD"} ${p.unitPrice.toFixed(2)}`;
  return (
    <article className={cn("group flex flex-col overflow-hidden rounded-2xl border bg-card", className)}>
      <div className={cn("relative aspect-[4/3] overflow-hidden", imageClassName)}>
        {img ? (<RawImg src={img} alt={title} className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" />) : <NoPhoto category={p.category} className="absolute inset-0" />}
        {p.category && <span className="absolute left-3 top-3 rounded-full bg-card/95 px-2.5 py-1 text-[12px] font-medium">{tx(CATEGORY_LABELS[p.category])}</span>}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground">{brandLogo !== undefined && <Initial name={p.brand || "B"} src={brandLogo} className="size-5 rounded-md text-[10px]" />}{p.brand || tx({ ko: "브랜드", en: "Brand", ja: "ブランド" })}</p>
        <h3 className="mt-1 line-clamp-2 text-[16px] font-semibold leading-snug">{title || tx({ ko: "제품명", en: "Product name", ja: "製品名" })}</h3>
        {!!p.keyIngredients?.length && <p className="mt-1 line-clamp-1 text-[13px] text-muted-foreground">{p.keyIngredients.slice(0, 3).join(" · ")}</p>}
        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t pt-3 text-[13px]">
          <div><dt className="text-subtle-foreground">MOQ</dt><dd className="font-medium tabular-nums">{p.moq ? p.moq.toLocaleString() : "—"}</dd></div>
          <div><dt className="text-subtle-foreground">{tx({ ko: "공급가", en: "Unit price", ja: "供給価格" })}</dt><dd className="font-medium tabular-nums">{price}</dd></div>
          {p.volume && <div><dt className="text-subtle-foreground">{tx({ ko: "용량", en: "Size", ja: "容量" })}</dt><dd className="font-medium">{p.volume}</dd></div>}
          {p.leadTimeDays ? <div><dt className="text-subtle-foreground">{tx({ ko: "리드타임", en: "Lead time", ja: "リードタイム" })}</dt><dd className="font-medium">{tx({ ko: `${p.leadTimeDays}일`, en: `${p.leadTimeDays} days`, ja: `${p.leadTimeDays}日` })}</dd></div> : null}
        </dl>
        {!!p.certifications?.length && <div className="mt-3"><Chips items={p.certifications.slice(0, 4)} tone="soft" /></div>}
        {footer && <div className="mt-auto pt-4">{footer}</div>}
      </div>
    </article>
  );
}
