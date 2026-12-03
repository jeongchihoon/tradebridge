"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, CloudCheck, LogOut } from "lucide-react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { LoadingRows, PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/primitives";
import { BrandMark } from "@/components/layout/brand-mark";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import type { OnboardingProgress } from "@/types/domain";
import { BuyerCompanyStep, BuyerDiscovery, BuyerDistribution, BuyerDone, BuyerMeetingStep, BuyerSourcing } from "./buyer-steps";
import { SellerBrand, SellerDiscovery, SellerDone, SellerMeeting, SellerProduct, SellerStrategy } from "./seller-steps";
import { useEditApi, type StepApi, type Tx } from "./step-kit";

type Role = "EXPORTER" | "BUYER";
const STEP_KEYS: Record<Role, string[]> = {
  EXPORTER: ["company", "products", "preferences", "matches", "meeting", "complete"],
  BUYER: ["company", "distribution", "sourcing", "discovery", "meeting", "welcome"],
};

export function OnboardingView() {
  const { actor } = useSession();
  const progress = useOp("onboarding.get", undefined, { enabled: !!actor && actor.role !== "ADMIN" });
  if (!actor || actor.role === "ADMIN") return null;
  if (!progress.isFetched) return <div className="mx-auto max-w-[1280px] p-8"><LoadingRows rows={6} /></div>;
  return <Wizard key={actor.userId} role={actor.role} saved={progress.data ?? null} />;
}

function Wizard({ role, saved }: { role: Role; saved: OnboardingProgress | null }) {
  const tx = useTx();
  const router = useRouter();
  const { actor, refresh, logout } = useSession();
  const save = useMutate("onboarding.save", { silent: true });
  const [step, setStep] = React.useState(saved?.completedAt ? 0 : saved?.step ?? 0);
  const [done, setDone] = React.useState<string[]>(saved?.doneSteps ?? []);
  const [busy, setBusy] = React.useState(false);
  const [savedAt, setSavedAt] = React.useState<Date | null>(saved ? new Date() : null);
  const [target, setTarget] = React.useState<string | null>(null);
  const heading = React.useRef<HTMLHeadingElement>(null);
  const started = React.useRef(false);
  const keys = STEP_KEYS[role];
  const titles = role === "EXPORTER" ? sellerTitles(tx) : buyerTitles(tx);

  // A progress row from the first screen on keeps the setup open while the profile is being created.
  React.useEffect(() => {
    if (saved || started.current) return;
    started.current = true;
    save.mutate({ step: 0 });
  }, [saved, save]);
  React.useEffect(() => { track("onboarding_step_viewed", { role, step: keys[step] }); }, [role, step, keys]);

  const go = (n: number) => { setStep(n); window.scrollTo({ top: 0 }); requestAnimationFrame(() => heading.current?.focus({ preventScroll: true })); };
  const api: StepApi = {
    tx, busy, target, setTarget,
    back: () => go(Math.max(0, step - 1)),
    next: async (skipped, to) => {
      const key = skipped ? `${keys[step]}:skipped` : keys[step];
      const last = step === keys.length - 1;
      setBusy(true);
      try {
        if (step === 0) await refresh(); // the company / buyer profile now exists
        // Progress is a convenience: the data entered in the step is already stored, so keep going if this fails.
        const ok = await save.mutateAsync({ step: last ? step : step + 1, done: [key], completed: last || undefined }).then(() => true, () => false);
        if (ok) setSavedAt(new Date());
        setDone((d) => [...d.filter((x) => x.replace(/:skipped$/, "") !== keys[step]), key]);
        track(skipped ? "onboarding_skipped_step" : "onboarding_step_completed", { role, step: keys[step] });
        if (last) { track("onboarding_completed", { role }); router.replace(to ?? "/app/dashboard"); }
        else go(step + 1);
      } finally { setBusy(false); }
    },
  };
  const saveAndExit = async () => {
    setBusy(true);
    try { await save.mutateAsync({ step }).catch(() => undefined); await logout(); router.replace("/"); } finally { setBusy(false); }
  };
  const isDone = (k: string) => done.some((d) => d === k);
  const wide = (role === "EXPORTER" && step === 3) || (role === "BUYER" && step === 3);

  return (
    <div data-testid="onboarding">
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-5 lg:px-8">
          <BrandMark href="/" />
          <span className="hidden h-5 w-px bg-border md:block" aria-hidden />
          <p className="hidden text-[14px] font-medium text-muted-foreground md:block">{role === "EXPORTER" ? tx({ ko: "브랜드 시작하기", en: "Brand setup", ja: "ブランド設定" }) : tx({ ko: "바이어 시작하기", en: "Buyer setup", ja: "バイヤー設定" })}</p>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <span className="hidden items-center gap-1.5 text-[13px] text-muted-foreground sm:inline-flex" aria-live="polite">
              <CloudCheck className="size-4 text-success" aria-hidden />
              {savedAt ? tx({ ko: "계정에 저장됨", en: "Saved to your account", ja: "保存済み" }) : tx({ ko: "단계마다 자동 저장", en: "Saved at every step", ja: "ステップごとに自動保存" })}
            </span>
            <LocaleSwitch className="hidden sm:inline-flex" />
            <Button variant="outline" size="sm" onClick={() => void saveAndExit()} disabled={busy} data-testid="onboarding-exit"><LogOut />{tx({ ko: "저장 후 나가기", en: "Save and exit", ja: "保存して終了" })}</Button>
          </div>
        </div>
        <nav aria-label={tx({ ko: "설정 단계", en: "Setup steps", ja: "設定ステップ" })} className="mx-auto max-w-[1440px] px-5 lg:px-8">
          <ol className="flex gap-1 overflow-x-auto pb-3 [scrollbar-width:none]">
            {titles.map((t, i) => {
              const state = i === step ? "now" : isDone(keys[i]) || done.includes(`${keys[i]}:skipped`) || i < step ? "past" : "next";
              return (
                <li key={keys[i]} aria-current={i === step ? "step" : undefined} className="min-w-[44px] flex-1">
                  <div className={cn("h-1 rounded-full", state === "next" ? "bg-border" : state === "now" ? "bg-primary" : "bg-navy")} aria-hidden />
                  <p className={cn("mt-2 flex items-center gap-1.5 whitespace-nowrap text-[13px]", state === "now" ? "font-semibold text-foreground" : "text-muted-foreground", i !== step && "max-md:sr-only")}>
                    {state === "past" && <Check className="size-3.5 text-navy" aria-hidden />}
                    <span className="tabular-nums text-subtle-foreground">{String(i + 1).padStart(2, "0")}</span>{t.short}
                  </p>
                </li>
              );
            })}
          </ol>
        </nav>
      </header>
      <main className={cn("mx-auto px-5 pt-10 lg:px-8", wide ? "max-w-[1440px]" : "max-w-[1280px]")} aria-labelledby="onboarding-title">
        <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-primary">{tx({ ko: `${step + 1}/6단계`, en: `Step ${step + 1} of 6`, ja: `ステップ ${step + 1} / 6` })}</p>
        <h1 id="onboarding-title" ref={heading} tabIndex={-1} className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-navy outline-none sm:text-[34px]">{titles[step].title}</h1>
        <p className="mt-2 max-w-[720px] text-[16px] text-muted-foreground">{titles[step].lead}</p>
        <div className="mt-8 pb-4">
          {role === "EXPORTER" ? <SellerStep step={step} api={api} actorName={actor!.name} actorEmail={actor!.email} /> : <BuyerStep step={step} api={api} actorName={actor!.name} actorEmail={actor!.email} locale={actor!.locale} timezone={actor!.timezone} />}
        </div>
      </main>
    </div>
  );
}

function sellerTitles(tx: Tx) {
  return [
    { short: tx({ ko: "브랜드 프로필", en: "Brand profile", ja: "ブランド" }), title: tx({ ko: "바이어가 처음 보게 될 브랜드 프로필", en: "Your brand, as buyers will first see it", ja: "バイヤーが最初に見るブランドプロフィール" }), lead: tx({ ko: "필수 항목만 채워도 다음으로 넘어갈 수 있습니다. 나머지는 나중에 채워도 됩니다.", en: "Only the required fields are needed to continue. Fill in the rest any time.", ja: "必須項目だけで次へ進めます。" }) },
    { short: tx({ ko: "제품", en: "Products", ja: "製品" }), title: tx({ ko: "대표 제품을 등록하세요", en: "Add your hero product", ja: "代表製品を登録" }), lead: tx({ ko: "사진과 핵심 정보가 있는 제품이 바이어의 눈에 먼저 띕니다.", en: "Products with photos and key facts get noticed first.", ja: "写真と主要情報のある製品が目に留まります。" }) },
    { short: tx({ ko: "바이어 조건", en: "Buyer conditions", ja: "バイヤー条件" }), title: tx({ ko: "어떤 시장, 어떤 바이어를 원하시나요?", en: "Which markets and buyers do you want?", ja: "どの市場・バイヤーを希望しますか？" }), lead: tx({ ko: "이 조건으로 바이어를 추천하고, 맞는 이유와 확인할 점을 함께 보여 드립니다.", en: "We use this to recommend buyers, with what fits and what to check.", ja: "この条件でバイヤーを推薦します。" }) },
    { short: tx({ ko: "바이어 탐색", en: "Discover buyers", ja: "バイヤー探索" }), title: tx({ ko: "조건에 맞는 해외 바이어", en: "Overseas buyers that fit", ja: "条件に合う海外バイヤー" }), lead: tx({ ko: "추천 근거를 보고 직접 고르세요. 마음에 드는 바이어는 저장하거나 바로 미팅을 준비할 수 있습니다.", en: "Read the reasons and choose for yourself. Save buyers or prepare a meeting right away.", ja: "根拠を見て自分で選んでください。" }) },
    { short: tx({ ko: "첫 미팅", en: "First meeting", ja: "最初の商談" }), title: tx({ ko: "첫 미팅 요청을 준비하세요", en: "Prepare your first meeting request", ja: "最初の商談リクエストを準備" }), lead: tx({ ko: "보내기 전에 마지막으로 확인합니다. 지금 보내지 않아도 괜찮습니다.", en: "You'll review everything before sending. You can also do this later.", ja: "送信前に確認します。あとでも大丈夫です。" }) },
    { short: tx({ ko: "완료", en: "Done", ja: "完了" }), title: tx({ ko: "준비가 끝났습니다", en: "You're all set", ja: "準備が整いました" }), lead: tx({ ko: "지금까지 입력한 내용입니다. 워크스페이스에서 이어서 바이어를 찾고 미팅을 관리하세요.", en: "Here's what you've set up. Continue finding buyers and managing meetings in your workspace.", ja: "ワークスペースで続けましょう。" }) },
  ];
}
function buyerTitles(tx: Tx) {
  return [
    { short: tx({ ko: "회사 프로필", en: "Company profile", ja: "会社" }), title: tx({ ko: "브랜드가 처음 보게 될 회사 프로필", en: "Your company, as brands will first see it", ja: "ブランドが最初に見る会社プロフィール" }), lead: tx({ ko: "필수 항목만 채워도 다음으로 넘어갈 수 있습니다.", en: "Only the required fields are needed to continue.", ja: "必須項目だけで次へ進めます。" }) },
    { short: tx({ ko: "유통 정보", en: "Distribution", ja: "流通情報" }), title: tx({ ko: "어디에서, 어떻게 판매하시나요?", en: "Where and how do you sell?", ja: "どこで、どう販売していますか？" }), lead: tx({ ko: "브랜드가 귀사를 판단하는 가장 중요한 정보입니다. 공개 범위는 직접 정할 수 있습니다.", en: "This is what brands look at most. You choose what is public.", ja: "公開範囲は自分で選べます。" }) },
    { short: tx({ ko: "소싱 조건", en: "Sourcing", ja: "仕入れ条件" }), title: tx({ ko: "어떤 제품을 찾으시나요?", en: "What are you sourcing?", ja: "どんな製品をお探しですか？" }), lead: tx({ ko: "이 조건으로 한국 브랜드를 추천합니다.", en: "We use this to recommend Korean brands.", ja: "この条件で韓国ブランドを推薦します。" }) },
    { short: tx({ ko: "브랜드 탐색", en: "Discover brands", ja: "ブランド探索" }), title: tx({ ko: "조건에 맞는 한국 브랜드", en: "Korean brands that fit", ja: "条件に合う韓国ブランド" }), lead: tx({ ko: "실제 등록된 제품을 보고 직접 고르세요.", en: "Browse real listed products and choose for yourself.", ja: "実際の製品を見て選んでください。" }) },
    { short: tx({ ko: "첫 미팅", en: "First meeting", ja: "最初の商談" }), title: tx({ ko: "첫 미팅 요청을 준비하세요", en: "Prepare your first meeting request", ja: "最初の商談リクエストを準備" }), lead: tx({ ko: "보내기 전에 마지막으로 확인합니다. 지금 보내지 않아도 괜찮습니다.", en: "You'll review everything before sending. You can also do this later.", ja: "送信前に確認します。" }) },
    { short: tx({ ko: "시작하기", en: "Welcome", ja: "ようこそ" }), title: tx({ ko: "TradeBridge에 오신 것을 환영합니다", en: "Welcome to TradeBridge", ja: "TradeBridgeへようこそ" }), lead: tx({ ko: "지금까지 입력한 내용입니다.", en: "Here's what you've set up.", ja: "これまでの入力内容です。" }) },
  ];
}

function SellerStep({ step, api, actorName, actorEmail }: { step: number; api: StepApi; actorName: string; actorEmail: string }) {
  const { actor } = useSession();
  const company = useOp("companies.get", { id: actor?.companyId ?? "" }, { enabled: !!actor?.companyId });
  if (actor?.companyId && company.isLoading) return <LoadingRows rows={4} />;
  const c = company.data ?? null;
  if (step === 0) return <SellerBrand api={api} company={c} actorName={actorName} actorEmail={actorEmail} />;
  if (!c) return <LoadingRows rows={4} />;
  if (step === 1) return <SellerProduct api={api} company={c} />;
  if (step === 2) return <SellerStrategy api={api} company={c} />;
  if (step === 3) return <SellerDiscovery api={api} company={c} />;
  if (step === 4) return <SellerMeeting api={api} company={c} />;
  return <SellerDone api={api} company={c} />;
}

function BuyerStep({ step, api, actorName, actorEmail, locale, timezone }: { step: number; api: StepApi; actorName: string; actorEmail: string; locale: string; timezone: string }) {
  const { actor } = useSession();
  const buyer = useOp("buyers.get", { id: actor?.buyerId ?? "" }, { enabled: !!actor?.buyerId });
  if (actor?.buyerId && buyer.isLoading) return <LoadingRows rows={4} />;
  const b = buyer.data ?? null;
  if (step === 0) return <BuyerCompanyStep api={api} buyer={b} actorName={actorName} actorEmail={actorEmail} locale={locale} timezone={timezone} />;
  if (!b) return <LoadingRows rows={4} />;
  if (step === 1) return <BuyerDistribution api={api} buyer={b} />;
  if (step === 2) return <BuyerSourcing api={api} buyer={b} />;
  if (step === 3) return <BuyerDiscovery api={api} buyer={b} />;
  if (step === 4) return <BuyerMeetingStep api={api} buyer={b} />;
  return <BuyerDone api={api} buyer={b} />;
}

// ── Edit pages (same forms, outside the setup) ───────────────
export function MatchConditionsView() {
  const { actor } = useSession();
  const api = useEditApi();
  const company = useOp("companies.get", { id: actor?.companyId ?? "" }, { enabled: !!actor?.companyId });
  if (!company.data) return <LoadingRows rows={5} />;
  return <EditFrame title={api.tx({ ko: "바이어 조건", en: "Buyer conditions", ja: "バイヤー条件" })}><SellerStrategy key={company.data.updatedAt} api={api} company={company.data} /></EditFrame>;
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
    <div className="mx-auto max-w-[1280px]">
      <PageHeader title={title} />
      <Card><CardContent className="p-5 sm:p-8">{children}</CardContent></Card>
    </div>
  );
}
