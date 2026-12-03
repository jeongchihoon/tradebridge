"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Check, CloudCheck, CloudOff, Loader2, LogOut } from "lucide-react";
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
import { IrisStage, ProgressFill } from "@/components/ui/iris-focus";
import { ActionSlot, useEditApi, type StepApi, type Tx } from "./step-kit";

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
  const [dir, setDir] = React.useState<1 | -1>(1);
  const [done, setDone] = React.useState<string[]>(saved?.doneSteps ?? []);
  const [busy, setBusy] = React.useState(false);
  const busyRef = React.useRef(false);
  const [saveState, setSaveState] = React.useState<"idle" | "saving" | "saved" | "error">(saved ? "saved" : "idle");
  const [target, setTarget] = React.useState<string | null>(null);
  const [slot, setSlot] = React.useState<HTMLDivElement | null>(null);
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

  const go = (n: number) => { setDir(n >= step ? 1 : -1); setStep(n); };
  // After the old step has faded out: jump to the top and move focus to the new title (screen readers announce it).
  const onSwapped = () => { window.scrollTo({ top: 0 }); requestAnimationFrame(() => heading.current?.focus({ preventScroll: true })); };
  const failNotice = () => toast.error(tx({ ko: "저장하지 못해 다음 단계로 넘어가지 않았습니다. 연결을 확인하고 다시 시도해 주세요.", en: "Couldn't save, so we stayed on this step. Check your connection and try again.", ja: "保存できなかったため、このステップに留まりました。もう一度お試しください。" }));
  const api: StepApi = {
    tx, busy, target, setTarget, formId: `ob-form-${step}`,
    run: async (f) => {
      if (busyRef.current) return; // ignore repeat clicks while saving
      busyRef.current = true; setBusy(true);
      try { await f(); } finally { busyRef.current = false; setBusy(false); }
    },
    back: () => go(Math.max(0, step - 1)),
    next: async (skipped, to) => {
      const key = skipped ? `${keys[step]}:skipped` : keys[step];
      const last = step === keys.length - 1;
      setSaveState("saving");
      // Moving on only after progress is stored: a failed save keeps the user on this step.
      const ok = await (async () => {
        if (step === 0) await refresh(); // the company / buyer profile now exists
        await save.mutateAsync({ step: last ? step : step + 1, done: [key], completed: last || undefined });
      })().then(() => true, () => false);
      if (!ok) { setSaveState("error"); failNotice(); return false; }
      setSaveState("saved");
      setDone((d) => [...d.filter((x) => x.replace(/:skipped$/, "") !== keys[step]), key]);
      track(skipped ? "onboarding_skipped_step" : "onboarding_step_completed", { role, step: keys[step] });
      if (last) { track("onboarding_completed", { role }); router.replace(to ?? "/app/dashboard"); }
      else go(step + 1);
      return true;
    },
  };
  const saveAndExit = () => api.run!(async () => {
    setSaveState("saving");
    const ok = await save.mutateAsync({ step }).then(() => true, () => false);
    if (!ok) { setSaveState("error"); failNotice(); return; }
    await logout(); router.replace("/");
  });
  const isDone = (k: string) => done.includes(k) || done.includes(`${k}:skipped`);
  const wide = step === 3;
  const width = wide ? "max-w-[1400px]" : "max-w-[1240px]";
  const status = {
    idle: { icon: CloudCheck, cls: "text-muted-foreground", t: tx({ ko: "단계마다 자동 저장", en: "Saved at every step", ja: "ステップごとに自動保存" }) },
    saving: { icon: Loader2, cls: "text-muted-foreground", t: tx({ ko: "저장 중…", en: "Saving…", ja: "保存中…" }) },
    saved: { icon: CloudCheck, cls: "text-success", t: tx({ ko: "계정에 저장됨", en: "Saved to your account", ja: "保存済み" }) },
    error: { icon: CloudOff, cls: "text-danger", t: tx({ ko: "저장 실패 · 다시 시도해 주세요", en: "Not saved · try again", ja: "保存失敗" }) },
  }[saveState];

  return (
    <div data-testid="onboarding" className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b bg-card/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-5 lg:px-10">
          <BrandMark href="/" />
          <span className="hidden h-5 w-px bg-border md:block" aria-hidden />
          <p className="hidden text-[14px] font-medium text-muted-foreground md:block">{role === "EXPORTER" ? tx({ ko: "브랜드 시작하기", en: "Brand setup", ja: "ブランド設定" }) : tx({ ko: "바이어 시작하기", en: "Buyer setup", ja: "バイヤー設定" })}</p>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <span className="hidden h-8 min-w-[150px] items-center justify-end overflow-hidden text-[13px] sm:inline-flex" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={saveState} className={cn("inline-flex items-center gap-1.5", status.cls)} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }}>
                  <status.icon className={cn("size-4", saveState === "saving" && "animate-spin")} aria-hidden />{status.t}
                </motion.span>
              </AnimatePresence>
            </span>
            <LocaleSwitch className="hidden sm:inline-flex" />
            <Button variant="outline" size="sm" className="h-10" onClick={() => void saveAndExit()} disabled={busy} data-testid="onboarding-exit"><LogOut />{tx({ ko: "저장 후 나가기", en: "Save and exit", ja: "保存して終了" })}</Button>
          </div>
        </div>
        <nav aria-label={tx({ ko: "설정 단계", en: "Setup steps", ja: "設定ステップ" })} className="mx-auto max-w-[1440px] px-5 lg:px-10">
          <ol className="flex gap-1.5 pb-3">
            {titles.map((t, i) => {
              const state = i === step ? "now" : isDone(keys[i]) || i < step ? "past" : "next";
              return (
                <li key={keys[i]} aria-current={i === step ? "step" : undefined} className="min-w-0 flex-1">
                  <div className="h-1 overflow-hidden rounded-full bg-border" aria-hidden>
                    <ProgressFill value={state === "next" ? 0 : 1} className={cn("h-full rounded-full", state === "now" ? "bg-primary" : "bg-iris-soft")} />
                  </div>
                  <p className={cn("mt-2 flex items-center gap-1.5 truncate text-[13px] transition-colors duration-200", state === "now" ? "font-semibold text-deep-iris" : "text-muted-foreground", "max-md:sr-only")}>
                    {state === "past" ? <Check className="size-3.5 shrink-0 text-primary" aria-hidden /> : <span className="tabular-nums text-subtle-foreground">{String(i + 1).padStart(2, "0")}</span>}
                    <span className="truncate">{t.short}</span>
                    {state === "past" && <span className="sr-only">{tx({ ko: "(완료)", en: "(done)", ja: "（完了）" })}</span>}
                  </p>
                </li>
              );
            })}
          </ol>
          <p className="-mt-1 pb-3 text-[13px] font-semibold text-deep-iris md:hidden" aria-hidden><span className="tabular-nums text-subtle-foreground">{String(step + 1).padStart(2, "0")}</span> {titles[step].short}</p>
        </nav>
      </header>
      <ActionSlot.Provider value={slot}>
        <main className={cn("mx-auto w-full flex-1 px-5 pb-16 pt-10 lg:px-10 lg:pt-14", width)} aria-labelledby="onboarding-title">
          <IrisStage stepKey={step} direction={dir} onEntered={onSwapped}>
            <p className="text-[13px] font-semibold tracking-[0.04em] text-primary">{tx({ ko: `${step + 1} / 6단계`, en: `Step ${step + 1} of 6`, ja: `ステップ ${step + 1} / 6` })}</p>
            <h1 id="onboarding-title" ref={heading} tabIndex={-1} className="mt-3 max-w-[820px] text-[32px] font-bold leading-[1.2] tracking-[-0.02em] text-deep-iris outline-none sm:text-[38px]">{titles[step].title}</h1>
            <p className="mt-3 max-w-[720px] text-[17px] leading-relaxed text-muted-foreground">{titles[step].lead}</p>
            <div className="mt-10 lg:mt-12">
              {role === "EXPORTER" ? <SellerStep step={step} api={api} actorName={actor!.name} actorEmail={actor!.email} /> : <BuyerStep step={step} api={api} actorName={actor!.name} actorEmail={actor!.email} locale={actor!.locale} timezone={actor!.timezone} />}
            </div>
          </IrisStage>
        </main>
        {/* Stays mounted across steps; each step portals its buttons in. */}
        <div className="sticky bottom-0 z-20 border-t bg-card/95 backdrop-blur-md">
          <div ref={setSlot} className={cn("mx-auto min-h-[80px] w-full px-4 py-3 sm:px-5 sm:py-3.5 lg:px-10", width)} />
        </div>
      </ActionSlot.Provider>
    </div>
  );
}

function sellerTitles(tx: Tx) {
  return [
    { short: tx({ ko: "브랜드 프로필", en: "Brand profile", ja: "ブランド" }), title: tx({ ko: "당신의 브랜드를 소개해주세요.", en: "Introduce your brand.", ja: "あなたのブランドを紹介してください。" }), lead: tx({ ko: "해외 바이어가 브랜드를 발견할 수 있도록 첫 번째 비즈니스 프로필을 만들어보세요.", en: "Create your first business profile so overseas buyers can discover your brand.", ja: "海外バイヤーがブランドを見つけられるよう、最初のビジネスプロフィールを作成しましょう。" }) },
    { short: tx({ ko: "첫 제품", en: "First product", ja: "最初の製品" }), title: tx({ ko: "세계 시장에 소개할 첫 제품을 등록하세요.", en: "Add the first product you'll show the world.", ja: "世界市場に紹介する最初の製品を登録しましょう。" }), lead: tx({ ko: "사진과 기본 거래 정보만 있으면 충분합니다. 나머지 정보는 나중에 채워도 됩니다.", en: "Photos and the basic trade terms are enough. Add the rest whenever you like.", ja: "写真と基本の取引情報だけで十分です。残りはあとで追加できます。" }) },
    { short: tx({ ko: "찾는 파트너", en: "Partners", ja: "パートナー" }), title: tx({ ko: "어떤 해외 파트너를 찾고 계신가요?", en: "What kind of overseas partner are you looking for?", ja: "どんな海外パートナーをお探しですか？" }), lead: tx({ ko: "꼭 필요한 조건과 원하면 좋은 조건을 나눠 주시면, 그에 맞춰 바이어를 추천해 드립니다.", en: "Tell us what's essential and what's a plus — we recommend buyers to match.", ja: "必須条件と希望条件を分けて教えていただくと、それに合わせてバイヤーを推薦します。" }) },
    { short: tx({ ko: "바이어 탐색", en: "Discover buyers", ja: "バイヤー探索" }), title: tx({ ko: "조건에 맞는 해외 바이어", en: "Overseas buyers that fit", ja: "条件に合う海外バイヤー" }), lead: tx({ ko: "추천 근거를 보고 직접 고르세요. 마음에 드는 바이어는 저장하거나 바로 미팅을 준비할 수 있습니다.", en: "Read the reasons and choose for yourself. Save buyers or prepare a meeting right away.", ja: "根拠を見て自分で選んでください。" }) },
    { short: tx({ ko: "첫 미팅", en: "First meeting", ja: "最初の商談" }), title: tx({ ko: "첫 미팅 요청을 준비하세요", en: "Prepare your first meeting request", ja: "最初の商談リクエストを準備" }), lead: tx({ ko: "보내기 전에 마지막으로 확인합니다. 지금 보내지 않아도 괜찮습니다.", en: "You'll review everything before sending. You can also do this later.", ja: "送信前に確認します。あとでも大丈夫です。" }) },
    { short: tx({ ko: "완료", en: "Done", ja: "完了" }), title: tx({ ko: "준비가 끝났습니다", en: "You're all set", ja: "準備が整いました" }), lead: tx({ ko: "지금까지 입력한 내용입니다. 워크스페이스에서 이어서 바이어를 찾고 미팅을 관리하세요.", en: "Here's what you've set up. Continue finding buyers and managing meetings in your workspace.", ja: "ワークスペースで続けましょう。" }) },
  ];
}
function buyerTitles(tx: Tx) {
  return [
    { short: tx({ ko: "회사 프로필", en: "Company Profile", ja: "会社プロフィール" }), title: tx({ ko: "어떤 회사인지 브랜드에게 알려 주세요.", en: "Tell Korean brands who you are.", ja: "韓国ブランドに御社を紹介してください。" }), lead: tx({ ko: "한국 브랜드가 귀사를 믿고 미팅을 수락할 수 있도록 첫 번째 회사 프로필을 만들어 보세요.", en: "Create the company profile Korean brands see before they accept a meeting.", ja: "ブランドが商談を受ける前に見る会社プロフィールを作成しましょう。" }) },
    { short: tx({ ko: "유통 정보", en: "Distribution Profile", ja: "流通情報" }), title: tx({ ko: "어디에서, 어떻게 판매하시나요?", en: "Where and how do you sell?", ja: "どこで、どう販売していますか？" }), lead: tx({ ko: "브랜드가 귀사를 판단할 때 가장 많이 보는 정보입니다. 공개 범위는 직접 정할 수 있습니다.", en: "This is what brands look at most. You decide what is public.", ja: "ブランドが最もよく見る情報です。公開範囲は自分で選べます。" }) },
    { short: tx({ ko: "소싱 조건", en: "Sourcing Preferences", ja: "仕入れ条件" }), title: tx({ ko: "어떤 제품을 찾고 계신가요?", en: "What are you looking to source?", ja: "どんな製品をお探しですか？" }), lead: tx({ ko: "꼭 필요한 조건과 원하면 좋은 조건을 나눠 주시면, 그에 맞춰 한국 브랜드를 추천해 드립니다.", en: "Separate must-haves from nice-to-haves and we'll recommend Korean brands to match.", ja: "必須条件と希望条件を分けていただくと、それに合わせてブランドを推薦します。" }) },
    { short: tx({ ko: "AI 브랜드 탐색", en: "AI Brand Discovery", ja: "AIブランド探索" }), title: tx({ ko: "조건에 맞는 한국 브랜드", en: "Korean brands that fit your brief", ja: "条件に合う韓国ブランド" }), lead: tx({ ko: "실제로 등록된 제품을 보고 직접 고르세요. 마음에 드는 브랜드는 저장해 두세요.", en: "Browse real listed products and choose for yourself. Save the brands you like.", ja: "実際の製品を見て選んでください。" }) },
    { short: tx({ ko: "첫 미팅", en: "First Meeting", ja: "最初の商談" }), title: tx({ ko: "첫 미팅 요청을 준비하세요", en: "Prepare your first meeting request", ja: "最初の商談リクエストを準備" }), lead: tx({ ko: "보내기 전에 마지막으로 확인합니다. 지금 보내지 않아도 괜찮습니다.", en: "You'll review everything before sending. You can also do this later.", ja: "送信前に確認します。あとでも大丈夫です。" }) },
    { short: tx({ ko: "워크스페이스", en: "Workspace", ja: "ワークスペース" }), title: tx({ ko: "준비가 끝났습니다", en: "Your workspace is ready", ja: "ワークスペースの準備ができました" }), lead: tx({ ko: "지금까지 입력한 내용입니다. 워크스페이스에서 브랜드를 찾고 미팅을 관리하세요.", en: "Here's what you've set up. Find brands and manage meetings in your workspace.", ja: "ワークスペースでブランド探しと商談管理を続けましょう。" }) },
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
