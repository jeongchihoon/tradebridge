"use client";

import * as React from "react";
import { AlertCircle, Boxes, Building2, CalendarClock, Clock, Globe2, Handshake, HelpCircle, Package, ShoppingCart, Ship, Star, Store, Tag, Warehouse, Zap } from "lucide-react";
import { useMutate, useOp } from "@/components/providers/app-providers";
import { ChipMulti, Combobox, FieldShell, GuidedTextarea, MoneyInput, QuantityInput, RepeatableField, Segmented, TagField, TextField, UrlField } from "@/components/ui/fields";
import { LogoUploader } from "@/components/ui/media";
import { Switch } from "@/components/ui/overlay";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, CERTIFICATIONS, CHANNEL_LABELS, PURCHASE_TIMING_LABELS, countryName } from "@/config/catalog";
import { buyerToInput } from "@/features/buyers/buyer-profile";
import { BuyerProfileCard } from "@/features/partners/profile-cards";
import { normalizeUrl } from "@/lib/utils";
import { buyerUpdateSchema } from "@/lib/validation/schemas";
import type { Buyer, BuyerType, Channel, Currency, ProductCategory, PurchaseTiming, Visibility } from "@/types/domain";
import { Aside, Block, ChoiceCards, CountryPicker, VisibilityChoice } from "./kit";
import { useCountryGroups } from "@/components/shared/country-picker";
import { CompanyNumberField, companyNumberError } from "@/features/verification/company-check";
import { Actions, DemoFill, ErrorLine, Split, SummaryRow, UsageNotes, errText, num, options, submitWith, useStepDraft, type StepApi, type Tx } from "./step-kit";

const lang = (tx: Tx) => tx({ ko: "ko", en: "en", ja: "ja" });
const TYPE_ICONS: Record<BuyerType, React.ComponentType<{ className?: string }>> = { IMPORTER: Ship, DISTRIBUTOR: Warehouse, WHOLESALER: Boxes, RETAILER: Store, ECOMMERCE: ShoppingCart, AGENT: Handshake };
const CHANNEL_ICONS: Record<Channel, React.ComponentType<{ className?: string }>> = { ONLINE_MARKETPLACE: Globe2, OWN_ECOMMERCE: ShoppingCart, OFFLINE_RETAIL: Store, DRUGSTORE: Package, DEPARTMENT_STORE: Building2, DUTY_FREE: Tag, WHOLESALE: Boxes, SALON_SPA: Star, SOCIAL_COMMERCE: Handshake };
const TYPE_BODY: Record<BuyerType, { ko: string; en: string; ja: string }> = {
  IMPORTER: { ko: "직접 수입·통관을 맡습니다", en: "We import and clear customs", ja: "輸入・通関を担当" },
  DISTRIBUTOR: { ko: "여러 매장에 공급합니다", en: "We supply many stores", ja: "多店舗へ供給" },
  WHOLESALER: { ko: "대량으로 사서 도매합니다", en: "We buy in bulk to resell", ja: "大量仕入れ・卸売" },
  RETAILER: { ko: "자체 매장에서 판매합니다", en: "We sell in our own stores", ja: "自社店舗で販売" },
  ECOMMERCE: { ko: "온라인으로 판매합니다", en: "We sell online", ja: "オンライン販売" },
  AGENT: { ko: "거래를 연결하고 수수료를 받습니다", en: "We broker deals for a fee", ja: "取引を仲介" },
};
const TIMING_ICONS: Record<PurchaseTiming, React.ComponentType<{ className?: string }>> = { NOW: Zap, WITHIN_3M: CalendarClock, WITHIN_6M: Clock, UNDECIDED: HelpCircle };

// ── 1. Company profile ───────────────────────────────────────
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function BuyerCompanyStep({ api, buyer, actorName, actorEmail, locale, timezone }: { api: StepApi; buyer: Buyer | null; actorName: string; actorEmail: string; locale: string; timezone: string }) {
  const { tx } = api;
  const create = useMutate("buyers.create", { silent: true });
  const update = useMutate("buyers.update", { silent: true });
  const [f, setF] = React.useState({ name: buyer?.companyName ?? "", website: buyer?.website ?? "", description: buyer?.description ?? "", contactName: buyer?.contact.name ?? actorName, title: buyer?.contact.title ?? "", email: buyer?.contact.email ?? actorEmail });
  const savedIdn = useOp("verification.identity.get", undefined, { enabled: !!buyer });
  const saveIdn = useMutate("verification.identity.save", { silent: true });
  const [reg, setReg] = React.useState("");
  const [regLoaded, setRegLoaded] = React.useState<unknown>(null);
  if (savedIdn.data && savedIdn.data !== regLoaded) { setRegLoaded(savedIdn.data); setReg(savedIdn.data.registrationNumber); }
  const [country, setCountry] = React.useState<string[]>(buyer?.country ? [buyer.country] : []);
  const [type, setType] = React.useState<BuyerType[]>(buyer?.buyerType ? [buyer.buyerType] : []);
  const [logo, setLogo] = React.useState<string | null>(buyer?.logoUrl ?? null);
  useStepDraft(api, { f: { ...f, contactName: undefined, email: undefined }, country, type }, (d) => {
    if (d.f && typeof d.f === "object") setF((old) => ({ ...old, ...(d.f as Partial<typeof f>) }));
    if (Array.isArray(d.country)) setCountry(d.country as string[]);
    if (Array.isArray(d.type)) setType(d.type as BuyerType[]);
  });
  const [errs, setErrs] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState("");
  const setV = (k: keyof typeof f, id?: string) => (v: string) => { setF((x) => ({ ...x, [k]: v })); if (id && errs[id]) setErrs({ ...errs, [id]: "" }); };
  const submit = async () => {
    setError("");
    const e: Record<string, string> = {};
    if (!f.name.trim()) e["ob-b-name"] = tx({ ko: "회사명을 입력해 주세요.", en: "Enter your company name.", ja: "会社名を入力してください。" });
    if (f.website.trim() && !normalizeUrl(f.website)) e["ob-b-web"] = tx({ ko: "주소 형식을 확인해 주세요. 예: company.com", en: "Check the address, e.g. company.com", ja: "アドレスを確認してください。" });
    if (!country.length) e["ob-b-hq"] = tx({ ko: "본사가 있는 나라를 골라 주세요.", en: "Choose the country your head office is in.", ja: "本社所在国を選んでください。" });
    if (!type.length) e["ob-b-typeerr"] = tx({ ko: "회사 유형을 하나 골라 주세요. 브랜드가 거래 방식을 판단하는 기준입니다.", en: "Choose your business type. Brands use it to understand how you trade.", ja: "事業タイプを選んでください。" });
    if (!f.contactName.trim()) e["ob-b-contact"] = tx({ ko: "담당자 이름을 입력해 주세요.", en: "Enter your name.", ja: "氏名を入力してください。" });
    const regErr = companyNumberError(tx, country[0] ?? "", reg);
    if (regErr) e["ob-b-reg"] = regErr;
    if (!EMAIL_RE.test(f.email.trim())) e["ob-b-email"] = tx({ ko: "이메일 형식이 올바르지 않습니다. 예: name@company.com", en: "That email doesn't look right, e.g. name@company.com", ja: "メール形式が正しくありません。" });
    if (Object.keys(e).length) {
      setErrs(e);
      const first = ["ob-b-name", "ob-b-web", "ob-b-hq", "ob-b-reg", "ob-b-typeerr", "ob-b-contact", "ob-b-email"].find((k) => e[k]);
      requestAnimationFrame(() => { const el = document.getElementById(first!); el?.scrollIntoView({ block: "center", behavior: "smooth" }); el?.focus?.({ preventScroll: true }); });
      return;
    }
    try {
      const base = buyer ? buyerToInput(buyer) : {
        distributionCountries: [], channels: [], brandsCarried: [], preferredCategories: [], preferredAttributes: [], priceRange: { currency: "USD" as const }, moqRange: {},
        requiredCertifications: [], mustHave: {}, sourcingPurpose: "", availability: [], acceptingMeetings: true, language: locale === "ko" ? "ko" as const : "en" as const,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || timezone,
      };
      const input = buyerUpdateSchema.parse({ ...base, companyName: f.name.trim(), country: country[0], buyerType: type[0], website: normalizeUrl(f.website) ?? "", description: f.description, logoUrl: logo, contact: { ...(buyer?.contact ?? {}), name: f.contactName.trim(), title: f.title, email: f.email.trim() } });
      if (buyer) await update.mutateAsync({ ...input, id: buyer.id }); else await create.mutateAsync(input);
      // Registry check runs in the background while the next steps are filled in.
      if (reg.trim()) saveIdn.mutate({ registrationNumber: reg.trim() });
      await api.next();
    } catch (err) { setError(errText(tx, err)); }
  };
  const typeOpts = (Object.keys(BUYER_TYPE_LABELS) as BuyerType[]).map((v) => ({ value: v, title: tx(BUYER_TYPE_LABELS[v]), body: tx(TYPE_BODY[v]), icon: TYPE_ICONS[v] }));
  const countryGroups = useCountryGroups();
  const preview = React.useMemo(() => ({ companyName: f.name || tx({ ko: "회사명", en: "Company name", ja: "会社名" }), country: country[0] ?? "", logoUrl: logo, buyerType: type[0], website: normalizeUrl(f.website) ?? undefined, description: f.description, channels: buyer?.channels ?? [], distributionCountries: buyer?.distributionCountries ?? [], keyAccounts: buyer?.keyAccounts ?? [], brandsCarried: buyer?.brandsCarried ?? [], preferredCategories: buyer?.preferredCategories ?? [] }), [f, country, logo, type, buyer, tx]);
  return (
    <form id={api.formId} onSubmit={submitWith(api, submit)} noValidate>
      <Split scene="buyerCompany" wideAside aside={
        <Aside title={tx({ ko: "브랜드에게 보이는 회사 프로필", en: "What brands will see", ja: "ブランドに表示される内容" })}>
          <BuyerProfileCard b={preview} className="shadow-[var(--shadow-lift)]" />
          <p className="mt-4 text-[14px] leading-relaxed text-muted-foreground">{tx({ ko: "입력하는 대로 바로 반영됩니다. 운영팀 확인 뒤 브랜드에게 공개됩니다.", en: "Updates as you type. Shown to brands after our team's review.", ja: "入力に合わせて更新されます。運営確認後にブランドへ公開されます。" })}</p>
        </Aside>
      }>
        <DemoFill api={api} onFill={() => {
          setF((x) => ({ ...x, name: "Lumen Retail GmbH", website: "lumen-retail.example", description: tx({ ko: "독일 드럭스토어와 온라인몰에 화장품을 공급합니다. (체험용 가상 회사)", en: "Supplies cosmetics to drugstores and online shops in Germany. (Fictional demo company)", ja: "ドイツのドラッグストアとECに化粧品を供給しています。（体験用の架空の会社）" }), contactName: x.contactName || "Anna Weber", title: x.title || "Head of Buying" }));
          setCountry(["DE"]); setType(["DISTRIBUTOR"]); setReg("DE123456789"); setErrs({});
        }} />
        <Block title={tx({ ko: "회사 정보", en: "Company", ja: "会社情報" })} required>
          <div className="grid gap-6">
            <LogoUploader value={logo} onChange={setLogo} name={f.name} testId="ob-buyer-logo" />
            <FieldShell label={tx({ ko: "회사명", en: "Company name", ja: "会社名" })} htmlFor="ob-b-name" tag="required" error={errs["ob-b-name"]}>
              <TextField id="ob-b-name" autoComplete="organization" maxLength={200} value={f.name} onChange={(e) => setV("name", "ob-b-name")(e.target.value)} invalid={!!errs["ob-b-name"]} aria-required />
            </FieldShell>
            <div className="grid gap-6 sm:grid-cols-2">
              <FieldShell label={tx({ ko: "본사 국가", en: "Head office country", ja: "本社所在国" })} htmlFor="ob-b-hq" tag="required" error={errs["ob-b-hq"]}>
                <Combobox id="ob-b-hq" testId="ob-b-country" label={tx({ ko: "본사 국가", en: "Head office country", ja: "本社所在国" })} groups={countryGroups} value={country} onChange={(v) => { setCountry(v); setErrs((x) => ({ ...x, "ob-b-hq": "" })); }} invalid={!!errs["ob-b-hq"]}
                  placeholder={tx({ ko: "국가 선택", en: "Choose a country", ja: "国を選択" })} searchPlaceholder={tx({ ko: "국가 검색", en: "Search countries", ja: "国を検索" })} />
              </FieldShell>
              <FieldShell label={tx({ ko: "웹사이트", en: "Website", ja: "ウェブサイト" })} htmlFor="ob-b-web" tag="optional" error={errs["ob-b-web"]}>
                <UrlField id="ob-b-web" placeholder="company.com" maxLength={300} value={f.website} onChange={setV("website", "ob-b-web")} invalid={!!errs["ob-b-web"]} />
              </FieldShell>
              <div className="sm:col-span-2">
                <CompanyNumberField id="ob-b-reg" country={country[0] ?? ""} value={reg} onChange={(v) => { setReg(v); setErrs((x) => ({ ...x, "ob-b-reg": "" })); }} error={errs["ob-b-reg"]}
                  onBlur={() => setErrs((x) => ({ ...x, "ob-b-reg": companyNumberError(tx, country[0] ?? "", reg) }))} />
              </div>
            </div>
          </div>
        </Block>
        <Block required title={tx({ ko: "회사 유형", en: "Business type", ja: "事業タイプ" })} description={tx({ ko: "가장 가까운 하나를 골라 주세요. 판매 채널은 다음 단계에서 따로 고릅니다.", en: "Pick the closest one. You'll choose sales channels separately in the next step.", ja: "最も近いものを1つ選んでください。販売チャネルは次のステップで選びます。" })}>
          <span id="ob-b-typeerr" tabIndex={-1} />
          <ChoiceCards label={tx({ ko: "회사 유형", en: "Business type", ja: "事業タイプ" })} options={typeOpts} value={type} onChange={(v) => { setType(v); setErrs((x) => ({ ...x, "ob-b-typeerr": "" })); }} columns={3} testId="ob-b-type" />
          {errs["ob-b-typeerr"] && <p role="alert" className="mt-3 flex items-center gap-1.5 text-[14px] text-danger"><AlertCircle className="size-4" aria-hidden />{errs["ob-b-typeerr"]}</p>}
        </Block>
        <Block later title={tx({ ko: "회사 소개", en: "About your company", ja: "会社紹介" })} description={tx({ ko: "어떤 시장에서 어떤 고객에게 판매하는지 알려 주세요.", en: "Tell brands which market and customers you serve.", ja: "市場と顧客について教えてください。" })}>
          <GuidedTextarea aria-label={tx({ ko: "회사 소개", en: "About your company", ja: "会社紹介" })} rows={4} max={2000} value={f.description} onChange={setV("description")}
            placeholder={tx({ ko: "예: 캐나다 동부 드럭스토어 120곳에 스킨케어를 공급합니다.", en: "e.g. We supply skincare to 120 drugstores across Eastern Canada.", ja: "例：カナダ東部のドラッグストア120店舗にスキンケアを供給。" })}
            prompts={[
              { label: tx({ ko: "시장", en: "Market", ja: "市場" }), start: tx({ ko: "주요 시장은 ", en: "Our main market is ", ja: "主な市場は" }) },
              { label: tx({ ko: "고객", en: "Customers", ja: "顧客" }), start: tx({ ko: "주요 고객은 ", en: "Our customers are ", ja: "主な顧客は" }) },
              { label: tx({ ko: "규모", en: "Scale", ja: "規模" }), start: tx({ ko: "현재 규모는 ", en: "Today we ", ja: "現在の規模は" }) },
            ]} />
        </Block>
        <Block required title={tx({ ko: "담당자", en: "Your details", ja: "担当者" })} description={tx({ ko: "미팅 요청과 알림을 받을 연락처입니다. 상대에게는 미팅이 확정된 뒤에만 보입니다.", en: "Where meeting requests go. Shown to brands only after a meeting is confirmed.", ja: "商談の連絡先です。商談確定後にのみ相手に表示されます。" })}>
          <div className="grid gap-6 sm:grid-cols-2">
            <FieldShell label={tx({ ko: "이름", en: "Name", ja: "氏名" })} htmlFor="ob-b-contact" tag="required" error={errs["ob-b-contact"]}>
              <TextField id="ob-b-contact" autoComplete="name" maxLength={200} value={f.contactName} onChange={(e) => setV("contactName", "ob-b-contact")(e.target.value)} invalid={!!errs["ob-b-contact"]} aria-required />
            </FieldShell>
            <FieldShell label={tx({ ko: "직책", en: "Job title", ja: "役職" })} htmlFor="ob-b-title" tag="optional">
              <TextField id="ob-b-title" autoComplete="organization-title" maxLength={200} value={f.title} onChange={(e) => setV("title")(e.target.value)} />
            </FieldShell>
            <FieldShell className="sm:col-span-2" label={tx({ ko: "업무용 이메일", en: "Work email", ja: "業務用メール" })} htmlFor="ob-b-email" tag="required" error={errs["ob-b-email"]}>
              <TextField id="ob-b-email" type="email" autoComplete="email" maxLength={200} value={f.email} onChange={(e) => setV("email", "ob-b-email")(e.target.value)} invalid={!!errs["ob-b-email"]} aria-required />
            </FieldShell>
          </div>
        </Block>
        <ErrorLine text={error} />
      </Split>
      <Actions api={api} first form primary={tx({ ko: "저장하고 다음", en: "Save and continue", ja: "保存して次へ" })} hint={tx({ ko: "입력한 내용은 계정에 저장되어 다른 기기에서도 이어집니다.", en: "Saved to your account. Continue on any device.", ja: "アカウントに保存されます。" })} />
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
  const full = !!api.edit;
  const [countries, setCountries] = React.useState<string[]>(buyer.distributionCountries.length ? buyer.distributionCountries : [buyer.country]);
  const [channels, setChannels] = React.useState<Channel[]>(buyer.channels);
  const [accounts, setAccounts] = React.useState<string[]>(buyer.keyAccounts ?? []);
  const [brands, setBrands] = React.useState<string[]>(buyer.brandsCarried);
  const [stores, setStores] = React.useState(buyer.storeCount?.toString() ?? "");
  const [direct, setDirect] = React.useState<"YES" | "NO" | null>(buyer.purchasesDirectly == null ? null : buyer.purchasesDirectly ? "YES" : "NO");
  const [track, setTrack] = React.useState(buyer.importTrackRecord ?? "");
  const [trackVis, setTrackVis] = React.useState<Visibility>(buyer.visibility?.trackRecord ?? "MATCHED");
  useStepDraft(api, { countries, channels, accounts, brands, stores, direct, track, trackVis }, (d) => {
    if (Array.isArray(d.countries)) setCountries(d.countries as string[]);
    if (Array.isArray(d.channels)) setChannels(d.channels as Channel[]);
    if (Array.isArray(d.accounts)) setAccounts(d.accounts as string[]);
    if (Array.isArray(d.brands)) setBrands(d.brands as string[]);
    if (typeof d.stores === "string") setStores(d.stores);
    if (d.direct === "YES" || d.direct === "NO") setDirect(d.direct);
    if (typeof d.track === "string") setTrack(d.track);
    if (typeof d.trackVis === "string") setTrackVis(d.trackVis as Visibility);
  });
  const { error, saveAndNext } = useBuyerSave(api, buyer);
  const submit = () => saveAndNext({ distributionCountries: countries, channels, keyAccounts: accounts.map((a) => a.trim()).filter(Boolean), brandsCarried: brands, storeCount: num(stores), purchasesDirectly: direct == null ? null : direct === "YES", importTrackRecord: track, visibility: { ...(buyer.visibility ?? { pricing: "PUBLIC", evidence: "PRIVATE" }), trackRecord: trackVis } });
  const chOpts = (Object.keys(CHANNEL_LABELS) as Channel[]).map((v) => ({ value: v, title: tx(CHANNEL_LABELS[v]), icon: CHANNEL_ICONS[v] }));
  const preview = React.useMemo(() => ({ ...buyer, channels, distributionCountries: countries, keyAccounts: accounts.map((a) => a.trim()).filter(Boolean), brandsCarried: brands, storeCount: num(stores) }), [buyer, channels, countries, accounts, brands, stores]);
  return (
    <form id={api.formId} onSubmit={submitWith(api, submit)} noValidate>
      <Split scene="buyerDistribution" wideAside aside={
        <Aside title={tx({ ko: "브랜드에게 보이는 회사 프로필", en: "What brands will see", ja: "ブランドに表示される内容" })}>
          <BuyerProfileCard b={preview} className="shadow-[var(--shadow-lift)]" />
        </Aside>
      }>
        <DemoFill api={api} onFill={() => { setChannels(["DRUGSTORE", "ONLINE_MARKETPLACE"]); setCountries(["DE", "AT"]); }} />
        <Block required title={tx({ ko: "판매 채널", en: "Sales channels", ja: "販売チャネル" })} description={tx({ ko: "실제로 판매하는 곳을 모두 골라 주세요.", en: "Pick every channel you actually sell through.", ja: "実際に販売しているチャネルをすべて選んでください。" })}
          aside={<span className="text-[13px] tabular-nums text-muted-foreground">{tx({ ko: `${channels.length}개 선택`, en: `${channels.length} selected`, ja: `${channels.length}件選択` })}</span>}>
          <ChoiceCards multiple compact label={tx({ ko: "판매 채널", en: "Sales channels", ja: "販売チャネル" })} options={chOpts} value={channels} onChange={setChannels} columns={3} testId="ob-b-channels" />
        </Block>
        <Block required title={tx({ ko: "판매 국가", en: "Countries you sell in", ja: "販売国" })}>
          <CountryPicker exclude={[]} label={tx({ ko: "판매 국가", en: "Countries you sell in", ja: "販売国" })} value={countries} onChange={setCountries} />
        </Block>
        {/* Extra detail belongs to the profile pages; the setup asks only what matching needs. */}
        {full && <Block later title={tx({ ko: "거래처와 규모", en: "Accounts and scale", ja: "取引先と規模" })} description={tx({ ko: "브랜드가 귀사를 판단할 때 가장 많이 보는 정보입니다.", en: "What brands look at most when deciding.", ja: "ブランドが最もよく見る情報です。" })}>
          <div className="grid gap-7">
            <FieldShell label={tx({ ko: "주요 거래처·입점처", en: "Key accounts / retailers", ja: "主要取引先" })} htmlFor="ob-b-acc" tag="optional">
              <RepeatableField idPrefix="ob-b-acc" value={accounts} onChange={setAccounts} placeholder={tx({ ko: "예: Watsons Singapore", en: "e.g. Watsons Singapore", ja: "例：Watsons Singapore" })} addLabel={tx({ ko: "거래처 추가", en: "Add account", ja: "取引先を追加" })} />
            </FieldShell>
            <FieldShell label={tx({ ko: "취급 브랜드", en: "Brands you carry", ja: "取扱ブランド" })} htmlFor="ob-b-brands" tag="optional" hint={tx({ ko: "입력 후 Enter", en: "Press Enter after each", ja: "入力後Enter" })}>
              <TagField id="ob-b-brands" value={brands} onChange={setBrands} placeholder={tx({ ko: "브랜드 이름", en: "Brand name", ja: "ブランド名" })} />
            </FieldShell>
            <div className="grid gap-6 md:grid-cols-2">
              <FieldShell label={tx({ ko: "매장 수(운영·공급)", en: "Stores operated or supplied", ja: "店舗数" })} htmlFor="ob-b-stores" tag="optional">
                <QuantityInput id="ob-b-stores" value={stores} onChange={setStores} min={0} step={10} unit={tx({ ko: "곳", en: "stores", ja: "店" })} placeholder="0" />
              </FieldShell>
              <FieldShell label={tx({ ko: "직접 매입하나요?", en: "Do you buy and hold stock?", ja: "直接仕入れますか？" })} tag="optional">
                <Segmented label={tx({ ko: "직접 매입", en: "Buys directly", ja: "直接仕入れ" })} value={direct} onChange={setDirect} options={[{ value: "YES", label: tx({ ko: "직접 매입", en: "Yes, we buy", ja: "はい" }) }, { value: "NO", label: tx({ ko: "중개·위탁", en: "Agent / consignment", ja: "仲介・委託" }) }]} />
              </FieldShell>
            </div>
          </div>
        </Block>}
        {full && <Block later title={tx({ ko: "수입 실적", en: "Import track record", ja: "輸入実績" })} aside={<VisibilityChoice value={trackVis} onChange={setTrackVis} tx={tx} />} description={tx({ ko: "공개 범위를 직접 정할 수 있습니다. '비공개'는 운영팀 확인에만 쓰입니다.", en: "You decide who sees this. 'Private' is used only for our review.", ja: "公開範囲を選べます。" })}>
          <GuidedTextarea aria-label={tx({ ko: "수입 실적", en: "Import track record", ja: "輸入実績" })} rows={3} max={2000} value={track} onChange={setTrack} placeholder={tx({ ko: "예: 2023년부터 한국 스킨케어 5개 브랜드 수입", en: "e.g. Importing 5 Korean skincare brands since 2023", ja: "例：2023年から韓国スキンケア5ブランド輸入" })} />
        </Block>}
        <ErrorLine text={error} />
      </Split>
      <Actions api={api} form primary={tx({ ko: "저장하고 다음", en: "Save and continue", ja: "保存して次へ" })} disabled={countries.length === 0 || channels.length === 0} hint={channels.length === 0 ? tx({ ko: "판매 채널을 하나 이상 골라 주세요.", en: "Choose at least one channel.", ja: "チャネルを1つ以上選んでください。" }) : countries.length === 0 ? tx({ ko: "판매 국가를 하나 이상 골라 주세요.", en: "Choose at least one country.", ja: "国を1つ以上選んでください。" }) : undefined} />
    </form>
  );
}

// ── 3. Sourcing preferences ──────────────────────────────────
const ATTRS = [
  { ko: "비건", en: "Vegan", ja: "ヴィーガン" }, { ko: "민감 피부", en: "Sensitive skin", ja: "敏感肌" }, { ko: "클린 뷰티", en: "Clean beauty", ja: "クリーンビューティー" }, { ko: "무향", en: "Fragrance-free", ja: "無香料" },
  { ko: "선물 세트", en: "Gift sets", ja: "ギフトセット" }, { ko: "할랄", en: "Halal", ja: "ハラール" }, { ko: "친환경 포장", en: "Eco packaging", ja: "エコ包装" }, { ko: "남성용", en: "For men", ja: "男性用" }, { ko: "대용량", en: "Large size", ja: "大容量" },
];
const OTHER = "OTHER" as const;
export function BuyerSourcing({ api, buyer }: { api: StepApi; buyer: Buyer }) {
  const { tx } = api;
  const full = !!api.edit;
  const [categories, setCategories] = React.useState<ProductCategory[]>(buyer.preferredCategories);
  const [attrs, setAttrs] = React.useState<string[]>(buyer.preferredAttributes);
  const [price, setPrice] = React.useState({ min: buyer.priceRange.min?.toString() ?? "", max: buyer.priceRange.max?.toString() ?? "" });
  const [currency, setCurrency] = React.useState<Currency>(buyer.priceRange.currency ?? "USD");
  const [moqMax, setMoqMax] = React.useState(buyer.moqRange.max?.toString() ?? "");
  const [certs, setCerts] = React.useState<string[]>(buyer.requiredCertifications);
  const [timing, setTiming] = React.useState<PurchaseTiming[]>(buyer.purchaseTiming ? [buyer.purchaseTiming] : []);
  const [purpose, setPurpose] = React.useState(buyer.sourcingPurpose);
  // "기타": a product type outside the list, in the buyer's own words.
  const [otherOn, setOtherOn] = React.useState(!!buyer.preferredCategoryOther);
  const [other, setOther] = React.useState(buyer.preferredCategoryOther ?? "");
  const [otherErr, setOtherErr] = React.useState("");
  // "Taking meeting requests": asked once at sign-up (onboarding only); afterwards the switch lives on the Meetings page.
  const [taking, setTaking] = React.useState(buyer.acceptingMeetings);
  useStepDraft(api, { categories, attrs, price, currency, moqMax, certs, timing, purpose, otherOn, other, taking }, (d) => {
    if (typeof d.taking === "boolean") setTaking(d.taking);
    if (Array.isArray(d.categories)) setCategories(d.categories as ProductCategory[]);
    if (typeof d.otherOn === "boolean") setOtherOn(d.otherOn);
    if (typeof d.other === "string") setOther(d.other);
    if (Array.isArray(d.attrs)) setAttrs(d.attrs as string[]);
    if (d.price && typeof d.price === "object") setPrice((old) => ({ ...old, ...(d.price as Partial<typeof price>) }));
    if (typeof d.currency === "string") setCurrency(d.currency as Currency);
    if (typeof d.moqMax === "string") setMoqMax(d.moqMax);
    if (Array.isArray(d.certs)) setCerts(d.certs as string[]);
    if (Array.isArray(d.timing)) setTiming(d.timing as PurchaseTiming[]);
    if (typeof d.purpose === "string") setPurpose(d.purpose);
  });
  const [priceErr, setPriceErr] = React.useState("");
  const { error, saveAndNext } = useBuyerSave(api, buyer);
  const submit = async () => {
    const lo = num(price.min), hi = num(price.max);
    if (lo != null && hi != null && lo > hi) { setPriceErr(tx({ ko: "최소 단가가 최대 단가보다 큽니다. 두 값을 확인해 주세요.", en: "The minimum is higher than the maximum. Check both values.", ja: "下限が上限を上回っています。" })); document.getElementById("ob-b-pmin")?.focus(); return; }
    setPriceErr("");
    if (otherOn && !other.trim()) { setOtherErr(tx({ ko: "찾는 제품 종류를 적어 주세요.", en: "Type the product type you are looking for.", ja: "探している製品の種類を入力してください。" })); document.getElementById("ob-b-cat-other")?.focus(); return; }
    setOtherErr("");
    await saveAndNext({ preferredCategories: categories, preferredCategoryOther: otherOn ? other.trim() : "", preferredAttributes: attrs, priceRange: { min: lo, max: hi, currency }, moqRange: { ...buyer.moqRange, max: num(moqMax) }, requiredCertifications: certs, purchaseTiming: timing[0] ?? null, sourcingPurpose: purpose, ...(full ? {} : { acceptingMeetings: taking }) });
  };
  const L = lang(tx);
  const picked = categories.length + (otherOn ? 1 : 0);
  const none = tx({ ko: "제한 없음", en: "Any", ja: "制限なし" });
  const range = price.min || price.max ? `${currency} ${price.min || "0"} – ${price.max || "…"}` : "";
  const timingOpts = (Object.keys(PURCHASE_TIMING_LABELS) as PurchaseTiming[]).map((v) => ({ value: v, title: tx(PURCHASE_TIMING_LABELS[v]), icon: TIMING_ICONS[v] }));
  return (
    <form id={api.formId} onSubmit={submitWith(api, submit)} noValidate>
      <Split scene="buyerSourcing" aside={
        <Aside title={tx({ ko: "소싱 조건 요약", en: "Your sourcing brief", ja: "仕入れ条件のまとめ" })}>
          <div className="overflow-hidden rounded-[16px] border bg-card shadow-[var(--shadow-soft)]">
            <div className="border-b bg-porcelain/60 px-5 py-4">
              <p className="text-[13px] font-semibold text-primary">{tx({ ko: "꼭 맞아야 하는 조건", en: "Must match", ja: "必須条件" })}</p>
              <div className="mt-3"><SummaryRow label={tx({ ko: "제품 종류", en: "Categories", ja: "カテゴリー" })} values={[...categories.map((c) => tx(CATEGORY_LABELS[c])), ...(otherOn && other.trim() ? [other.trim()] : [])]} empty={tx({ ko: "아직 고르지 않음", en: "Not chosen yet", ja: "未選択" })} /></div>
            </div>
            <div className="px-5 py-4">
              <p className="mb-3 text-[13px] font-semibold text-muted-foreground">{tx({ ko: "맞으면 좋은 조건", en: "Nice to match", ja: "希望条件" })}</p>
              <SummaryRow label={tx({ ko: "선호 특성", en: "Attributes", ja: "特性" })} values={attrs} empty={none} />
              <SummaryRow label={tx({ ko: "단가", en: "Unit price", ja: "単価" })} values={range ? [range] : []} empty={none} />
              <SummaryRow label={tx({ ko: "필요 인증", en: "Certifications", ja: "認証" })} values={certs} empty={none} />
              <SummaryRow label={tx({ ko: "판매 국가", en: "Selling in", ja: "販売国" })} values={buyer.distributionCountries.map((c) => countryName(c, L))} empty="—" />
            </div>
            {!full && <div className="border-t px-5 py-4">
              <SummaryRow label={tx({ ko: "미팅 요청", en: "Meeting requests", ja: "商談リクエスト" })} values={[taking ? tx({ ko: "받음", en: "On", ja: "受け付ける" }) : tx({ ko: "받지 않음", en: "Off", ja: "受け付けない" })]} empty="—" />
            </div>}
          </div>
          <UsageNotes title={tx({ ko: "이 조건은 이렇게 쓰입니다", en: "How we use this", ja: "条件の使われ方" })} items={[
            { k: tx({ ko: "브랜드 추천", en: "Brand recommendations", ja: "ブランド推薦" }), v: tx({ ko: "카테고리·단가·최소 주문·인증이 맞는 브랜드를 먼저 보여 드립니다.", en: "Brands matching your categories, price, MOQ and certifications come first.", ja: "条件に合うブランドを先に表示します。" }) },
            { k: tx({ ko: "언제든 수정", en: "Change any time", ja: "いつでも変更" }), v: tx({ ko: "설정의 '소싱 조건'에서 고칠 수 있습니다.", en: "Edit under 'Sourcing preferences'.", ja: "「仕入れ条件」で変更できます。" }) },
          ]} />
        </Aside>
      }>
        <DemoFill api={api} onFill={() => { setCategories(["SKINCARE", "SUNCARE"]); setPrice({ min: "4", max: "12" }); setCurrency("EUR"); setMoqMax("1000"); }} />
        <Block required title={tx({ ko: "찾는 제품 종류", en: "Product categories", ja: "探している製品カテゴリー" })} aside={<span className="text-[13px] tabular-nums text-muted-foreground">{tx({ ko: `${picked}개 선택`, en: `${picked} selected`, ja: `${picked}件選択` })}</span>}>
          <ChipMulti testId="ob-b-cats" label={tx({ ko: "제품 종류", en: "Categories", ja: "カテゴリー" })} value={otherOn ? [...categories, OTHER] : categories}
            onChange={(v) => { setOtherOn(v.includes(OTHER)); setOtherErr(""); setCategories(v.filter((x): x is ProductCategory => x !== OTHER)); }}
            options={[...options(CATEGORY_LABELS, tx), { value: OTHER, label: tx({ ko: "기타", en: "Other", ja: "その他" }) }]} />
          {otherOn && (
            <FieldShell className="mt-4 md:max-w-[70%]" label={tx({ ko: "기타 제품 종류", en: "Other product type", ja: "その他の製品の種類" })} htmlFor="ob-b-cat-other" error={otherErr}>
              <TextField id="ob-b-cat-other" autoFocus maxLength={100} value={other} onChange={(e) => { setOther(e.target.value); setOtherErr(""); }} invalid={!!otherErr} aria-required
                placeholder={tx({ ko: "예: 네일 케어, 뷰티 기기", en: "e.g. Nail care, beauty devices", ja: "例：ネイルケア、美容機器" })} />
            </FieldShell>
          )}
        </Block>
        {full && <Block title={tx({ ko: "선호하는 제품 특성", en: "Preferred attributes", ja: "好みの特性" })} tag={tx({ ko: "선호 조건", en: "Preferred", ja: "希望条件" })}>
          <TagField id="ob-b-attrs" value={attrs} onChange={setAttrs} suggestions={ATTRS.map((a) => tx(a))} placeholder={tx({ ko: "특성 검색 또는 입력", en: "Search or type an attribute", ja: "特性を検索または入力" })} />
        </Block>}
        <Block later={!full} title={tx({ ko: "가격과 주문 규모", en: "Price and order size", ja: "価格と注文規模" })} tag={full ? tx({ ko: "선호 조건", en: "Preferred", ja: "希望条件" }) : undefined}>
          <div className="grid gap-6">
            <FieldShell label={tx({ ko: "희망 공급 단가 범위", en: "Target unit price range", ja: "希望単価の範囲" })} htmlFor="ob-b-pmin" tag="optional" error={priceErr}>
              <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                <MoneyInput id="ob-b-pmin" amount={price.min} onAmount={(v) => { setPrice((p) => ({ ...p, min: v })); setPriceErr(""); }} currency={currency} onCurrency={setCurrency} placeholder={tx({ ko: "최소", en: "Min", ja: "下限" })} invalid={!!priceErr} />
                <span className="hidden text-muted-foreground sm:block" aria-hidden>–</span>
                <MoneyInput id="ob-b-pmax" amount={price.max} onAmount={(v) => { setPrice((p) => ({ ...p, max: v })); setPriceErr(""); }} currency={currency} placeholder={tx({ ko: "최대", en: "Max", ja: "上限" })} invalid={!!priceErr} />
              </div>
            </FieldShell>
            <FieldShell className="md:max-w-[50%]" label={tx({ ko: "첫 주문 최대 수량", en: "Max first order", ja: "初回最大注文数" })} htmlFor="ob-b-moq" tag="optional">
              <QuantityInput id="ob-b-moq" value={moqMax} onChange={setMoqMax} min={1} step={100} unit={tx({ ko: "개", en: "units", ja: "個" })} placeholder="1000" />
            </FieldShell>
          </div>
        </Block>
        {full && <>
        <Block later title={tx({ ko: "매입 시기", en: "When do you plan to buy?", ja: "仕入れ時期" })}>
          <ChoiceCards compact label={tx({ ko: "매입 시기", en: "Purchase timing", ja: "仕入れ時期" })} options={timingOpts} value={timing} onChange={setTiming} columns={4} />
        </Block>
        <Block later title={tx({ ko: "필요한 인증", en: "Required certifications", ja: "必要な認証" })}>
          <Combobox id="ob-b-certs" multiple allowCustom label={tx({ ko: "필요한 인증", en: "Required certifications", ja: "必要な認証" })} value={certs} onChange={setCerts}
            groups={[{ label: tx({ ko: "자주 쓰는 인증", en: "Common certifications", ja: "主な認証" }), items: CERTIFICATIONS.map((c) => ({ value: c, label: c })) }]}
            placeholder={tx({ ko: "인증 검색·선택", en: "Search and choose", ja: "認証を検索・選択" })} searchPlaceholder={tx({ ko: "예: CPNP, Halal", en: "e.g. CPNP, Halal", ja: "例：CPNP" })} />
        </Block>
        <Block later title={tx({ ko: "브랜드에게 전할 말", en: "Anything else brands should know", ja: "補足" })}>
          <GuidedTextarea aria-label={tx({ ko: "찾는 제품 설명", en: "Sourcing notes", ja: "補足" })} rows={3} max={2000} value={purpose} onChange={setPurpose}
            placeholder={tx({ ko: "예: 겨울 시즌용 보습 라인을 찾고 있습니다.", en: "e.g. Looking for a hydrating line for the winter season.", ja: "例：冬向けの保湿ラインを探しています。" })} />
        </Block>
        </>}
        {!full && <Block title={tx({ ko: "미팅 요청", en: "Meeting requests", ja: "商談リクエスト" })} tag={tx({ ko: "미팅 화면에서 변경 가능", en: "Change it on Meetings", ja: "商談画面で変更可" })}>
          <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-[12px] border bg-card px-5 py-3.5" data-testid="ob-b-taking-requests">
            <span className="min-w-0">
              <span className="block text-[16px] font-medium text-deep">{tx({ ko: "브랜드의 미팅 요청 받기", en: "Take meeting requests from brands", ja: "ブランドからの商談リクエストを受け付ける" })}</span>
              <span className="mt-1 block text-[15px] leading-relaxed text-muted-foreground">
                {taking
                  ? tx({ ko: "브랜드가 화상 미팅을 요청할 수 있습니다.", en: "Brands can request a video meeting.", ja: "ブランドがビデオ商談をリクエストできます。" })
                  : tx({ ko: "새 미팅 요청을 받지 않습니다.", en: "New meeting requests are off.", ja: "新しい商談リクエストを受け付けません。" })}
              </span>
            </span>
            <Switch checked={taking} onCheckedChange={setTaking} aria-label={tx({ ko: "브랜드의 미팅 요청 받기", en: "Take meeting requests from brands", ja: "ブランドからの商談リクエストを受け付ける" })} />
          </label>
        </Block>}
        <ErrorLine text={error} />
      </Split>
      <Actions api={api} form primary={full ? tx({ ko: "저장", en: "Save", ja: "保存" }) : tx({ ko: "저장하고 시작하기", en: "Save and get started", ja: "保存して始める" })} disabled={picked === 0} hint={picked === 0 ? tx({ ko: "제품 종류를 하나 이상 골라 주세요.", en: "Choose at least one category.", ja: "カテゴリーを1つ以上選んでください。" }) : undefined} />
    </form>
  );
}
