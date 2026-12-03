"use client";

import * as React from "react";
import Image from "next/image";
import { Boxes, Check, Factory, Handshake, Package, ShoppingCart, Ship, Star, Store, Tag, Trash2, Warehouse, Infinity as Any, Globe2, Building2 } from "lucide-react";
import { useMutate, useOp, useSession } from "@/components/providers/app-providers";
import { ChipSelect, EmptyState, ImageDropzone, LoadingRows, TagInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, CERTIFICATIONS, CHANNEL_LABELS, COMPANY_BUSINESS_TYPE_LABELS, countryName } from "@/config/catalog";
import { companyToInput } from "@/features/companies/company-form";
import { MeetingComposer } from "@/features/meetings/meeting-composer";
import { BuyerExplorer } from "@/features/partners/buyer-explorer";
import { BrandProfileCard, ProductTile } from "@/features/partners/profile-cards";
import { cn, normalizeUrl } from "@/lib/utils";
import { companyUpdateSchema, productInputSchema } from "@/lib/validation/schemas";
import type { BuyerType, Channel, Company, CompanyBusinessType, FileRef, Product, ProductCategory, Visibility } from "@/types/domain";
import { Aside, Block, ChoiceCards, CountryPicker, Initial, VisibilityChoice } from "./kit";
import { Actions, ErrorLine, PendingNote, Split, SummaryRow, UsageNotes, errText, num, options, type StepApi, type Tx } from "./step-kit";

const lang = (tx: Tx) => tx({ ko: "ko", en: "en", ja: "ja" });

// ── 1. Brand profile ─────────────────────────────────────────
export function SellerBrand({ api, company, actorName, actorEmail }: { api: StepApi; company: Company | null; actorName: string; actorEmail: string }) {
  const { tx } = api;
  const create = useMutate("companies.create", { silent: true });
  const update = useMutate("companies.update", { silent: true });
  const [f, setF] = React.useState({
    name: company?.name ?? "", nameEn: company?.nameEn ?? "", brand: company?.brandName ?? "", website: company?.website ?? "", location: company?.location ?? "",
    description: company?.description ?? "", track: company?.salesTrackRecord ?? "", contactName: company?.contact.name ?? actorName, email: company?.contact.email ?? actorEmail,
  });
  const [logo, setLogo] = React.useState<string | null>(company?.logoUrl ?? null);
  const [cover, setCover] = React.useState<string | null>(company?.coverUrl ?? null);
  const [type, setType] = React.useState<CompanyBusinessType[]>(company?.businessType ? [company.businessType] : []);
  const [exportTo, setExportTo] = React.useState<string[]>(company?.currentExportCountries ?? []);
  const [trackVis, setTrackVis] = React.useState<Visibility>(company?.visibility?.trackRecord ?? "MATCHED");
  const [error, setError] = React.useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    try {
      const base = company ? companyToInput(company) : { productCategories: [], targetCountries: [], targetChannels: [], certifications: [] };
      const input = companyUpdateSchema.parse({
        ...base, name: f.name, nameEn: f.nameEn, brandName: f.brand, website: normalizeUrl(f.website) ?? "", location: f.location, description: f.description,
        logoUrl: logo, coverUrl: cover, businessType: type[0] ?? null, currentExportCountries: exportTo, salesTrackRecord: f.track,
        visibility: { ...(company?.visibility ?? { pricing: "PUBLIC", evidence: "PRIVATE" }), trackRecord: trackVis },
        contact: { ...(company?.contact ?? {}), name: f.contactName, email: f.email.trim() },
      });
      if (company) await update.mutateAsync({ ...input, id: company.id }); else await create.mutateAsync(input);
      await api.next();
    } catch (err) { setError(errText(tx, err)); }
  };
  const pick = (r: FileRef | null, to: (v: string | null) => void) => to(r?.url ?? null);
  const typeOptions = ([
    { value: "BRAND_OWNER", icon: Star, body: tx({ ko: "자체 브랜드를 기획·판매합니다", en: "You own and sell your own brand", ja: "自社ブランドを企画・販売" }) },
    { value: "MANUFACTURER", icon: Factory, body: tx({ ko: "OEM·ODM으로 제품을 생산합니다", en: "You make products for brands (OEM/ODM)", ja: "OEM・ODMで製品を生産" }) },
    { value: "DISTRIBUTOR", icon: Warehouse, body: tx({ ko: "여러 한국 브랜드를 공급합니다", en: "You supply several Korean brands", ja: "複数の韓国ブランドを供給" }) },
  ] as const).map((o) => ({ ...o, title: tx(COMPANY_BUSINESS_TYPE_LABELS[o.value]) }));

  return (
    <form onSubmit={submit}>
      <Split wideAside aside={
        <Aside title={tx({ ko: "바이어에게 보이는 모습", en: "What buyers will see", ja: "バイヤーに表示される内容" })}>
          <BrandProfileCard c={{ name: f.name, nameEn: f.nameEn, brandName: f.brand || tx({ ko: "브랜드명", en: "Brand name", ja: "ブランド名" }), logoUrl: logo, coverUrl: cover, businessType: type[0] ?? null, location: f.location, website: normalizeUrl(f.website) ?? undefined, description: f.description, currentExportCountries: exportTo, productCategories: company?.productCategories ?? [], certifications: company?.certifications ?? [] }} />
          <p className="mt-3 text-[13px] text-muted-foreground">{tx({ ko: "입력하는 대로 바로 바뀝니다. 운영팀 확인 뒤 바이어에게 공개됩니다.", en: "Updates as you type. Shown to buyers after our team's review.", ja: "入力に合わせて更新されます。運営確認後にバイヤーへ公開されます。" })}</p>
        </Aside>
      }>
        <Block title={tx({ ko: "기본 정보", en: "Basics", ja: "基本情報" })} required>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={tx({ ko: "브랜드명", en: "Brand name", ja: "ブランド名" })} htmlFor="ob-brand"><Input id="ob-brand" required maxLength={200} value={f.brand} onChange={set("brand")} /></Field>
            <Field label={tx({ ko: "홈페이지 (선택)", en: "Website (optional)", ja: "ウェブサイト（任意）" })} htmlFor="ob-web"><Input id="ob-web" inputMode="url" placeholder="example.com" maxLength={300} value={f.website} onChange={set("website")} /></Field>
            <Field label={tx({ ko: "회사명 (한글)", en: "Company name (Korean)", ja: "会社名（韓国語）" })} htmlFor="ob-name"><Input id="ob-name" required maxLength={200} value={f.name} onChange={set("name")} /></Field>
            <Field label={tx({ ko: "회사명 (영문)", en: "Company name (English)", ja: "会社名（英語）" })} htmlFor="ob-name-en"><Input id="ob-name-en" required maxLength={200} value={f.nameEn} onChange={set("nameEn")} /></Field>
          </div>
        </Block>
        <Block title={tx({ ko: "로고와 대표 이미지", en: "Logo and cover image", ja: "ロゴとメイン画像" })} description={tx({ ko: "직접 촬영했거나 사용 권한이 있는 이미지만 올려 주세요.", en: "Upload only images you own or are allowed to use.", ja: "自社で撮影した、または使用権のある画像のみアップロードしてください。" })}>
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <ImageDropzone value={logo} onChange={(r) => pick(r, setLogo)} label={tx({ ko: "로고", en: "Logo", ja: "ロゴ" })} hint={tx({ ko: "정사각형 권장", en: "Square works best", ja: "正方形推奨" })} aspect="aspect-square" testId="ob-logo" />
            <ImageDropzone value={cover} onChange={(r) => pick(r, setCover)} label={tx({ ko: "대표 이미지 (가로형)", en: "Cover image (landscape)", ja: "メイン画像（横長）" })} aspect="aspect-[16/7]" testId="ob-cover" />
          </div>
        </Block>
        <Block title={tx({ ko: "사업 형태", en: "Business type", ja: "事業形態" })}>
          <ChoiceCards label={tx({ ko: "사업 형태", en: "Business type", ja: "事業形態" })} options={typeOptions} value={type} onChange={setType} columns={3} />
        </Block>
        <Block title={tx({ ko: "브랜드 소개", en: "About the brand", ja: "ブランド紹介" })} description={tx({ ko: "바이어가 가장 먼저 읽는 글입니다. 브랜드 철학, 대표 제품, 강점을 3~4문장으로 적어 주세요.", en: "The first thing buyers read: your story, hero products and strengths in 3–4 sentences.", ja: "バイヤーが最初に読む文章です。3〜4文で。" })}>
          <div className="grid gap-5">
            <Textarea aria-label={tx({ ko: "브랜드 소개", en: "About the brand", ja: "ブランド紹介" })} rows={4} maxLength={5000} value={f.description} onChange={set("description")} />
            <Field label={tx({ ko: "소재지", en: "Location", ja: "所在地" })} htmlFor="ob-loc"><Input id="ob-loc" placeholder={tx({ ko: "예: 서울 성수동", en: "e.g. Seoul", ja: "例：ソウル" })} maxLength={200} value={f.location} onChange={set("location")} /></Field>
          </div>
        </Block>
        <Block title={tx({ ko: "수출 경험", en: "Export experience", ja: "輸出経験" })} description={tx({ ko: "이미 판매 중인 나라가 있다면 골라 주세요. 없어도 괜찮습니다.", en: "Pick countries you already sell in, if any.", ja: "既に販売している国があれば選択してください。" })}>
          <div className="space-y-5">
            <CountryPicker label={tx({ ko: "수출 중인 국가", en: "Countries you export to", ja: "輸出中の国" })} value={exportTo} onChange={setExportTo} />
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="ob-track" className="text-[15px] font-medium">{tx({ ko: "판매 실적·입점처", en: "Sales track record", ja: "販売実績・取引先" })}</label>
                <VisibilityChoice value={trackVis} onChange={setTrackVis} tx={tx} />
              </div>
              <Textarea id="ob-track" rows={3} maxLength={2000} placeholder={tx({ ko: "예: 일본 큐텐 입점(2024~), 베트남 유통사 1곳과 거래 중", en: "e.g. Listed on Qoo10 Japan since 2024", ja: "例：Qoo10 Japan出店（2024〜）" })} value={f.track} onChange={set("track")} />
            </div>
          </div>
        </Block>
        <Block title={tx({ ko: "담당자", en: "Contact", ja: "担当者" })} required description={tx({ ko: "미팅 요청과 알림을 받을 연락처입니다. 상대에게는 미팅이 확정된 뒤에만 보입니다.", en: "Where meeting requests and alerts go. Shown to partners only after a meeting is confirmed.", ja: "商談リクエストと通知の連絡先です。" })}>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={tx({ ko: "담당자 이름", en: "Contact name", ja: "担当者名" })} htmlFor="ob-contact"><Input id="ob-contact" required maxLength={200} value={f.contactName} onChange={set("contactName")} /></Field>
            <Field label={tx({ ko: "업무용 이메일", en: "Work email", ja: "業務用メール" })} htmlFor="ob-email"><Input id="ob-email" type="email" required maxLength={200} value={f.email} onChange={set("email")} /></Field>
          </div>
        </Block>
        <ErrorLine text={error} />
      </Split>
      <Actions api={api} first primary={tx({ ko: "저장하고 제품 등록", en: "Save and add a product", ja: "保存して製品登録へ" })} form hint={tx({ ko: "입력한 내용은 계정에 저장되어 다른 기기에서도 이어집니다.", en: "Saved to your account — continue on any device.", ja: "アカウントに保存され、他の端末でも続けられます。" })} />
    </form>
  );
}

// ── 2. Product catalog ───────────────────────────────────────
export function SellerProduct({ api, company }: { api: StepApi; company: Company }) {
  const list = useOp("products.list", { companyId: company.id });
  if (list.isLoading) return <LoadingRows rows={5} />;
  const existing = list.data ?? [];
  return <ProductEditor key={existing[0]?.id ?? "new"} api={api} company={company} existing={existing} />;
}

function ProductEditor({ api, company, existing }: { api: StepApi; company: Company; existing: Product[] }) {
  const { tx } = api;
  const p0 = existing[0];
  const create = useMutate("products.create", { silent: true });
  const update = useMutate("products.update", { silent: true });
  const [images, setImages] = React.useState<FileRef[]>(p0?.images ?? []);
  const [f, setF] = React.useState({
    name: p0?.name ?? "", nameEn: p0?.nameEn ?? "", category: (p0?.category ?? "") as ProductCategory | "", volume: p0?.volume ?? "", description: p0?.description ?? "",
    moq: p0?.moq?.toString() ?? "", price: p0?.unitPrice?.toString() ?? "", lead: p0?.leadTimeDays?.toString() ?? "30",
  });
  const [ingredients, setIngredients] = React.useState<string[]>(p0?.keyIngredients ?? []);
  const [features, setFeatures] = React.useState<string[]>(p0?.differentiators ?? []);
  const [certs, setCerts] = React.useState<string[]>(p0?.certifications ?? []);
  const [error, setError] = React.useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const price = num(f.price);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    try {
      const input = productInputSchema.parse({
        name: f.name, nameEn: f.nameEn, brand: company.brandName, category: f.category, description: f.description, keyIngredients: ingredients, differentiators: features, volume: f.volume,
        unitPrice: price, priceNegotiable: price == null, currency: p0?.currency ?? "USD", moq: Number(f.moq), leadTimeDays: Number(f.lead), sampleAvailable: p0?.sampleAvailable ?? true,
        targetCountries: p0?.targetCountries ?? [], certifications: certs, documents: p0?.documents ?? [], tradeTerms: p0?.tradeTerms ?? { incoterms: ["FOB"] }, images, isPublic: p0?.isPublic ?? true,
      });
      if (p0) await update.mutateAsync({ ...input, id: p0.id }); else await create.mutateAsync(input);
      await api.next();
    } catch (err) { setError(errText(tx, err)); }
  };
  const main = images[0];
  const makeMain = (i: number) => setImages([images[i], ...images.filter((_, j) => j !== i)]);

  return (
    <form onSubmit={submit}>
      <Split aside={
        <Aside title={tx({ ko: "제품 카드 미리보기", en: "Product card preview", ja: "製品カードのプレビュー" })}>
          <ProductTile p={{ name: f.name || tx({ ko: "제품명", en: "Product name", ja: "製品名" }), nameEn: f.nameEn, brand: company.brandName, category: f.category || undefined, images, volume: f.volume, moq: num(f.moq) ?? undefined, unitPrice: price, priceNegotiable: price == null, currency: "USD", certifications: certs, keyIngredients: ingredients, differentiators: features, leadTimeDays: num(f.lead) ?? undefined }} brandLogo={company.logoUrl} />
          {existing.length > 1 && <p className="mt-3 text-[13px] text-muted-foreground">{tx({ ko: `등록된 제품 ${existing.length}개 · 나머지는 '제품 관리'에서 고칠 수 있습니다.`, en: `${existing.length} products listed · edit the rest under 'Products'.`, ja: `登録製品 ${existing.length}件` })}</p>}
        </Aside>
      }>
        <Block title={tx({ ko: "제품 사진", en: "Product photos", ja: "製品写真" })} description={tx({ ko: "첫 번째 사진이 대표 사진이 됩니다. 최대 6장, 직접 촬영했거나 사용 권한이 있는 사진만 올려 주세요.", en: "The first photo is the main one. Up to 6, only photos you own or may use.", ja: "1枚目がメイン写真です。最大6枚。" })}>
          <div className={cn("grid gap-3", main && "sm:grid-cols-[minmax(0,1fr)_200px]")}>
            <ImageDropzone value={main?.url} onChange={(r) => setImages(r ? [r, ...images.slice(1)] : images.slice(1))} label={tx({ ko: "대표 사진 올리기", en: "Upload the main photo", ja: "メイン写真をアップロード" })} aspect={main ? "aspect-[4/3]" : "aspect-[16/7]"} testId="ob-product-main" />
            <div className="grid grid-cols-3 content-start gap-2 sm:grid-cols-2">
              {images.slice(1).map((im, i) => (
                <div key={im.url.slice(-40) + i} className="group relative aspect-square overflow-hidden rounded-lg border">
                  {/* eslint-disable-next-line @next/next/no-img-element -- data: URLs in DEMO and storage URLs in LIVE */}
                  <img src={im.url} alt="" className="size-full object-cover" />
                  <div className="absolute inset-x-1 bottom-1 flex gap-1">
                    <button type="button" onClick={() => makeMain(i + 1)} className="flex-1 rounded bg-card/95 px-1 py-0.5 text-[11px] font-medium shadow-sm" aria-label={tx({ ko: "대표 사진으로", en: "Make main photo", ja: "メインにする" })}>{tx({ ko: "대표로", en: "Main", ja: "メイン" })}</button>
                    <button type="button" onClick={() => setImages(images.filter((_, j) => j !== i + 1))} className="rounded bg-card/95 p-1 shadow-sm" aria-label={tx({ ko: "사진 삭제", en: "Remove photo", ja: "写真を削除" })}><Trash2 className="size-3.5" /></button>
                  </div>
                </div>
              ))}
              {main && images.length < 6 && <ImageDropzone onChange={(r) => r && setImages([...images, r])} label={tx({ ko: "추가", en: "Add", ja: "追加" })} hint=" " aspect="aspect-square" rounded="rounded-lg" />}
            </div>
          </div>
        </Block>
        <Block title={tx({ ko: "제품 정보", en: "Product details", ja: "製品情報" })} required>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={tx({ ko: "제품명 (한글)", en: "Product name (Korean)", ja: "製品名（韓国語）" })} htmlFor="ob-p-name"><Input id="ob-p-name" required maxLength={200} value={f.name} onChange={set("name")} /></Field>
            <Field label={tx({ ko: "제품명 (영문)", en: "Product name (English)", ja: "製品名（英語）" })} htmlFor="ob-p-name-en"><Input id="ob-p-name-en" required maxLength={200} value={f.nameEn} onChange={set("nameEn")} /></Field>
            <Field label={tx({ ko: "제품 종류", en: "Category", ja: "カテゴリー" })} htmlFor="ob-p-cat">
              <Select id="ob-p-cat" required value={f.category} onChange={set("category")}>
                <option value="">{tx({ ko: "선택해 주세요", en: "Choose", ja: "選択してください" })}</option>
                {options(CATEGORY_LABELS, tx).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </Field>
            <Field label={tx({ ko: "용량", en: "Size", ja: "容量" })} htmlFor="ob-p-vol"><Input id="ob-p-vol" required placeholder="50ml" maxLength={60} value={f.volume} onChange={set("volume")} /></Field>
          </div>
          <Field className="mt-5" label={tx({ ko: "제품 소개", en: "Description", ja: "製品紹介" })} htmlFor="ob-p-desc"><Textarea id="ob-p-desc" required rows={3} maxLength={5000} value={f.description} onChange={set("description")} /></Field>
        </Block>
        <Block title={tx({ ko: "특징과 성분", en: "Features and ingredients", ja: "特徴と成分" })} description={tx({ ko: "입력 후 Enter를 누르면 하나씩 추가됩니다.", en: "Press Enter after each item.", ja: "入力後Enterで追加されます。" })}>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={tx({ ko: "핵심 특징", en: "Key features", ja: "主な特徴" })} htmlFor="ob-p-feat"><TagInput id="ob-p-feat" value={features} onChange={setFeatures} placeholder={tx({ ko: "예: 저자극, 비건", en: "e.g. Gentle, vegan", ja: "例：低刺激" })} /></Field>
            <Field label={tx({ ko: "주요 성분", en: "Key ingredients", ja: "主要成分" })} htmlFor="ob-p-ing"><TagInput id="ob-p-ing" value={ingredients} onChange={setIngredients} placeholder={tx({ ko: "예: 병풀추출물", en: "e.g. Centella", ja: "例：ツボクサ" })} /></Field>
          </div>
        </Block>
        <Block title={tx({ ko: "거래 조건", en: "Trade terms", ja: "取引条件" })} required description={tx({ ko: "공급 단가는 비워 두면 '가격 협의'로 표시됩니다.", en: "Leave the unit price empty to show 'Price on request'.", ja: "単価を空欄にすると「価格応相談」と表示されます。" })}>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label={tx({ ko: "최소 주문 수량 (개)", en: "MOQ (units)", ja: "最小注文数量" })} htmlFor="ob-p-moq"><Input id="ob-p-moq" type="number" min={1} required value={f.moq} onChange={set("moq")} /></Field>
            <Field label={tx({ ko: "공급 단가 (USD, 선택)", en: "Unit price (USD, optional)", ja: "供給単価（USD・任意）" })} htmlFor="ob-p-price"><Input id="ob-p-price" type="number" min={0.01} step="0.01" value={f.price} onChange={set("price")} /></Field>
            <Field label={tx({ ko: "생산 기간 (일)", en: "Lead time (days)", ja: "リードタイム（日）" })} htmlFor="ob-p-lead"><Input id="ob-p-lead" type="number" min={1} max={365} required value={f.lead} onChange={set("lead")} /></Field>
          </div>
          <Field className="mt-5" label={tx({ ko: "보유 인증 (선택)", en: "Certifications (optional)", ja: "保有認証（任意）" })} htmlFor="ob-p-cert" hint={CERTIFICATIONS.slice(0, 6).join(", ")}><TagInput id="ob-p-cert" value={certs} onChange={setCerts} /></Field>
        </Block>
        <ErrorLine text={error} />
      </Split>
      <Actions api={api} primary={tx({ ko: "제품 저장하고 다음", en: "Save product and continue", ja: "製品を保存して次へ" })} form onSkip={() => void api.next(existing.length === 0)} />
    </form>
  );
}

// ── 3. Buyer strategy (also the "Buyer conditions" edit page) ──
const BUYER_TYPE_ICONS: Record<BuyerType, React.ComponentType<{ className?: string }>> = { IMPORTER: Ship, DISTRIBUTOR: Warehouse, WHOLESALER: Boxes, RETAILER: Store, ECOMMERCE: ShoppingCart, AGENT: Handshake };
const CHANNEL_ICONS: Partial<Record<Channel, React.ComponentType<{ className?: string }>>> = { ONLINE_MARKETPLACE: Globe2, OWN_ECOMMERCE: ShoppingCart, OFFLINE_RETAIL: Store, DRUGSTORE: Package, DEPARTMENT_STORE: Building2, DUTY_FREE: Tag, WHOLESALE: Boxes, SALON_SPA: Star, SOCIAL_COMMERCE: Handshake };

/** Multi-select cards with a "No preference" card that stands for an empty list. */
function AnyCards<T extends string>({ label, all, value, onChange, labels, icons, tx, columns = 3 }: { label: string; all: T[]; value: T[]; onChange: (v: T[]) => void; labels: Record<T, { ko: string; en: string }>; icons: Partial<Record<T, React.ComponentType<{ className?: string }>>>; tx: Tx; columns?: 3 | 4 }) {
  const shown = (value.length ? value : ["ANY"]) as (T | "ANY")[];
  const opts = [{ value: "ANY" as const, title: tx({ ko: "제한 없음", en: "No preference", ja: "制限なし" }), icon: Any }, ...all.map((v) => ({ value: v, title: tx(labels[v]), icon: icons[v] }))];
  return <ChoiceCards<T | "ANY"> multiple label={label} columns={columns} options={opts} value={shown} onChange={(v) => onChange(v.includes("ANY") && !shown.includes("ANY") ? [] : (v.filter((x) => x !== "ANY") as T[]))} />;
}

export function SellerStrategy({ api, company }: { api: StepApi; company: Company }) {
  const { tx } = api;
  const update = useMutate("companies.update", { silent: true });
  const [countries, setCountries] = React.useState<string[]>(company.targetCountries);
  const [types, setTypes] = React.useState<BuyerType[]>(company.preferredBuyerTypes ?? []);
  const [channels, setChannels] = React.useState<Channel[]>(company.targetChannels);
  const [categories, setCategories] = React.useState<ProductCategory[]>(company.productCategories);
  const [certs, setCerts] = React.useState<string[]>(company.certifications);
  const [capacity, setCapacity] = React.useState(company.monthlyCapacityUnits?.toString() ?? "");
  const [moqFlex, setMoqFlex] = React.useState<("YES" | "NO")[]>(company.moqNegotiable == null ? [] : [company.moqNegotiable ? "YES" : "NO"]);
  const [sample, setSample] = React.useState<("YES" | "NO")[]>(company.sampleAvailable == null ? [] : [company.sampleAvailable ? "YES" : "NO"]);
  const [error, setError] = React.useState("");
  const submit = async () => {
    setError("");
    try {
      await update.mutateAsync({ ...companyToInput(company), id: company.id, targetCountries: countries, preferredBuyerTypes: types, targetChannels: channels, productCategories: categories, certifications: certs, monthlyCapacityUnits: num(capacity), moqNegotiable: moqFlex.length ? moqFlex[0] === "YES" : null, sampleAvailable: sample.length ? sample[0] === "YES" : null });
      await api.next();
    } catch (err) { setError(errText(tx, err)); }
  };
  const L = lang(tx);
  const yesNo = (yes: string, no: string) => [{ value: "YES" as const, title: yes }, { value: "NO" as const, title: no }];
  const none = tx({ ko: "제한 없음", en: "No preference", ja: "制限なし" });

  return (
    <div>
      <Split aside={
        <Aside title={tx({ ko: "내 조건 요약", en: "Your conditions", ja: "条件のまとめ" })}>
          <div className="rounded-2xl border bg-card p-5" data-testid="strategy-summary">
            <SummaryRow label={tx({ ko: "진출 국가", en: "Target countries", ja: "進出国" })} values={countries.map((c) => countryName(c, L))} empty={tx({ ko: "아직 고르지 않음", en: "Not chosen yet", ja: "未選択" })} />
            <SummaryRow label={tx({ ko: "바이어 유형", en: "Buyer types", ja: "バイヤー種類" })} values={types.map((t) => tx(BUYER_TYPE_LABELS[t]))} empty={none} />
            <SummaryRow label={tx({ ko: "유통 채널", en: "Channels", ja: "チャネル" })} values={channels.map((c) => tx(CHANNEL_LABELS[c]))} empty={none} />
            <SummaryRow label={tx({ ko: "제품 종류", en: "Categories", ja: "カテゴリー" })} values={categories.map((c) => tx(CATEGORY_LABELS[c]))} empty={none} />
          </div>
          <UsageNotes title={tx({ ko: "이 조건은 이렇게 쓰입니다", en: "How we use this", ja: "条件の使われ方" })} items={[
            { k: tx({ ko: "추천 순서", en: "Recommendation order", ja: "推薦の順序" }), v: tx({ ko: "국가·유형·채널·제품이 맞는 바이어를 먼저 보여 드립니다.", en: "Buyers that fit your countries, types, channels and products come first.", ja: "条件に合うバイヤーを先に表示します。" }) },
            { k: tx({ ko: "추천 근거", en: "Reasons", ja: "推薦の根拠" }), v: tx({ ko: "어떤 조건이 맞고 무엇을 확인해야 하는지 바이어마다 적어 드립니다.", en: "Each buyer shows which conditions fit and what to check.", ja: "各バイヤーに一致点と確認点を表示します。" }) },
            { k: tx({ ko: "언제든 수정", en: "Change any time", ja: "いつでも変更" }), v: tx({ ko: "설정의 '바이어 조건'에서 고칠 수 있습니다.", en: "Edit under 'Buyer conditions'.", ja: "「バイヤー条件」で変更できます。" }) },
          ]} />
        </Aside>
      }>
        <Block title={tx({ ko: "진출하고 싶은 국가", en: "Where do you want to sell?", ja: "進出したい国" })} required description={tx({ ko: "여러 나라를 고를 수 있습니다.", en: "Pick as many as you like.", ja: "複数選択できます。" })}>
          <CountryPicker label={tx({ ko: "진출 국가", en: "Target countries", ja: "進出国" })} value={countries} onChange={setCountries} testId="ob-countries" />
        </Block>
        <Block title={tx({ ko: "만나고 싶은 바이어 유형", en: "Buyer types you want to meet", ja: "会いたいバイヤー" })}>
          <AnyCards label={tx({ ko: "바이어 유형", en: "Buyer types", ja: "バイヤー種類" })} all={Object.keys(BUYER_TYPE_LABELS) as BuyerType[]} value={types} onChange={setTypes} labels={BUYER_TYPE_LABELS} icons={BUYER_TYPE_ICONS} tx={tx} columns={4} />
        </Block>
        <Block title={tx({ ko: "원하는 유통 채널", en: "Channels you want", ja: "希望チャネル" })}>
          <AnyCards label={tx({ ko: "유통 채널", en: "Channels", ja: "チャネル" })} all={Object.keys(CHANNEL_LABELS) as Channel[]} value={channels} onChange={setChannels} labels={CHANNEL_LABELS} icons={CHANNEL_ICONS} tx={tx} columns={4} />
        </Block>
        <Block title={tx({ ko: "취급 제품 종류", en: "Your product categories", ja: "取扱製品" })}>
          <ChipSelect label={tx({ ko: "제품 종류", en: "Categories", ja: "カテゴリー" })} value={categories} onChange={setCategories} options={options(CATEGORY_LABELS, tx)} />
        </Block>
        <Block title={tx({ ko: "공급 규모", en: "Supply capacity", ja: "供給規模" })} description={tx({ ko: "바이어의 주문 규모와 맞는지 확인할 때 씁니다.", en: "Used to check against buyers' order sizes.", ja: "バイヤーの注文規模との照合に使います。" })}>
          <div className="grid gap-5 lg:grid-cols-3">
            <Field label={tx({ ko: "월 생산 가능 수량 (개)", en: "Monthly capacity (units)", ja: "月間生産可能数" })} htmlFor="ob-cap"><Input id="ob-cap" type="number" min={0} value={capacity} onChange={(e) => setCapacity(e.target.value)} /></Field>
            <div><p className="mb-2 text-[15px] font-medium">{tx({ ko: "최소 주문 수량 조정", en: "MOQ flexible?", ja: "MOQ調整" })}</p><ChoiceCards label={tx({ ko: "최소 주문 수량 조정", en: "MOQ flexible?", ja: "MOQ調整" })} columns={2} options={yesNo(tx({ ko: "가능", en: "Yes", ja: "可能" }), tx({ ko: "어려움", en: "No", ja: "難しい" }))} value={moqFlex} onChange={setMoqFlex} /></div>
            <div><p className="mb-2 text-[15px] font-medium">{tx({ ko: "샘플 제공", en: "Samples", ja: "サンプル" })}</p><ChoiceCards label={tx({ ko: "샘플 제공", en: "Samples", ja: "サンプル" })} columns={2} options={yesNo(tx({ ko: "가능", en: "Yes", ja: "可能" }), tx({ ko: "어려움", en: "No", ja: "難しい" }))} value={sample} onChange={setSample} /></div>
          </div>
        </Block>
        <Block title={tx({ ko: "보유 인증", en: "Certifications", ja: "保有認証" })}>
          <Field label={tx({ ko: "보유 인증", en: "Certifications", ja: "保有認証" })} htmlFor="ob-certs" hint={CERTIFICATIONS.slice(0, 6).join(", ")}><TagInput id="ob-certs" value={certs} onChange={setCerts} /></Field>
        </Block>
        <ErrorLine text={error} />
      </Split>
      <Actions api={api} primary={tx({ ko: "저장하고 바이어 찾기", en: "Save and find buyers", ja: "保存してバイヤーを探す" })} disabled={countries.length === 0} onPrimary={submit} hint={countries.length === 0 ? tx({ ko: "진출 국가를 하나 이상 골라 주세요.", en: "Choose at least one country.", ja: "国を1つ以上選んでください。" }) : undefined} />
    </div>
  );
}

// ── 4. AI buyer discovery ────────────────────────────────────
export function SellerDiscovery({ api, company }: { api: StepApi; company: Company }) {
  const { tx } = api;
  return (
    <div className="space-y-6">
      {company.approvalStatus !== "APPROVED" && <PendingNote tx={tx} />}
      <BuyerExplorer companyId={company.id} onPrepareMeeting={(id) => { api.setTarget?.(id); void api.next(); }} />
      <Actions api={api} primary={tx({ ko: "다음: 미팅 준비", en: "Next: prepare a meeting", ja: "次へ：商談準備" })} hint={tx({ ko: "마음에 드는 바이어는 저장해 두세요. 저장한 바이어는 언제든 다시 볼 수 있습니다.", en: "Save buyers you like — find them again under 'Saved buyers'.", ja: "気になるバイヤーは保存しておきましょう。" })} />
    </div>
  );
}

// ── 5. First meeting ─────────────────────────────────────────
export function SellerMeeting({ api, company }: { api: StepApi; company: Company }) {
  const { tx } = api;
  const saved = useOp("saved.list");
  const matches = useOp("matches.buyers", { companyId: company.id });
  const buyers = useOp("buyers.list");
  if (saved.isLoading || matches.isLoading || buyers.isLoading) return <LoadingRows rows={6} />;
  const byId = new Map((buyers.data ?? []).map((b) => [b.id, b]));
  const ids = [...new Set([...(api.target ? [api.target] : []), ...(saved.data ?? []).filter((s) => s.kind === "BUYER").map((s) => s.targetId), ...(matches.data ?? []).filter((m) => m.eligible).map((m) => m.buyerId)])]
    .filter((id) => { const b = byId.get(id); return b && b.acceptingMeetings && b.approvalStatus === "APPROVED"; });
  const target = ids[0];
  if (!target) return (
    <div className="space-y-6">
      <EmptyState title={tx({ ko: "지금 미팅을 요청할 수 있는 바이어가 없습니다", en: "No buyers to request right now", ja: "現在リクエストできるバイヤーはいません" })} description={tx({ ko: "나중에 '바이어 탐색'에서 언제든 요청할 수 있습니다.", en: "You can request one any time from 'Discover buyers'.", ja: "あとで「バイヤー探索」から依頼できます。" })} />
      <Actions api={api} onSkip={() => void api.next(true)} />
    </div>
  );
  return (
    <div>
      <MeetingComposer key={target} side="EXPORTER" companyId={company.id} buyerId={target}
        candidates={ids.slice(0, 12).map((id) => ({ id, name: byId.get(id)!.companyName }))}
        onChangeTarget={(id) => api.setTarget?.(id)} onSent={() => void api.next()} />
      <Actions api={api} onSkip={() => void api.next(true)} hint={tx({ ko: "지금 보내지 않아도 됩니다. 나중에 바이어 상세 화면에서 요청할 수 있습니다.", en: "No need to send now — you can request from any buyer's page later.", ja: "今送らなくても大丈夫です。" })} />
    </div>
  );
}

// ── 6. Done ──────────────────────────────────────────────────
export function SellerDone({ api, company }: { api: StepApi; company: Company }) {
  const { tx } = api;
  const products = useOp("products.list", { companyId: company.id });
  const saved = useOp("saved.list");
  const meetings = useOp("meetings.list");
  const L = lang(tx);
  const savedN = (saved.data ?? []).filter((s) => s.kind === "BUYER").length;
  const mine = (meetings.data ?? []).filter((m) => m.companyId === company.id);
  const items = [
    { key: "company", ok: true, title: tx({ ko: "브랜드 프로필", en: "Brand profile", ja: "ブランドプロフィール" }), body: company.approvalStatus === "APPROVED" ? tx({ ko: "바이어에게 공개 중", en: "Visible to buyers", ja: "バイヤーに公開中" }) : tx({ ko: "운영팀 확인 중 · 확인 후 바이어에게 공개", en: "Under review · shown to buyers once approved", ja: "運営チーム確認中" }), href: "/app/company" },
    { key: "products", ok: (products.data ?? []).length > 0, title: tx({ ko: "제품", en: "Products", ja: "製品" }), body: (products.data ?? []).length ? tx({ ko: `${products.data!.length}개 등록`, en: `${products.data!.length} listed`, ja: `${products.data!.length}件登録` }) : tx({ ko: "아직 없음", en: "None yet", ja: "まだありません" }), href: "/app/products" },
    { key: "preferences", ok: company.targetCountries.length > 0, title: tx({ ko: "바이어 조건", en: "Buyer conditions", ja: "バイヤー条件" }), body: company.targetCountries.length ? company.targetCountries.slice(0, 4).map((c) => countryName(c, L)).join(", ") + (company.targetCountries.length > 4 ? ` +${company.targetCountries.length - 4}` : "") : tx({ ko: "아직 없음", en: "Not set", ja: "未設定" }), href: "/app/preferences" },
    { key: "saved", ok: savedN > 0, title: tx({ ko: "저장한 바이어", en: "Saved buyers", ja: "保存したバイヤー" }), body: savedN ? tx({ ko: `${savedN}곳`, en: `${savedN} saved`, ja: `${savedN}社` }) : tx({ ko: "아직 없음", en: "None yet", ja: "まだありません" }), href: "/app/saved" },
    { key: "meeting", ok: mine.length > 0, title: tx({ ko: "미팅 요청", en: "Meeting requests", ja: "商談リクエスト" }), body: mine.length ? tx({ ko: `${mine.length}건 · 상대의 답을 기다리는 중`, en: `${mine.length} · waiting for a reply`, ja: `${mine.length}件 · 返答待ち` }) : tx({ ko: "보내지 않음 · 언제든 요청할 수 있습니다", en: "Not sent · request any time", ja: "未送信" }), href: "/app/buyers" },
  ];
  return <DoneView api={api} items={items} name={company.brandName} logo={company.logoUrl} photo="/images/photos/office-lobby.jpg" loading={products.isLoading || saved.isLoading || meetings.isLoading} />;
}

/** Shared last step: what is really set up, with a way back to each part. */
export function DoneView({ api, items, name, logo, photo, loading }: { api: StepApi; items: { key: string; ok: boolean; title: string; body: string; href: string }[]; name: string; logo?: string | null; photo: string; loading?: boolean }) {
  const { tx } = api;
  const { actor } = useSession();
  return (
    <div className="grid overflow-hidden rounded-3xl border bg-card lg:grid-cols-[minmax(0,1fr)_480px]">
      <div className="p-6 sm:p-10">
        <div className="flex items-center gap-4">
          <Initial name={name} src={logo} className="size-14 text-xl" />
          <div>
            <p className="text-[14px] text-muted-foreground">{actor?.name}</p>
            <p className="text-[20px] font-semibold">{name}</p>
          </div>
        </div>
        {loading ? <div className="mt-8"><LoadingRows rows={5} /></div> : (
          <ul className="mt-8 divide-y rounded-2xl border" data-testid="onboarding-summary">
            {items.map((it) => (
              <li key={it.key} className="flex items-center gap-4 px-5 py-4">
                <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", it.ok ? "bg-success-soft text-success" : "border bg-background text-subtle-foreground")} aria-hidden>{it.ok ? <Check className="size-4" /> : <span className="size-1.5 rounded-full bg-current" />}</span>
                <div className="min-w-0 flex-1"><p className="text-[15px] font-semibold">{it.title}</p><p className="truncate text-[14px] text-muted-foreground">{it.body}</p></div>
                <Button variant="ghost" size="sm" disabled={api.busy} onClick={() => void api.next(false, it.href)}>{it.ok ? tx({ ko: "보기", en: "View", ja: "表示" }) : tx({ ko: "지금 하기", en: "Do it now", ja: "今すぐ" })}</Button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-5 text-[14px] text-muted-foreground">{tx({ ko: "입력한 정보는 모두 계정에 저장되었고 언제든 고칠 수 있습니다.", en: "Everything is saved to your account and can be changed any time.", ja: "入力内容はすべて保存され、いつでも変更できます。" })}</p>
        <Button size="lg" variant="navy" className="mt-8 h-12 px-6 text-[16px]" onClick={() => void api.next()} disabled={api.busy} data-testid="onboarding-finish">{tx({ ko: "내 워크스페이스 시작하기", en: "Open my workspace", ja: "ワークスペースを開く" })}</Button>
      </div>
      <div className="relative hidden min-h-[520px] lg:block">
        <Image src={photo} alt="" fill sizes="480px" className="object-cover" />
      </div>
    </div>
  );
}

