"use client";

import * as React from "react";
import { Boxes, Building2, CalendarClock, Clock, Globe2, Handshake, HelpCircle, Package, ShoppingCart, Ship, Star, Store, Tag, Warehouse, Zap } from "lucide-react";
import { useMutate, useOp } from "@/components/providers/app-providers";
import { ChipSelect, EmptyState, ImageDropzone, LoadingRows, TagInput } from "@/components/shared";
import { Field, Input, Textarea } from "@/components/ui/primitives";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, CERTIFICATIONS, CHANNEL_LABELS, PURCHASE_TIMING_LABELS, countryName } from "@/config/catalog";
import { buyerToInput } from "@/features/buyers/buyer-profile";
import { MeetingComposer } from "@/features/meetings/meeting-composer";
import { BrandExplorer } from "@/features/partners/brand-explorer";
import { BuyerProfileCard } from "@/features/partners/profile-cards";
import { normalizeUrl } from "@/lib/utils";
import { buyerUpdateSchema } from "@/lib/validation/schemas";
import type { Buyer, BuyerType, Channel, ProductCategory, PurchaseTiming, Visibility } from "@/types/domain";
import { Aside, Block, ChoiceCards, CountryPicker, VisibilityChoice } from "./kit";
import { DoneView } from "./seller-steps";
import { Actions, ErrorLine, PendingNote, Split, SummaryRow, UsageNotes, errText, num, options, type StepApi, type Tx } from "./step-kit";

const lang = (tx: Tx) => tx({ ko: "ko", en: "en", ja: "ja" });
const TYPE_ICONS: Record<BuyerType, React.ComponentType<{ className?: string }>> = { IMPORTER: Ship, DISTRIBUTOR: Warehouse, WHOLESALER: Boxes, RETAILER: Store, ECOMMERCE: ShoppingCart, AGENT: Handshake };
const CHANNEL_ICONS: Record<Channel, React.ComponentType<{ className?: string }>> = { ONLINE_MARKETPLACE: Globe2, OWN_ECOMMERCE: ShoppingCart, OFFLINE_RETAIL: Store, DRUGSTORE: Package, DEPARTMENT_STORE: Building2, DUTY_FREE: Tag, WHOLESALE: Boxes, SALON_SPA: Star, SOCIAL_COMMERCE: Handshake };
const TIMING_ICONS: Record<PurchaseTiming, React.ComponentType<{ className?: string }>> = { NOW: Zap, WITHIN_3M: CalendarClock, WITHIN_6M: Clock, UNDECIDED: HelpCircle };

// ── 1. Company profile ───────────────────────────────────────
export function BuyerCompanyStep({ api, buyer, actorName, actorEmail, locale, timezone }: { api: StepApi; buyer: Buyer | null; actorName: string; actorEmail: string; locale: string; timezone: string }) {
  const { tx } = api;
  const create = useMutate("buyers.create", { silent: true });
  const update = useMutate("buyers.update", { silent: true });
  const [f, setF] = React.useState({ name: buyer?.companyName ?? "", website: buyer?.website ?? "", description: buyer?.description ?? "", contactName: buyer?.contact.name ?? actorName, title: buyer?.contact.title ?? "", email: buyer?.contact.email ?? actorEmail });
  const [country, setCountry] = React.useState<string[]>(buyer?.country ? [buyer.country] : []);
  const [type, setType] = React.useState<BuyerType[]>(buyer?.buyerType ? [buyer.buyerType] : []);
  const [logo, setLogo] = React.useState<string | null>(buyer?.logoUrl ?? null);
  const [error, setError] = React.useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (!country.length || !type.length) { setError(tx({ ko: "국가와 사업 유형을 골라 주세요.", en: "Please choose your country and business type.", ja: "国と事業タイプを選んでください。" })); return; }
    try {
      const base = buyer ? buyerToInput(buyer) : {
        distributionCountries: [], channels: [], brandsCarried: [], preferredCategories: [], preferredAttributes: [], priceRange: { currency: "USD" as const }, moqRange: {},
        requiredCertifications: [], mustHave: {}, sourcingPurpose: "", availability: [], acceptingMeetings: true, language: locale === "ko" ? "ko" as const : "en" as const,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || timezone,
      };
      const input = buyerUpdateSchema.parse({ ...base, companyName: f.name, country: country[0], buyerType: type[0], website: normalizeUrl(f.website) ?? "", description: f.description, logoUrl: logo, contact: { ...(buyer?.contact ?? {}), name: f.contactName, title: f.title, email: f.email.trim() } });
      if (buyer) await update.mutateAsync({ ...input, id: buyer.id }); else await create.mutateAsync(input);
      await api.next();
    } catch (err) { setError(errText(tx, err)); }
  };
  const typeOpts = (Object.keys(BUYER_TYPE_LABELS) as BuyerType[]).map((v) => ({ value: v, title: tx(BUYER_TYPE_LABELS[v]), icon: TYPE_ICONS[v] }));
  return (
    <form onSubmit={submit}>
      <Split wideAside aside={
        <Aside title={tx({ ko: "브랜드에게 보이는 모습", en: "What brands will see", ja: "ブランドに表示される内容" })}>
          <BuyerProfileCard b={{ companyName: f.name || tx({ ko: "회사명", en: "Company name", ja: "会社名" }), country: country[0] ?? "", logoUrl: logo, buyerType: type[0], website: normalizeUrl(f.website) ?? undefined, description: f.description, channels: buyer?.channels ?? [], distributionCountries: buyer?.distributionCountries ?? [], keyAccounts: buyer?.keyAccounts ?? [], brandsCarried: buyer?.brandsCarried ?? [], preferredCategories: buyer?.preferredCategories ?? [] }} />
          <p className="mt-3 text-[13px] text-muted-foreground">{tx({ ko: "입력하는 대로 바로 바뀝니다. 운영팀 확인 뒤 브랜드에게 공개됩니다.", en: "Updates as you type. Shown to brands after our team's review.", ja: "入力に合わせて更新されます。運営確認後にブランドへ公開されます。" })}</p>
        </Aside>
      }>
        <Block title={tx({ ko: "회사", en: "Company", ja: "会社" })} required>
          <div className="grid gap-5 sm:grid-cols-[140px_1fr]">
            <ImageDropzone value={logo} onChange={(r) => setLogo(r?.url ?? null)} label={tx({ ko: "로고", en: "Logo", ja: "ロゴ" })} hint={tx({ ko: "선택", en: "Optional", ja: "任意" })} aspect="aspect-square" testId="ob-buyer-logo" />
            <div className="grid content-start gap-5">
              <Field label={tx({ ko: "회사명", en: "Company name", ja: "会社名" })} htmlFor="ob-b-name"><Input id="ob-b-name" required maxLength={200} value={f.name} onChange={set("name")} /></Field>
              <Field label={tx({ ko: "홈페이지 (선택)", en: "Website (optional)", ja: "ウェブサイト（任意）" })} htmlFor="ob-b-web"><Input id="ob-b-web" inputMode="url" placeholder="example.com" maxLength={300} value={f.website} onChange={set("website")} /></Field>
            </div>
          </div>
        </Block>
        <Block title={tx({ ko: "본사 국가", en: "Headquarters", ja: "本社所在国" })} required>
          <CountryPicker single exclude={[]} label={tx({ ko: "국가", en: "Country", ja: "国" })} value={country} onChange={setCountry} testId="ob-b-country" />
        </Block>
        <Block title={tx({ ko: "사업 유형", en: "Business type", ja: "事業タイプ" })} required>
          <ChoiceCards label={tx({ ko: "사업 유형", en: "Business type", ja: "事業タイプ" })} options={typeOpts} value={type} onChange={setType} columns={3} testId="ob-b-type" />
        </Block>
        <Block title={tx({ ko: "회사 소개", en: "About your company", ja: "会社紹介" })} description={tx({ ko: "어떤 시장에서 어떤 고객에게 판매하는지 2~3문장으로 적어 주세요.", en: "Two or three sentences on your market and customers.", ja: "市場と顧客について2〜3文で。" })}>
          <Textarea aria-label={tx({ ko: "회사 소개", en: "About your company", ja: "会社紹介" })} rows={4} maxLength={5000} value={f.description} onChange={set("description")} />
        </Block>
        <Block title={tx({ ko: "담당자", en: "Your details", ja: "担当者" })} required>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label={tx({ ko: "이름", en: "Name", ja: "氏名" })} htmlFor="ob-b-contact"><Input id="ob-b-contact" required maxLength={200} value={f.contactName} onChange={set("contactName")} /></Field>
            <Field label={tx({ ko: "직책 (선택)", en: "Job title (optional)", ja: "役職（任意）" })} htmlFor="ob-b-title"><Input id="ob-b-title" maxLength={200} value={f.title} onChange={set("title")} /></Field>
            <Field label={tx({ ko: "업무용 이메일", en: "Work email", ja: "業務用メール" })} htmlFor="ob-b-email"><Input id="ob-b-email" type="email" required maxLength={200} value={f.email} onChange={set("email")} /></Field>
          </div>
        </Block>
        <ErrorLine text={error} />
      </Split>
      <Actions api={api} first form primary={tx({ ko: "저장하고 다음", en: "Save and continue", ja: "保存して次へ" })} hint={tx({ ko: "입력한 내용은 계정에 저장되어 다른 기기에서도 이어집니다.", en: "Saved to your account — continue on any device.", ja: "アカウントに保存されます。" })} />
    </form>
  );
}

function useBuyerSave(api: StepApi, buyer: Buyer) {
  const update = useMutate("buyers.update", { silent: true });
  const [error, setError] = React.useState("");
  const saveAndNext = async (patch: Partial<ReturnType<typeof buyerToInput>>) => {
    setError("");
    try { await update.mutateAsync({ ...buyerToInput(buyer), ...patch, id: buyer.id }); await api.next(); }
    catch (err) { setError(errText(api.tx, err)); }
  };
  return { error, saveAndNext };
}

// ── 2. Distribution & business profile ───────────────────────
export function BuyerDistribution({ api, buyer }: { api: StepApi; buyer: Buyer }) {
  const { tx } = api;
  const [countries, setCountries] = React.useState<string[]>(buyer.distributionCountries.length ? buyer.distributionCountries : [buyer.country]);
  const [channels, setChannels] = React.useState<Channel[]>(buyer.channels);
  const [accounts, setAccounts] = React.useState<string[]>(buyer.keyAccounts ?? []);
  const [brands, setBrands] = React.useState<string[]>(buyer.brandsCarried);
  const [stores, setStores] = React.useState(buyer.storeCount?.toString() ?? "");
  const [direct, setDirect] = React.useState<("YES" | "NO")[]>(buyer.purchasesDirectly == null ? [] : [buyer.purchasesDirectly ? "YES" : "NO"]);
  const [track, setTrack] = React.useState(buyer.importTrackRecord ?? "");
  const [trackVis, setTrackVis] = React.useState<Visibility>(buyer.visibility?.trackRecord ?? "MATCHED");
  const { error, saveAndNext } = useBuyerSave(api, buyer);
  const submit = () => saveAndNext({ distributionCountries: countries, channels, keyAccounts: accounts, brandsCarried: brands, storeCount: num(stores), purchasesDirectly: direct.length ? direct[0] === "YES" : null, importTrackRecord: track, visibility: { ...(buyer.visibility ?? { pricing: "PUBLIC", evidence: "PRIVATE" }), trackRecord: trackVis } });
  const chOpts = (Object.keys(CHANNEL_LABELS) as Channel[]).map((v) => ({ value: v, title: tx(CHANNEL_LABELS[v]), icon: CHANNEL_ICONS[v] }));
  return (
    <div>
      <Split wideAside aside={
        <Aside title={tx({ ko: "브랜드에게 보이는 모습", en: "What brands will see", ja: "ブランドに表示される内容" })}>
          <BuyerProfileCard b={{ ...buyer, channels, distributionCountries: countries, keyAccounts: accounts, brandsCarried: brands, storeCount: num(stores) }} />
        </Aside>
      }>
        <Block title={tx({ ko: "판매 채널", en: "Sales channels", ja: "販売チャネル" })} required>
          <ChoiceCards multiple label={tx({ ko: "판매 채널", en: "Sales channels", ja: "販売チャネル" })} options={chOpts} value={channels} onChange={setChannels} columns={3} testId="ob-b-channels" />
        </Block>
        <Block title={tx({ ko: "판매 국가", en: "Countries you sell in", ja: "販売国" })} required>
          <CountryPicker exclude={[]} label={tx({ ko: "판매 국가", en: "Countries you sell in", ja: "販売国" })} value={countries} onChange={setCountries} />
        </Block>
        <Block title={tx({ ko: "공개 정보", en: "Shown on your profile", ja: "公開情報" })} description={tx({ ko: "브랜드가 귀사를 판단할 때 가장 많이 보는 정보입니다. 입력 후 Enter로 추가합니다.", en: "What brands look at most. Press Enter after each item.", ja: "ブランドが最もよく見る情報です。" })}>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={tx({ ko: "주요 거래처·입점처", en: "Key accounts / retailers", ja: "主要取引先" })} htmlFor="ob-b-acc"><TagInput id="ob-b-acc" value={accounts} onChange={setAccounts} placeholder={tx({ ko: "예: Watsons, Shopee", en: "e.g. Watsons, Shopee", ja: "例：Watsons" })} /></Field>
            <Field label={tx({ ko: "취급 브랜드", en: "Brands you carry", ja: "取扱ブランド" })} htmlFor="ob-b-brands"><TagInput id="ob-b-brands" value={brands} onChange={setBrands} /></Field>
            <Field label={tx({ ko: "매장 수 (운영·공급)", en: "Stores operated or supplied", ja: "店舗数" })} htmlFor="ob-b-stores"><Input id="ob-b-stores" type="number" min={0} value={stores} onChange={(e) => setStores(e.target.value)} /></Field>
            <div><p className="mb-2 text-[15px] font-medium">{tx({ ko: "직접 매입하나요?", en: "Do you buy and hold stock?", ja: "直接仕入れますか？" })}</p>
              <ChoiceCards label={tx({ ko: "직접 매입", en: "Buys directly", ja: "直接仕入れ" })} columns={2} options={[{ value: "YES" as const, title: tx({ ko: "직접 매입", en: "Yes, we buy", ja: "はい" }) }, { value: "NO" as const, title: tx({ ko: "중개·위탁", en: "Agent / consignment", ja: "仲介・委託" }) }]} value={direct} onChange={setDirect} /></div>
          </div>
        </Block>
        <Block title={tx({ ko: "수입 실적", en: "Import track record", ja: "輸入実績" })} description={tx({ ko: "공개 범위를 직접 정할 수 있습니다. '운영팀 확인용'은 확인에만 쓰고 브랜드에게 보이지 않습니다.", en: "You decide who sees this. 'Review team only' is used for verification and never shown to brands.", ja: "公開範囲を選べます。" })}>
          <div className="mb-3"><VisibilityChoice value={trackVis} onChange={setTrackVis} tx={tx} /></div>
          <Textarea aria-label={tx({ ko: "수입 실적", en: "Import track record", ja: "輸入実績" })} rows={3} maxLength={2000} placeholder={tx({ ko: "예: 2023년부터 한국 스킨케어 5개 브랜드 수입", en: "e.g. Importing 5 Korean skincare brands since 2023", ja: "例：2023年から韓国スキンケア5ブランド輸入" })} value={track} onChange={(e) => setTrack(e.target.value)} />
        </Block>
        <ErrorLine text={error} />
      </Split>
      <Actions api={api} primary={tx({ ko: "저장하고 다음", en: "Save and continue", ja: "保存して次へ" })} disabled={countries.length === 0 || channels.length === 0} onPrimary={submit} hint={channels.length === 0 ? tx({ ko: "판매 채널을 하나 이상 골라 주세요.", en: "Choose at least one channel.", ja: "チャネルを1つ以上選んでください。" }) : undefined} />
    </div>
  );
}

// ── 3. Sourcing preferences ──────────────────────────────────
export function BuyerSourcing({ api, buyer }: { api: StepApi; buyer: Buyer }) {
  const { tx } = api;
  const [categories, setCategories] = React.useState<ProductCategory[]>(buyer.preferredCategories);
  const [attrs, setAttrs] = React.useState<string[]>(buyer.preferredAttributes);
  const [price, setPrice] = React.useState({ min: buyer.priceRange.min?.toString() ?? "", max: buyer.priceRange.max?.toString() ?? "" });
  const [moqMax, setMoqMax] = React.useState(buyer.moqRange.max?.toString() ?? "");
  const [certs, setCerts] = React.useState<string[]>(buyer.requiredCertifications);
  const [timing, setTiming] = React.useState<PurchaseTiming[]>(buyer.purchaseTiming ? [buyer.purchaseTiming] : []);
  const [purpose, setPurpose] = React.useState(buyer.sourcingPurpose);
  const { error, saveAndNext } = useBuyerSave(api, buyer);
  const submit = () => saveAndNext({ preferredCategories: categories, preferredAttributes: attrs, priceRange: { min: num(price.min), max: num(price.max), currency: "USD" }, moqRange: { ...buyer.moqRange, max: num(moqMax) }, requiredCertifications: certs, purchaseTiming: timing[0] ?? null, sourcingPurpose: purpose });
  const L = lang(tx);
  const none = tx({ ko: "제한 없음", en: "Any", ja: "制限なし" });
  const range = price.min || price.max ? `$${price.min || "0"} – ${price.max ? `$${price.max}` : "…"}` : "";
  const timingOpts = (Object.keys(PURCHASE_TIMING_LABELS) as PurchaseTiming[]).map((v) => ({ value: v, title: tx(PURCHASE_TIMING_LABELS[v]), icon: TIMING_ICONS[v] }));
  return (
    <div>
      <Split aside={
        <Aside title={tx({ ko: "소싱 조건 요약", en: "Your sourcing brief", ja: "仕入れ条件のまとめ" })}>
          <div className="rounded-2xl border bg-card p-5">
            <SummaryRow label={tx({ ko: "제품 종류", en: "Categories", ja: "カテゴリー" })} values={categories.map((c) => tx(CATEGORY_LABELS[c]))} empty={tx({ ko: "아직 고르지 않음", en: "Not chosen yet", ja: "未選択" })} />
            <SummaryRow label={tx({ ko: "선호 특성", en: "Attributes", ja: "特性" })} values={attrs} empty={none} />
            <SummaryRow label={tx({ ko: "단가 (USD)", en: "Unit price (USD)", ja: "単価（USD）" })} values={range ? [range] : []} empty={none} />
            <SummaryRow label={tx({ ko: "필요 인증", en: "Certifications", ja: "認証" })} values={certs} empty={none} />
            <SummaryRow label={tx({ ko: "판매 국가", en: "Selling in", ja: "販売国" })} values={buyer.distributionCountries.map((c) => countryName(c, L))} empty="—" />
          </div>
          <UsageNotes title={tx({ ko: "이 조건은 이렇게 쓰입니다", en: "How we use this", ja: "条件の使われ方" })} items={[
            { k: tx({ ko: "브랜드 추천", en: "Brand recommendations", ja: "ブランド推薦" }), v: tx({ ko: "카테고리·단가·최소 주문·인증이 맞는 브랜드를 먼저 보여 드립니다.", en: "Brands matching your categories, price, MOQ and certifications come first.", ja: "条件に合うブランドを先に表示します。" }) },
            { k: tx({ ko: "언제든 수정", en: "Change any time", ja: "いつでも変更" }), v: tx({ ko: "설정의 '소싱 조건'에서 고칠 수 있습니다.", en: "Edit under 'Sourcing preferences'.", ja: "「仕入れ条件」で変更できます。" }) },
          ]} />
        </Aside>
      }>
        <Block title={tx({ ko: "찾는 제품 종류", en: "Product categories", ja: "探している製品カテゴリー" })} required>
          <ChipSelect label={tx({ ko: "제품 종류", en: "Categories", ja: "カテゴリー" })} value={categories} onChange={setCategories} options={options(CATEGORY_LABELS, tx)} />
        </Block>
        <Block title={tx({ ko: "선호하는 제품 특성", en: "Preferred attributes", ja: "好みの特性" })} description={tx({ ko: "입력 후 Enter로 추가합니다.", en: "Press Enter after each item.", ja: "Enterで追加します。" })}>
          <TagInput id="ob-b-attrs" value={attrs} onChange={setAttrs} placeholder={tx({ ko: "예: 비건, 민감 피부, 선물 세트", en: "e.g. Vegan, sensitive skin, gift sets", ja: "例：ヴィーガン、敏感肌" })} />
        </Block>
        <Block title={tx({ ko: "가격과 주문 규모", en: "Price and order size", ja: "価格と注文規模" })}>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label={tx({ ko: "희망 단가 최소 (USD)", en: "Unit price from (USD)", ja: "希望単価 下限（USD）" })} htmlFor="ob-b-pmin"><Input id="ob-b-pmin" type="number" min={0} step="0.01" value={price.min} onChange={(e) => setPrice({ ...price, min: e.target.value })} /></Field>
            <Field label={tx({ ko: "희망 단가 최대 (USD)", en: "Unit price to (USD)", ja: "希望単価 上限（USD）" })} htmlFor="ob-b-pmax"><Input id="ob-b-pmax" type="number" min={0} step="0.01" value={price.max} onChange={(e) => setPrice({ ...price, max: e.target.value })} /></Field>
            <Field label={tx({ ko: "첫 주문 최대 수량", en: "Max first order (units)", ja: "初回最大注文数" })} htmlFor="ob-b-moq"><Input id="ob-b-moq" type="number" min={1} value={moqMax} onChange={(e) => setMoqMax(e.target.value)} /></Field>
          </div>
        </Block>
        <Block title={tx({ ko: "매입 시기", en: "When do you plan to buy?", ja: "仕入れ時期" })}>
          <ChoiceCards label={tx({ ko: "매입 시기", en: "Purchase timing", ja: "仕入れ時期" })} options={timingOpts} value={timing} onChange={setTiming} columns={4} />
        </Block>
        <Block title={tx({ ko: "필요한 인증", en: "Required certifications", ja: "必要な認証" })}>
          <Field label={tx({ ko: "필요한 인증", en: "Required certifications", ja: "必要な認証" })} htmlFor="ob-b-certs" hint={CERTIFICATIONS.slice(0, 6).join(", ")}><TagInput id="ob-b-certs" value={certs} onChange={setCerts} /></Field>
        </Block>
        <Block title={tx({ ko: "찾는 제품 설명", en: "Anything else brands should know", ja: "補足" })}>
          <Textarea aria-label={tx({ ko: "찾는 제품 설명", en: "Sourcing notes", ja: "補足" })} rows={3} maxLength={5000} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
        </Block>
        <ErrorLine text={error} />
      </Split>
      <Actions api={api} primary={tx({ ko: "저장하고 브랜드 보기", en: "Save and discover brands", ja: "保存してブランドを見る" })} disabled={categories.length === 0} onPrimary={submit} hint={categories.length === 0 ? tx({ ko: "제품 종류를 하나 이상 골라 주세요.", en: "Choose at least one category.", ja: "カテゴリーを1つ以上選んでください。" }) : undefined} />
    </div>
  );
}

// ── 4. Brand discovery ───────────────────────────────────────
export function BuyerDiscovery({ api, buyer }: { api: StepApi; buyer: Buyer }) {
  const { tx } = api;
  return (
    <div className="space-y-6">
      {buyer.approvalStatus !== "APPROVED" && <PendingNote tx={tx} buyer />}
      <BrandExplorer onPrepareMeeting={(id) => { api.setTarget?.(id); void api.next(); }} />
      <Actions api={api} primary={tx({ ko: "다음: 미팅 준비", en: "Next: prepare a meeting", ja: "次へ：商談準備" })} hint={tx({ ko: "마음에 드는 브랜드는 저장해 두세요.", en: "Save brands you like — they stay in 'Saved brands'.", ja: "気になるブランドは保存しておきましょう。" })} />
    </div>
  );
}

// ── 5. First meeting ─────────────────────────────────────────
export function BuyerMeetingStep({ api, buyer }: { api: StepApi; buyer: Buyer }) {
  const { tx } = api;
  const saved = useOp("saved.list");
  const matches = useOp("matches.companies");
  const companies = useOp("companies.list");
  if (saved.isLoading || matches.isLoading || companies.isLoading) return <LoadingRows rows={6} />;
  const byId = new Map((companies.data ?? []).map((c) => [c.id, c]));
  const ids = [...new Set([...(api.target ? [api.target] : []), ...(saved.data ?? []).filter((s) => s.kind === "COMPANY").map((s) => s.targetId), ...(matches.data ?? []).filter((m) => m.eligible).map((m) => m.companyId)])]
    .filter((id) => byId.get(id)?.approvalStatus === "APPROVED");
  const target = ids[0];
  if (!target) return (
    <div className="space-y-6">
      <EmptyState title={tx({ ko: "지금 미팅을 요청할 수 있는 브랜드가 없습니다", en: "No brands to request right now", ja: "現在リクエストできるブランドはありません" })} description={tx({ ko: "나중에 '브랜드 탐색'에서 언제든 요청할 수 있습니다.", en: "You can request one any time from 'Discover brands'.", ja: "あとで「ブランド探索」から依頼できます。" })} />
      <Actions api={api} onSkip={() => void api.next(true)} />
    </div>
  );
  return (
    <div>
      <MeetingComposer key={target} side="BUYER" companyId={target} buyerId={buyer.id}
        candidates={ids.slice(0, 12).map((id) => ({ id, name: byId.get(id)!.brandName }))}
        onChangeTarget={(id) => api.setTarget?.(id)} onSent={() => void api.next()} />
      <Actions api={api} onSkip={() => void api.next(true)} hint={tx({ ko: "지금 보내지 않아도 됩니다.", en: "No need to send now — request from any brand page later.", ja: "今送らなくても大丈夫です。" })} />
    </div>
  );
}

// ── 6. Welcome ───────────────────────────────────────────────
export function BuyerDone({ api, buyer }: { api: StepApi; buyer: Buyer }) {
  const { tx } = api;
  const saved = useOp("saved.list");
  const meetings = useOp("meetings.list");
  const savedN = (saved.data ?? []).filter((s) => s.kind === "COMPANY").length;
  const mine = (meetings.data ?? []).filter((m) => m.buyerId === buyer.id);
  const items = [
    { key: "company", ok: true, title: tx({ ko: "회사 프로필", en: "Company profile", ja: "会社プロフィール" }), body: buyer.approvalStatus === "APPROVED" ? tx({ ko: "브랜드에게 공개 중", en: "Visible to brands", ja: "ブランドに公開中" }) : tx({ ko: "운영팀 확인 중 · 확인 후 브랜드에게 공개", en: "Under review · shown to brands once approved", ja: "運営チーム確認中" }), href: "/app/profile" },
    { key: "distribution", ok: buyer.channels.length > 0, title: tx({ ko: "유통 정보", en: "Distribution profile", ja: "流通情報" }), body: buyer.channels.map((c) => tx(CHANNEL_LABELS[c])).slice(0, 3).join(", ") || tx({ ko: "아직 없음", en: "Not set", ja: "未設定" }), href: "/app/distribution" },
    { key: "sourcing", ok: buyer.preferredCategories.length > 0, title: tx({ ko: "소싱 조건", en: "Sourcing preferences", ja: "仕入れ条件" }), body: buyer.preferredCategories.map((c) => tx(CATEGORY_LABELS[c])).slice(0, 3).join(", ") || tx({ ko: "아직 없음", en: "Not set", ja: "未設定" }), href: "/app/sourcing" },
    { key: "saved", ok: savedN > 0, title: tx({ ko: "저장한 브랜드", en: "Saved brands", ja: "保存したブランド" }), body: savedN ? tx({ ko: `${savedN}곳`, en: `${savedN} saved`, ja: `${savedN}社` }) : tx({ ko: "아직 없음", en: "None yet", ja: "まだありません" }), href: "/app/saved" },
    { key: "meeting", ok: mine.length > 0, title: tx({ ko: "미팅 요청", en: "Meeting requests", ja: "商談リクエスト" }), body: mine.length ? tx({ ko: `${mine.length}건 · 답을 기다리는 중`, en: `${mine.length} · waiting for a reply`, ja: `${mine.length}件 · 返答待ち` }) : tx({ ko: "보내지 않음 · 언제든 요청할 수 있습니다", en: "Not sent · request any time", ja: "未送信" }), href: "/app/discover" },
  ];
  return <DoneView api={api} items={items} name={buyer.companyName} logo={buyer.logoUrl} photo="/images/photos/retail-shelves.jpg" loading={saved.isLoading || meetings.isLoading} />;
}
