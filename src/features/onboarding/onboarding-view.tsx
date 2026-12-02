"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, CircleDashed } from "lucide-react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { ChipSelect, LoadingRows, MatchReasons, PageHeader, TagInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, CERTIFICATIONS, CHANNEL_LABELS, COUNTRIES, countryName } from "@/config/catalog";
import { companyToInput } from "@/features/companies/company-form";
import { buyerToInput } from "@/features/buyers/buyer-profile";
import { MeetingRequestDialog } from "@/features/meetings/request-dialog";
import { SavePartnerButton } from "@/features/partners/save-button";
import { track } from "@/lib/analytics";
import { cn, normalizeUrl } from "@/lib/utils";
import { buyerUpdateSchema, companyUpdateSchema, productInputSchema } from "@/lib/validation/schemas";
import type { Buyer, BuyerType, Channel, Company, OnboardingProgress, ProductCategory } from "@/types/domain";

type Tx = ReturnType<typeof useTx>;
type Role = "EXPORTER" | "BUYER";
const STEP_KEYS: Record<Role, string[]> = {
  EXPORTER: ["company", "products", "preferences", "matches", "meeting", "complete"],
  BUYER: ["company", "distribution", "sourcing", "discovery", "meeting", "welcome"],
};

/** What a step gets to move the setup forward. */
interface StepApi { next: (skipped?: boolean, to?: string) => Promise<void>; back: () => void; busy: boolean; tx: Tx; /** The same form outside the setup (a settings page): one Save button. */ edit?: boolean }

/** Lets the setup forms double as edit pages (matching conditions, distribution, sourcing). */
function useEditApi(): StepApi {
  const tx = useTx();
  return { tx, busy: false, edit: true, back: () => undefined, next: async () => { toast.success(tx({ ko: "저장했습니다", en: "Saved", ja: "保存しました" })); } };
}

/** Steps finished or skipped so far, for the summary on the last step. */
const DoneCtx = React.createContext<string[]>([]);

export function OnboardingView() {
  const { actor } = useSession();
  const progress = useOp("onboarding.get", undefined, { enabled: !!actor && actor.role !== "ADMIN" });
  if (!actor || actor.role === "ADMIN") return null;
  if (!progress.isFetched) return <LoadingRows rows={6} />;
  return <Wizard key={actor.userId} role={actor.role} saved={progress.data ?? null} />;
}

function Wizard({ role, saved }: { role: Role; saved: OnboardingProgress | null }) {
  const tx = useTx();
  const router = useRouter();
  const { actor, refresh } = useSession();
  const save = useMutate("onboarding.save", { silent: true });
  const [step, setStep] = React.useState(saved?.completedAt ? 0 : saved?.step ?? 0);
  const [done, setDone] = React.useState<string[]>(saved?.doneSteps ?? []);
  const [busy, setBusy] = React.useState(false);
  const heading = React.useRef<HTMLHeadingElement>(null);
  const started = React.useRef(false);
  const keys = STEP_KEYS[role];
  const titles = role === "EXPORTER" ? sellerTitles(tx) : buyerTitles(tx);

  // A row from the first screen on keeps the setup open while the profile is being created.
  React.useEffect(() => {
    if (saved || started.current) return;
    started.current = true;
    save.mutate({ step: 0 });
  }, [saved, save]);
  React.useEffect(() => { track("onboarding_step_viewed", { role, step: keys[step] }); }, [role, step, keys]);

  const go = (n: number) => { setStep(n); requestAnimationFrame(() => heading.current?.focus()); };
  const api: StepApi = {
    tx, busy,
    back: () => go(Math.max(0, step - 1)),
    next: async (skipped, to) => {
      const key = skipped ? `${keys[step]}:skipped` : keys[step];
      const last = step === keys.length - 1;
      setBusy(true);
      try {
        if (step === 0) await refresh(); // the company / buyer profile now exists
        // Progress is a convenience: if it can't be saved, the data entered in the step is already stored, so keep going.
        await save.mutateAsync({ step: last ? step : step + 1, done: [key], completed: last || undefined }).catch(() => undefined);
        setDone((d) => [...d.filter((x) => x.replace(/:skipped$/, "") !== keys[step]), key]);
        track(skipped ? "onboarding_skipped_step" : "onboarding_step_completed", { role, step: keys[step] });
        if (last) { track("onboarding_completed", { role }); router.replace(to ?? "/app/dashboard"); }
        else go(step + 1);
      } finally { setBusy(false); }
    },
  };
  const isDone = (k: string) => done.some((d) => d.replace(/:skipped$/, "") === k);

  return (
    <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-[220px_1fr]" data-testid="onboarding">
      <nav aria-label={tx({ ko: "설정 단계", en: "Setup steps", ja: "設定ステップ" })} className="md:pt-12">
        <p className="text-sm font-medium text-muted-foreground md:hidden" aria-live="polite">{tx({ ko: `6단계 중 ${step + 1}단계`, en: `Step ${step + 1} of 6`, ja: `ステップ ${step + 1} / 6` })}</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted md:hidden" aria-hidden><div className="h-full rounded-full bg-primary" style={{ width: `${((step + 1) * 100) / 6}%` }} /></div>
        <ol className="hidden space-y-1 md:block">
          {titles.map((t, i) => (
            <li key={keys[i]} aria-current={i === step ? "step" : undefined} className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px]", i === step ? "bg-card font-semibold text-foreground shadow-xs" : "text-muted-foreground")}>
              <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold", isDone(keys[i]) ? "bg-success text-white" : i === step ? "bg-navy text-white" : "border bg-card")}>
                {isDone(keys[i]) ? <Check className="size-3.5" aria-hidden /> : i + 1}
              </span>
              {t.short}
            </li>
          ))}
        </ol>
      </nav>
      <section aria-labelledby="onboarding-title">
        <p className="hidden text-sm font-medium text-muted-foreground md:block">{tx({ ko: `${step + 1}/6단계`, en: `Step ${step + 1} of 6`, ja: `ステップ ${step + 1} / 6` })}</p>
        <h1 id="onboarding-title" ref={heading} tabIndex={-1} className="mt-1 text-[26px] font-bold tracking-tight text-navy outline-none">{titles[step].title}</h1>
        <Card className="mt-6"><CardContent className="p-5 sm:p-8"><DoneCtx.Provider value={done}>
          {role === "EXPORTER" ? <SellerStep step={step} api={api} actorName={actor!.name} actorEmail={actor!.email} /> : <BuyerStep step={step} api={api} actorName={actor!.name} actorEmail={actor!.email} locale={actor!.locale} timezone={actor!.timezone} />}
        </DoneCtx.Provider></CardContent></Card>
      </section>
    </div>
  );
}

function sellerTitles(tx: Tx) {
  return [
    { short: tx({ ko: "회사 정보", en: "Company", ja: "会社情報" }), title: tx({ ko: "회사 정보를 알려주세요", en: "Tell us about your company", ja: "会社情報を入力してください" }) },
    { short: tx({ ko: "제품", en: "Products", ja: "製品" }), title: tx({ ko: "대표 제품을 등록하세요", en: "Add your main product", ja: "代表製品を登録してください" }) },
    { short: tx({ ko: "바이어 조건", en: "Buyer preferences", ja: "バイヤー条件" }), title: tx({ ko: "어떤 바이어를 찾으시나요?", en: "Which buyers are you looking for?", ja: "どんなバイヤーをお探しですか？" }) },
    { short: tx({ ko: "추천 바이어", en: "AI matches", ja: "推薦バイヤー" }), title: tx({ ko: "조건에 맞는 바이어", en: "Buyers that fit your conditions", ja: "条件に合うバイヤー" }) },
    { short: tx({ ko: "첫 미팅", en: "First meeting", ja: "最初の商談" }), title: tx({ ko: "첫 미팅을 요청해 보세요", en: "Request your first meeting", ja: "最初の商談をリクエスト" }) },
    { short: tx({ ko: "완료", en: "Done", ja: "完了" }), title: tx({ ko: "준비가 끝났습니다", en: "You're all set", ja: "準備が整いました" }) },
  ];
}
function buyerTitles(tx: Tx) {
  return [
    { short: tx({ ko: "회사 정보", en: "Company", ja: "会社情報" }), title: tx({ ko: "회사 정보를 알려주세요", en: "Tell us about your company", ja: "会社情報を入力してください" }) },
    { short: tx({ ko: "유통 정보", en: "Distribution", ja: "流通情報" }), title: tx({ ko: "어디에서 판매하시나요?", en: "Where do you sell?", ja: "どこで販売していますか？" }) },
    { short: tx({ ko: "소싱 조건", en: "Sourcing", ja: "仕入れ条件" }), title: tx({ ko: "어떤 제품을 찾으시나요?", en: "What are you sourcing?", ja: "どんな製品をお探しですか？" }) },
    { short: tx({ ko: "브랜드 탐색", en: "Brand discovery", ja: "ブランド探索" }), title: tx({ ko: "조건에 맞는 한국 브랜드", en: "Korean brands that fit", ja: "条件に合う韓国ブランド" }) },
    { short: tx({ ko: "미팅", en: "Meeting", ja: "商談" }), title: tx({ ko: "브랜드와 미팅을 요청하세요", en: "Request a meeting with a brand", ja: "ブランドに商談をリクエスト" }) },
    { short: tx({ ko: "시작하기", en: "Welcome", ja: "ようこそ" }), title: tx({ ko: "TradeBridge에 오신 것을 환영합니다", en: "Welcome to TradeBridge", ja: "TradeBridgeへようこそ" }) },
  ];
}

// ── Shared bits ──────────────────────────────────────────────
function Actions({ api, primary, onSkip, disabled, form, onPrimary, first }: { api: StepApi; primary: string; onSkip?: () => void; disabled?: boolean; form?: boolean; onPrimary?: () => Promise<void>; first?: boolean }) {
  if (api.edit) return (
    <div className="flex justify-end border-t pt-5">
      <Button type={form ? "submit" : "button"} size="lg" className="min-w-32" disabled={disabled} data-testid="profile-save" onClick={form ? undefined : () => void onPrimary?.()}>{api.tx({ ko: "저장", en: "Save", ja: "保存" })}</Button>
    </div>
  );
  return (
    <div className="flex flex-wrap items-center gap-3 border-t pt-5">
      {!first && <Button type="button" variant="outline" size="lg" onClick={api.back} disabled={api.busy} data-testid="onboarding-back">{api.tx({ ko: "이전", en: "Back", ja: "戻る" })}</Button>}
      {onSkip && <Button type="button" variant="ghost" size="lg" onClick={onSkip} disabled={api.busy} data-testid="onboarding-skip">{api.tx({ ko: "나중에 하기", en: "Skip for now", ja: "あとで" })}</Button>}
      <Button type={form ? "submit" : "button"} size="lg" className="ml-auto min-w-40" disabled={api.busy || disabled} data-testid="onboarding-next" onClick={form ? undefined : () => void (onPrimary ? onPrimary() : api.next())}>
        {api.busy ? api.tx({ ko: "저장 중…", en: "Saving…", ja: "保存中…" }) : primary}
      </Button>
    </div>
  );
}
function ErrorLine({ text }: { text: string }) { return text ? <p role="alert" className="text-[15px] text-danger">{text}</p> : null; }
const errText = (tx: Tx, e: unknown) => (e && typeof e === "object" && "message" in e ? String((e as { message: string }).message) : tx({ ko: "저장하지 못했습니다. 다시 시도해 주세요.", en: "Couldn't save. Please try again.", ja: "保存できませんでした。もう一度お試しください。" }));
const options = <T extends string>(labels: Record<T, { ko: string; en: string }>, tx: Tx) => (Object.keys(labels) as T[]).map((value) => ({ value, label: tx(labels[value]) }));
const countryOptions = (tx: Tx) => Object.keys(COUNTRIES).map((value) => ({ value, label: tx(COUNTRIES[value]) }));
const num = (v: string) => (v.trim() === "" ? null : Number(v));

// ── Seller ───────────────────────────────────────────────────
function SellerStep({ step, api, actorName, actorEmail }: { step: number; api: StepApi; actorName: string; actorEmail: string }) {
  const { actor } = useSession();
  const company = useOp("companies.get", { id: actor?.companyId ?? "" }, { enabled: !!actor?.companyId });
  if (actor?.companyId && company.isLoading) return <LoadingRows rows={4} />;
  const c = company.data ?? null;
  if (step === 0) return <SellerCompany api={api} company={c} actorName={actorName} actorEmail={actorEmail} />;
  if (!c) return <LoadingRows rows={4} />;
  if (step === 1) return <SellerProducts api={api} company={c} />;
  if (step === 2) return <SellerPreferences api={api} company={c} />;
  if (step === 3) return <SellerMatches api={api} company={c} />;
  if (step === 4) return <SellerMeeting api={api} company={c} />;
  return <Finish api={api} note={api.tx({ ko: "운영팀 확인 후 바이어에게 공개됩니다.", en: "Your profile is shown to buyers after our team's review.", ja: "運営確認後にバイヤーへ公開されます。" })} steps={[
    { key: "company", text: api.tx({ ko: "회사 정보", en: "Company profile", ja: "会社情報" }), href: "/app/company" },
    { key: "products", text: api.tx({ ko: "대표 제품 등록", en: "Main product", ja: "代表製品の登録" }), href: "/app/products" },
    { key: "preferences", text: api.tx({ ko: "바이어 조건", en: "Buyer preferences", ja: "バイヤー条件" }), href: "/app/preferences" },
    { key: "meeting", text: api.tx({ ko: "첫 미팅 요청", en: "First meeting request", ja: "最初の商談リクエスト" }), href: "/app/buyers" },
  ]} />;
}

function SellerCompany({ api, company, actorName, actorEmail }: { api: StepApi; company: Company | null; actorName: string; actorEmail: string }) {
  const { tx } = api;
  const create = useMutate("companies.create", { silent: true });
  const update = useMutate("companies.update", { silent: true });
  const [f, setF] = React.useState({ name: company?.name ?? "", nameEn: company?.nameEn ?? "", brand: company?.brandName ?? "", website: company?.website ?? "", contactName: company?.contact.name ?? actorName, email: company?.contact.email ?? actorEmail });
  const [error, setError] = React.useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    try {
      const base = company ? companyToInput(company) : { description: "", location: "", productCategories: [], currentExportCountries: [], targetCountries: [], targetChannels: [], certifications: [] };
      const input = companyUpdateSchema.parse({ ...base, name: f.name, nameEn: f.nameEn, brandName: f.brand, website: normalizeUrl(f.website) ?? "", contact: { ...(company?.contact ?? {}), name: f.contactName, email: f.email.trim() } });
      if (company) await update.mutateAsync({ ...input, id: company.id }); else await create.mutateAsync(input);
      await api.next();
    } catch (err) { setError(errText(tx, err)); }
  };
  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={tx({ ko: "회사명 (한글)", en: "Company name (Korean)", ja: "会社名（韓国語）" })} htmlFor="ob-name"><Input id="ob-name" required maxLength={200} value={f.name} onChange={set("name")} /></Field>
        <Field label={tx({ ko: "회사명 (영문)", en: "Company name (English)", ja: "会社名（英語）" })} htmlFor="ob-name-en"><Input id="ob-name-en" required maxLength={200} value={f.nameEn} onChange={set("nameEn")} /></Field>
        <Field label={tx({ ko: "브랜드명", en: "Brand name", ja: "ブランド名" })} htmlFor="ob-brand"><Input id="ob-brand" required maxLength={200} value={f.brand} onChange={set("brand")} /></Field>
        <Field label={tx({ ko: "홈페이지 (선택)", en: "Website (optional)", ja: "ウェブサイト（任意）" })} htmlFor="ob-web"><Input id="ob-web" inputMode="url" placeholder="example.com" maxLength={300} value={f.website} onChange={set("website")} /></Field>
        <Field label={tx({ ko: "담당자 이름", en: "Contact name", ja: "担当者名" })} htmlFor="ob-contact"><Input id="ob-contact" required maxLength={200} value={f.contactName} onChange={set("contactName")} /></Field>
        <Field label={tx({ ko: "업무용 이메일", en: "Work email", ja: "業務用メール" })} htmlFor="ob-email"><Input id="ob-email" type="email" required maxLength={200} value={f.email} onChange={set("email")} /></Field>
      </div>
      <ErrorLine text={error} />
      <Actions api={api} first primary={tx({ ko: "저장하고 다음", en: "Save and continue", ja: "保存して次へ" })} form />
    </form>
  );
}

function SellerProducts({ api, company }: { api: StepApi; company: Company }) {
  const { tx } = api;
  const list = useOp("products.list", { companyId: company.id });
  const create = useMutate("products.create", { silent: true });
  const [f, setF] = React.useState({ name: "", nameEn: "", category: "" as ProductCategory | "", volume: "", moq: "", price: "", negotiable: false, lead: "30", description: "" });
  const [error, setError] = React.useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const existing = list.data ?? [];
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    try {
      await create.mutateAsync(productInputSchema.parse({
        name: f.name, nameEn: f.nameEn, brand: company.brandName, category: f.category, description: f.description, keyIngredients: [], differentiators: [], volume: f.volume,
        unitPrice: f.negotiable ? null : num(f.price), priceNegotiable: f.negotiable, currency: "USD", moq: Number(f.moq), leadTimeDays: Number(f.lead), sampleAvailable: true,
        targetCountries: [], certifications: [], documents: [], tradeTerms: { incoterms: ["FOB"] }, images: [], isPublic: true,
      }));
      await api.next();
    } catch (err) { setError(errText(tx, err)); }
  };
  return (
    <form onSubmit={submit} className="space-y-5">
      {existing.length > 0 && (
        <div className="rounded-lg border bg-background p-4">
          <p className="text-sm font-medium text-muted-foreground">{tx({ ko: "등록한 제품", en: "Your products", ja: "登録済みの製品" })}</p>
          <ul className="mt-2 space-y-1 text-[15px]">{existing.map((p) => <li key={p.id} className="flex items-center gap-2"><Check className="size-4 text-success" aria-hidden />{p.name}</li>)}</ul>
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={tx({ ko: "제품명 (한글)", en: "Product name (Korean)", ja: "製品名（韓国語）" })} htmlFor="ob-p-name"><Input id="ob-p-name" required maxLength={200} value={f.name} onChange={set("name")} /></Field>
        <Field label={tx({ ko: "제품명 (영문)", en: "Product name (English)", ja: "製品名（英語）" })} htmlFor="ob-p-name-en"><Input id="ob-p-name-en" required maxLength={200} value={f.nameEn} onChange={set("nameEn")} /></Field>
        <Field label={tx({ ko: "제품 종류", en: "Category", ja: "カテゴリー" })} htmlFor="ob-p-cat">
          <Select id="ob-p-cat" required value={f.category} onChange={set("category")}>
            <option value="">{tx({ ko: "선택해 주세요", en: "Choose", ja: "選択してください" })}</option>
            {options(CATEGORY_LABELS, tx).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </Field>
        <Field label={tx({ ko: "용량", en: "Volume", ja: "容量" })} htmlFor="ob-p-vol"><Input id="ob-p-vol" required placeholder="50ml" maxLength={60} value={f.volume} onChange={set("volume")} /></Field>
        <Field label={tx({ ko: "최소 주문 수량 (MOQ)", en: "Minimum order (MOQ)", ja: "最小注文数量（MOQ）" })} htmlFor="ob-p-moq"><Input id="ob-p-moq" type="number" min={1} required value={f.moq} onChange={set("moq")} /></Field>
        <Field label={tx({ ko: "리드타임 (일)", en: "Lead time (days)", ja: "リードタイム（日）" })} htmlFor="ob-p-lead"><Input id="ob-p-lead" type="number" min={1} max={365} required value={f.lead} onChange={set("lead")} /></Field>
        <Field label={tx({ ko: "공급 단가 (USD)", en: "Unit price (USD)", ja: "供給単価（USD）" })} htmlFor="ob-p-price">
          <Input id="ob-p-price" type="number" min={0.01} step="0.01" required={!f.negotiable} disabled={f.negotiable} value={f.price} onChange={set("price")} />
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-[15px]"><input type="checkbox" className="size-4" checked={f.negotiable} onChange={(e) => setF({ ...f, negotiable: e.target.checked })} />{tx({ ko: "가격은 협의", en: "Price on request", ja: "価格は応相談" })}</label>
      </div>
      <Field label={tx({ ko: "제품 설명", en: "Description", ja: "製品説明" })} htmlFor="ob-p-desc"><Textarea id="ob-p-desc" required rows={3} maxLength={5000} value={f.description} onChange={set("description")} /></Field>
      <ErrorLine text={error} />
      <Actions api={api} primary={tx({ ko: "제품 저장하고 다음", en: "Save product and continue", ja: "製品を保存して次へ" })} onSkip={() => void api.next(existing.length === 0)} form />
    </form>
  );
}

function SellerPreferences({ api, company }: { api: StepApi; company: Company }) {
  const { tx } = api;
  const update = useMutate("companies.update", { silent: true });
  const [countries, setCountries] = React.useState<string[]>(company.targetCountries);
  const [channels, setChannels] = React.useState<Channel[]>(company.targetChannels);
  const [categories, setCategories] = React.useState<ProductCategory[]>(company.productCategories);
  const [certs, setCerts] = React.useState<string[]>(company.certifications);
  const [error, setError] = React.useState("");
  const submit = async () => {
    setError("");
    try {
      await update.mutateAsync({ ...companyToInput(company), id: company.id, targetCountries: countries, targetChannels: channels, productCategories: categories, certifications: certs });
      await api.next();
    } catch (err) { setError(errText(tx, err)); }
  };
  return (
    <div className="space-y-6">
      <Field label={tx({ ko: "진출하고 싶은 국가", en: "Target countries", ja: "進出したい国" })}><ChipSelect label={tx({ ko: "진출하고 싶은 국가", en: "Target countries", ja: "進出したい国" })} value={countries} onChange={setCountries} options={countryOptions(tx)} /></Field>
      <Field label={tx({ ko: "원하는 유통 채널", en: "Preferred channels", ja: "希望する流通チャネル" })}><ChipSelect label={tx({ ko: "원하는 유통 채널", en: "Preferred channels", ja: "希望する流通チャネル" })} value={channels} onChange={setChannels} options={options(CHANNEL_LABELS, tx)} /></Field>
      <Field label={tx({ ko: "취급 제품 종류", en: "Product categories", ja: "取扱製品カテゴリー" })}><ChipSelect label={tx({ ko: "취급 제품 종류", en: "Product categories", ja: "取扱製品カテゴリー" })} value={categories} onChange={setCategories} options={options(CATEGORY_LABELS, tx)} /></Field>
      <Field label={tx({ ko: "보유 인증 (선택)", en: "Certifications (optional)", ja: "保有認証（任意）" })} htmlFor="ob-certs" hint={CERTIFICATIONS.slice(0, 6).join(", ")}><TagInput id="ob-certs" value={certs} onChange={setCerts} /></Field>
      <ErrorLine text={error} />
      <Actions api={api} primary={tx({ ko: "저장하고 추천 보기", en: "Save and see matches", ja: "保存して推薦を見る" })} disabled={countries.length === 0} onPrimary={submit} />
      {countries.length === 0 && <p className="-mt-3 text-sm text-muted-foreground">{tx({ ko: "국가를 하나 이상 고르면 추천을 볼 수 있습니다.", en: "Choose at least one country to see matches.", ja: "国を1つ以上選ぶと推薦が表示されます。" })}</p>}
    </div>
  );
}
function SellerMatches({ api, company }: { api: StepApi; company: Company }) {
  const { tx } = api;
  const matches = useOp("matches.buyers", { companyId: company.id });
  const buyers = useOp("buyers.list");
  const byId = new Map((buyers.data ?? []).map((b) => [b.id, b]));
  const top = (matches.data ?? []).filter((m) => m.eligible && byId.has(m.buyerId)).slice(0, 6);
  return (
    <div className="space-y-5">
      {company.approvalStatus !== "APPROVED" && <PendingNote tx={tx} />}
      {matches.isLoading || buyers.isLoading ? <LoadingRows rows={3} /> : top.length === 0 ? (
        <p className="rounded-lg border bg-background p-5 text-[15px] text-muted-foreground">{tx({ ko: "지금은 조건에 맞는 바이어가 없습니다. 조건을 넓히거나, 새 바이어가 등록되면 홈에서 알려드립니다.", en: "No buyers fit yet. Widen your conditions, or we'll show new buyers on Home.", ja: "現在条件に合うバイヤーはいません。条件を広げるか、新しいバイヤーはホームでお知らせします。" })}</p>
      ) : (
        <ul className="divide-y rounded-xl border" data-testid="onboarding-matches">
          {top.map((m) => { const b = byId.get(m.buyerId)!; return <PartnerRow key={m.buyerId} name={b.companyName} meta={`${countryName(b.country, tx({ ko: "ko", en: "en", ja: "ja" }))} · ${tx(BUYER_TYPE_LABELS[b.buyerType])}`} reasons={m.reasons.filter((r) => r.kind === "match")} action={<SavePartnerButton kind="BUYER" targetId={b.id} name={b.companyName} />} />; })}
        </ul>
      )}
      <p className="text-sm text-muted-foreground">{tx({ ko: "추천은 입력한 국가·채널·제품·가격 조건을 비교한 결과입니다. 저장한 바이어는 '저장한 바이어'에서 다시 볼 수 있습니다.", en: "Matches compare your countries, channels, products and price. Saved buyers stay in 'Saved buyers'.", ja: "推薦は入力した国・チャネル・製品・価格を比較した結果です。保存したバイヤーは「保存したバイヤー」で確認できます。" })}</p>
      <Actions api={api} primary={tx({ ko: "다음", en: "Continue", ja: "次へ" })} />
    </div>
  );
}

function SellerMeeting({ api, company }: { api: StepApi; company: Company }) {
  const { tx } = api;
  const saved = useOp("saved.list");
  const matches = useOp("matches.buyers", { companyId: company.id });
  const buyers = useOp("buyers.list");
  const [sent, setSent] = React.useState(false);
  const byId = new Map((buyers.data ?? []).map((b) => [b.id, b]));
  const savedIds = (saved.data ?? []).filter((s) => s.kind === "BUYER").map((s) => s.targetId);
  const ids = [...new Set([...savedIds, ...(matches.data ?? []).filter((m) => m.eligible).map((m) => m.buyerId)])].filter((id) => byId.get(id)?.acceptingMeetings).slice(0, 4);
  return (
    <div className="space-y-5">
      {sent && <p role="status" className="rounded-lg bg-success-soft p-4 text-[15px] text-success">{tx({ ko: "미팅 요청을 보냈습니다. 상대가 수락하면 알림으로 알려드립니다.", en: "Request sent. We'll notify you when they accept.", ja: "リクエストを送信しました。承諾されたら通知します。" })}</p>}
      {saved.isLoading || matches.isLoading || buyers.isLoading ? <LoadingRows rows={3} /> : ids.length === 0 ? (
        <p className="rounded-lg border bg-background p-5 text-[15px] text-muted-foreground">{tx({ ko: "지금 미팅을 요청할 수 있는 바이어가 없습니다. 나중에 '바이어 탐색'에서 요청할 수 있습니다.", en: "No buyers to request right now. You can do this later from 'Discover buyers'.", ja: "現在リクエストできるバイヤーはいません。あとで「バイヤー探索」から依頼できます。" })}</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {ids.map((id) => { const b = byId.get(id) as Buyer; return <PartnerRow key={id} name={b.companyName} meta={countryName(b.country, tx({ ko: "ko", en: "en", ja: "ja" }))} action={<MeetingRequestDialog companyId={company.id} buyerId={b.id} counterpartName={b.companyName} onSent={() => setSent(true)} trigger={<Button size="sm">{tx({ ko: "미팅 요청", en: "Request meeting", ja: "商談をリクエスト" })}</Button>} />} />; })}
        </ul>
      )}
      <Actions api={api} primary={sent ? tx({ ko: "다음", en: "Continue", ja: "次へ" }) : tx({ ko: "요청 없이 계속", en: "Continue without a request", ja: "リクエストせずに続ける" })} onSkip={sent ? undefined : () => void api.next(true)} />
    </div>
  );
}

// ── Buyer ────────────────────────────────────────────────────
function BuyerStep({ step, api, actorName, actorEmail, locale, timezone }: { step: number; api: StepApi; actorName: string; actorEmail: string; locale: string; timezone: string }) {
  const { actor } = useSession();
  const buyer = useOp("buyers.get", { id: actor?.buyerId ?? "" }, { enabled: !!actor?.buyerId });
  if (actor?.buyerId && buyer.isLoading) return <LoadingRows rows={4} />;
  const b = buyer.data ?? null;
  if (step === 0) return <BuyerCompany api={api} buyer={b} actorName={actorName} actorEmail={actorEmail} locale={locale} timezone={timezone} />;
  if (!b) return <LoadingRows rows={4} />;
  if (step === 1) return <BuyerDistribution api={api} buyer={b} />;
  if (step === 2) return <BuyerSourcing api={api} buyer={b} />;
  if (step === 3) return <BuyerDiscovery api={api} buyer={b} />;
  if (step === 4) return <BuyerMeeting api={api} buyer={b} />;
  return <Finish api={api} note={api.tx({ ko: "운영팀 확인 후 브랜드에게 공개됩니다.", en: "Your profile is shown to brands after our team's review.", ja: "運営確認後にブランドへ公開されます。" })} steps={[
    { key: "company", text: api.tx({ ko: "회사 정보", en: "Company profile", ja: "会社情報" }), href: "/app/profile" },
    { key: "distribution", text: api.tx({ ko: "유통 정보", en: "Distribution profile", ja: "流通情報" }), href: "/app/distribution" },
    { key: "sourcing", text: api.tx({ ko: "소싱 조건", en: "Sourcing preferences", ja: "仕入れ条件" }), href: "/app/sourcing" },
    { key: "meeting", text: api.tx({ ko: "첫 미팅 요청", en: "First meeting request", ja: "最初の商談リクエスト" }), href: "/app/discover" },
  ]} />;
}

function BuyerCompany({ api, buyer, actorName, actorEmail, locale, timezone }: { api: StepApi; buyer: Buyer | null; actorName: string; actorEmail: string; locale: string; timezone: string }) {
  const { tx } = api;
  const create = useMutate("buyers.create", { silent: true });
  const update = useMutate("buyers.update", { silent: true });
  const [f, setF] = React.useState({ name: buyer?.companyName ?? "", country: buyer?.country ?? "", type: (buyer?.buyerType ?? "") as BuyerType | "", website: buyer?.website ?? "", contactName: buyer?.contact.name ?? actorName, title: buyer?.contact.title ?? "", email: buyer?.contact.email ?? actorEmail });
  const [error, setError] = React.useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    try {
      const base = buyer ? buyerToInput(buyer) : {
        description: "", distributionCountries: [], channels: [], brandsCarried: [], preferredCategories: [], preferredAttributes: [], priceRange: { currency: "USD" as const }, moqRange: {},
        requiredCertifications: [], mustHave: {}, sourcingPurpose: "", availability: [], acceptingMeetings: true, language: locale === "ko" ? "ko" as const : "en" as const,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || timezone,
      };
      const input = buyerUpdateSchema.parse({ ...base, companyName: f.name, country: f.country, buyerType: f.type, website: normalizeUrl(f.website) ?? "", contact: { ...(buyer?.contact ?? {}), name: f.contactName, title: f.title, email: f.email.trim() } });
      if (buyer) await update.mutateAsync({ ...input, id: buyer.id }); else await create.mutateAsync(input);
      await api.next();
    } catch (err) { setError(errText(tx, err)); }
  };
  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={tx({ ko: "회사명", en: "Company name", ja: "会社名" })} htmlFor="ob-b-name"><Input id="ob-b-name" required maxLength={200} value={f.name} onChange={set("name")} /></Field>
        <Field label={tx({ ko: "국가", en: "Country", ja: "国" })} htmlFor="ob-b-country">
          <Select id="ob-b-country" required value={f.country} onChange={set("country")}>
            <option value="">{tx({ ko: "국가를 선택해 주세요", en: "Choose a country", ja: "国を選択してください" })}</option>
            {countryOptions(tx).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </Field>
        <Field label={tx({ ko: "사업 유형", en: "Business type", ja: "事業タイプ" })} htmlFor="ob-b-type">
          <Select id="ob-b-type" required value={f.type} onChange={set("type")}>
            <option value="">{tx({ ko: "선택해 주세요", en: "Choose", ja: "選択してください" })}</option>
            {options(BUYER_TYPE_LABELS, tx).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </Field>
        <Field label={tx({ ko: "홈페이지 (선택)", en: "Website (optional)", ja: "ウェブサイト（任意）" })} htmlFor="ob-b-web"><Input id="ob-b-web" inputMode="url" placeholder="example.com" maxLength={300} value={f.website} onChange={set("website")} /></Field>
        <Field label={tx({ ko: "담당자 이름", en: "Your name", ja: "担当者名" })} htmlFor="ob-b-contact"><Input id="ob-b-contact" required maxLength={200} value={f.contactName} onChange={set("contactName")} /></Field>
        <Field label={tx({ ko: "직책 (선택)", en: "Job title (optional)", ja: "役職（任意）" })} htmlFor="ob-b-title"><Input id="ob-b-title" maxLength={200} value={f.title} onChange={set("title")} /></Field>
        <Field label={tx({ ko: "업무용 이메일", en: "Work email", ja: "業務用メール" })} htmlFor="ob-b-email"><Input id="ob-b-email" type="email" required maxLength={200} value={f.email} onChange={set("email")} /></Field>
      </div>
      <ErrorLine text={error} />
      <Actions api={api} first primary={tx({ ko: "저장하고 다음", en: "Save and continue", ja: "保存して次へ" })} form />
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

function BuyerDistribution({ api, buyer }: { api: StepApi; buyer: Buyer }) {
  const { tx } = api;
  const [countries, setCountries] = React.useState<string[]>(buyer.distributionCountries.length ? buyer.distributionCountries : [buyer.country]);
  const [channels, setChannels] = React.useState<Channel[]>(buyer.channels);
  const [brands, setBrands] = React.useState<string[]>(buyer.brandsCarried);
  const { error, saveAndNext } = useBuyerSave(api, buyer);
  const submit = () => saveAndNext({ distributionCountries: countries, channels, brandsCarried: brands });
  return (
    <div className="space-y-6">
      <Field label={tx({ ko: "판매 국가", en: "Countries you sell in", ja: "販売国" })}><ChipSelect label={tx({ ko: "판매 국가", en: "Countries you sell in", ja: "販売国" })} value={countries} onChange={setCountries} options={countryOptions(tx)} /></Field>
      <Field label={tx({ ko: "유통 채널", en: "Sales channels", ja: "流通チャネル" })}><ChipSelect label={tx({ ko: "유통 채널", en: "Sales channels", ja: "流通チャネル" })} value={channels} onChange={setChannels} options={options(CHANNEL_LABELS, tx)} /></Field>
      <Field label={tx({ ko: "현재 취급 브랜드 (선택)", en: "Brands you carry (optional)", ja: "取扱ブランド（任意）" })} htmlFor="ob-b-brands"><TagInput id="ob-b-brands" value={brands} onChange={setBrands} /></Field>
      <ErrorLine text={error} />
      <Actions api={api} primary={tx({ ko: "저장하고 다음", en: "Save and continue", ja: "保存して次へ" })} disabled={countries.length === 0 || channels.length === 0} onPrimary={submit} />
    </div>
  );
}

function BuyerSourcing({ api, buyer }: { api: StepApi; buyer: Buyer }) {
  const { tx } = api;
  const [categories, setCategories] = React.useState<ProductCategory[]>(buyer.preferredCategories);
  const [price, setPrice] = React.useState({ min: buyer.priceRange.min?.toString() ?? "", max: buyer.priceRange.max?.toString() ?? "" });
  const [moqMax, setMoqMax] = React.useState(buyer.moqRange.max?.toString() ?? "");
  const [certs, setCerts] = React.useState<string[]>(buyer.requiredCertifications);
  const [purpose, setPurpose] = React.useState(buyer.sourcingPurpose);
  const { error, saveAndNext } = useBuyerSave(api, buyer);
  const submit = () => saveAndNext({
    preferredCategories: categories, priceRange: { min: num(price.min), max: num(price.max), currency: "USD" }, moqRange: { ...buyer.moqRange, max: num(moqMax) }, requiredCertifications: certs, sourcingPurpose: purpose,
  });
  return (
    <div className="space-y-6">
      <Field label={tx({ ko: "찾는 제품 종류", en: "Categories", ja: "探している製品カテゴリー" })}><ChipSelect label={tx({ ko: "찾는 제품 종류", en: "Categories", ja: "探している製品カテゴリー" })} value={categories} onChange={setCategories} options={options(CATEGORY_LABELS, tx)} /></Field>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label={tx({ ko: "희망 단가 최소 (USD)", en: "Unit price from (USD)", ja: "希望単価 下限（USD）" })} htmlFor="ob-b-pmin"><Input id="ob-b-pmin" type="number" min={0} step="0.01" value={price.min} onChange={(e) => setPrice({ ...price, min: e.target.value })} /></Field>
        <Field label={tx({ ko: "희망 단가 최대 (USD)", en: "Unit price to (USD)", ja: "希望単価 上限（USD）" })} htmlFor="ob-b-pmax"><Input id="ob-b-pmax" type="number" min={0} step="0.01" value={price.max} onChange={(e) => setPrice({ ...price, max: e.target.value })} /></Field>
        <Field label={tx({ ko: "최대 주문 수량", en: "Max first order (units)", ja: "最大初回注文数" })} htmlFor="ob-b-moq"><Input id="ob-b-moq" type="number" min={1} value={moqMax} onChange={(e) => setMoqMax(e.target.value)} /></Field>
      </div>
      <Field label={tx({ ko: "필요한 인증 (선택)", en: "Required certifications (optional)", ja: "必要な認証（任意）" })} htmlFor="ob-b-certs" hint={CERTIFICATIONS.slice(0, 6).join(", ")}><TagInput id="ob-b-certs" value={certs} onChange={setCerts} /></Field>
      <Field label={tx({ ko: "찾는 제품 설명 (선택)", en: "What you're looking for (optional)", ja: "探している製品の説明（任意）" })} htmlFor="ob-b-purpose"><Textarea id="ob-b-purpose" rows={3} maxLength={5000} value={purpose} onChange={(e) => setPurpose(e.target.value)} /></Field>
      <ErrorLine text={error} />
      <Actions api={api} primary={tx({ ko: "저장하고 브랜드 보기", en: "Save and see brands", ja: "保存してブランドを見る" })} disabled={categories.length === 0} onPrimary={submit} />
    </div>
  );
}

function BuyerDiscovery({ api, buyer }: { api: StepApi; buyer: Buyer }) {
  const { tx } = api;
  const matches = useOp("matches.companies");
  const companies = useOp("companies.list");
  const byId = new Map((companies.data ?? []).map((c) => [c.id, c]));
  const top = (matches.data ?? []).filter((m) => m.eligible && byId.has(m.companyId)).slice(0, 6);
  return (
    <div className="space-y-5">
      {buyer.approvalStatus !== "APPROVED" && <PendingNote tx={tx} buyer />}
      {matches.isLoading || companies.isLoading ? <LoadingRows rows={3} /> : top.length === 0 ? (
        <p className="rounded-lg border bg-background p-5 text-[15px] text-muted-foreground">{tx({ ko: "지금은 조건에 맞는 브랜드가 없습니다. 새 브랜드가 등록되면 홈에서 보여드립니다.", en: "No brands fit yet. We'll show new brands on Home as they join.", ja: "現在条件に合うブランドはありません。新しいブランドはホームでお知らせします。" })}</p>
      ) : (
        <ul className="divide-y rounded-xl border" data-testid="onboarding-matches">
          {top.map((m) => { const c = byId.get(m.companyId)!; return <PartnerRow key={c.id} name={c.brandName} meta={c.nameEn} reasons={m.reasons.filter((r) => r.kind === "match")} action={<SavePartnerButton kind="COMPANY" targetId={c.id} name={c.brandName} />} />; })}
        </ul>
      )}
      <Actions api={api} primary={tx({ ko: "다음", en: "Continue", ja: "次へ" })} />
    </div>
  );
}

function BuyerMeeting({ api, buyer }: { api: StepApi; buyer: Buyer }) {
  const { tx } = api;
  const saved = useOp("saved.list");
  const matches = useOp("matches.companies");
  const companies = useOp("companies.list");
  const [sent, setSent] = React.useState(false);
  const byId = new Map((companies.data ?? []).map((c) => [c.id, c]));
  const ids = [...new Set([...(saved.data ?? []).filter((s) => s.kind === "COMPANY").map((s) => s.targetId), ...(matches.data ?? []).filter((m) => m.eligible).map((m) => m.companyId)])].filter((id) => byId.has(id)).slice(0, 4);
  return (
    <div className="space-y-5">
      {sent && <p role="status" className="rounded-lg bg-success-soft p-4 text-[15px] text-success">{tx({ ko: "미팅 요청을 보냈습니다. 상대가 수락하면 알림으로 알려드립니다.", en: "Request sent. We'll notify you when they accept.", ja: "リクエストを送信しました。承諾されたら通知します。" })}</p>}
      {saved.isLoading || matches.isLoading || companies.isLoading ? <LoadingRows rows={3} /> : ids.length === 0 ? (
        <p className="rounded-lg border bg-background p-5 text-[15px] text-muted-foreground">{tx({ ko: "지금 요청할 수 있는 브랜드가 없습니다. 나중에 '브랜드 탐색'에서 요청할 수 있습니다.", en: "No brands to request right now. You can do this later from 'Discover brands'.", ja: "現在リクエストできるブランドはありません。あとで「ブランド探索」から依頼できます。" })}</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {ids.map((id) => { const c = byId.get(id)!; return <PartnerRow key={id} name={c.brandName} meta={c.nameEn} action={<MeetingRequestDialog companyId={c.id} buyerId={buyer.id} counterpartName={c.brandName} onSent={() => setSent(true)} trigger={<Button size="sm">{tx({ ko: "미팅 요청", en: "Request meeting", ja: "商談をリクエスト" })}</Button>} />} />; })}
        </ul>
      )}
      <Actions api={api} primary={sent ? tx({ ko: "다음", en: "Continue", ja: "次へ" }) : tx({ ko: "요청 없이 계속", en: "Continue without a request", ja: "リクエストせずに続ける" })} onSkip={sent ? undefined : () => void api.next(true)} />
    </div>
  );
}

// ── Common pieces ────────────────────────────────────────────
function PartnerRow({ name, meta, reasons, action }: { name: string; meta: string; reasons?: Parameters<typeof MatchReasons>[0]["reasons"]; action: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-start gap-4 p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy-soft text-[15px] font-semibold text-navy" aria-hidden>{name.slice(0, 1)}</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{name}</p>
        <p className="text-sm text-muted-foreground">{meta}</p>
        {reasons && reasons.length > 0 && <div className="mt-2"><MatchReasons reasons={reasons} limit={3} /></div>}
      </div>
      <div className="shrink-0">{action}</div>
    </li>
  );
}

function PendingNote({ tx, buyer }: { tx: Tx; buyer?: boolean }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-warning-soft p-4 text-[15px] text-warning">
      <CircleDashed className="mt-0.5 size-4 shrink-0" aria-hidden />
      {buyer
        ? tx({ ko: "운영팀이 회사 정보를 확인하는 중입니다. 확인이 끝나면 브랜드에게 공개되고 미팅을 받을 수 있습니다.", en: "Our team is reviewing your profile. Once approved, brands can see you and meet with you.", ja: "運営チームが会社情報を確認中です。確認後、ブランドに公開され商談できるようになります。" })
        : tx({ ko: "운영팀이 회사 정보를 확인하는 중입니다. 확인이 끝나면 바이어에게 공개됩니다.", en: "Our team is reviewing your profile. Once approved, buyers can see you.", ja: "運営チームが会社情報を確認中です。確認後、バイヤーに公開されます。" })}
    </p>
  );
}

function Finish({ api, steps, note }: { api: StepApi; steps: { key: string; text: string; href: string }[]; note: string }) {
  const { tx } = api;
  const done = React.useContext(DoneCtx);
  const skipped = (k: string) => done.includes(`${k}:skipped`) || !done.includes(k);
  return (
    <div className="space-y-6">
      <ul className="divide-y rounded-xl border" data-testid="onboarding-summary">
        {steps.map((st) => (
          <li key={st.key} className="flex items-center gap-3 px-4 py-3 text-[15px]">
            {skipped(st.key)
              ? <span className="flex size-6 items-center justify-center rounded-full border bg-card text-subtle-foreground"><CircleDashed className="size-4" aria-hidden /></span>
              : <span className="flex size-6 items-center justify-center rounded-full bg-success-soft text-success"><Check className="size-4" aria-hidden /></span>}
            <span className="flex-1">{st.text}</span>
            {skipped(st.key)
              ? <Button variant="link" size="sm" disabled={api.busy} onClick={() => void api.next(false, st.href)}>{tx({ ko: "지금 하기", en: "Do it now", ja: "今すぐ行う" })}</Button>
              : <span className="text-sm text-success">{tx({ ko: "완료", en: "Done", ja: "完了" })}</span>}
          </li>
        ))}
      </ul>
      <p className="text-[15px] text-muted-foreground">{note} {tx({ ko: "입력한 정보는 언제든 고칠 수 있습니다.", en: "You can change these details any time.", ja: "入力した情報はいつでも変更できます。" })}</p>
      <div className="flex justify-end border-t pt-5">
        <Button size="lg" onClick={() => void api.next()} disabled={api.busy} data-testid="onboarding-finish">{tx({ ko: "홈으로 가기", en: "Go to Home", ja: "ホームへ" })}</Button>
      </div>
    </div>
  );
}

// ── Edit pages (same forms, outside the setup) ───────────────
export function MatchConditionsView() {
  const { actor } = useSession();
  const api = useEditApi();
  const company = useOp("companies.get", { id: actor?.companyId ?? "" }, { enabled: !!actor?.companyId });
  if (!company.data) return <LoadingRows rows={5} />;
  return <EditFrame title={api.tx({ ko: "매칭 조건", en: "Match criteria", ja: "マッチング条件" })}><SellerPreferences key={company.data.updatedAt} api={api} company={company.data} /></EditFrame>;
}
export function DistributionProfileView() {
  const { actor } = useSession();
  const api = useEditApi();
  const buyer = useOp("buyers.get", { id: actor?.buyerId ?? "" }, { enabled: !!actor?.buyerId });
  if (!buyer.data) return <LoadingRows rows={5} />;
  return <EditFrame title={api.tx({ ko: "유통 정보", en: "Distribution profile", ja: "流通情報" })}><BuyerDistribution key={buyer.data.updatedAt} api={api} buyer={buyer.data} /></EditFrame>;
}
export function SourcingPreferencesView() {
  const { actor } = useSession();
  const api = useEditApi();
  const buyer = useOp("buyers.get", { id: actor?.buyerId ?? "" }, { enabled: !!actor?.buyerId });
  if (!buyer.data) return <LoadingRows rows={5} />;
  return <EditFrame title={api.tx({ ko: "소싱 조건", en: "Sourcing preferences", ja: "仕入れ条件" })}><BuyerSourcing key={buyer.data.updatedAt} api={api} buyer={buyer.data} /></EditFrame>;
}
function EditFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={title} />
      <Card><CardContent className="p-5 sm:p-8">{children}</CardContent></Card>
    </div>
  );
}
