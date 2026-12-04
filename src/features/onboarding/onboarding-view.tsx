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
import { ObsidianFocus, ProgressFill } from "@/components/motion/obsidian-focus";
import { ActionSlot, StepHead, useEditApi, type StepApi, type Tx } from "./step-kit";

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
  const [saveState, setSaveState] = React.useState<"idle" | "saving" | "saved" | "draft" | "error">(saved ? "saved" : "idle");
  const [target, setTarget] = React.useState<string | null>(null);
  const [slot, setSlot] = React.useState<HTMLDivElement | null>(null);
  const heading = React.useRef<HTMLHeadingElement>(null);
  const started = React.useRef(false);
  const exitAfterSave = React.useRef(false);
  const draftSnapshot = React.useRef<(() => Record<string, unknown>) | null>(null);
  const keys = STEP_KEYS[role];
  const draftKey = `tb_onboarding_draft:${actor?.userId}:${step}`;
  const titles = role === "EXPORTER" ? sellerTitles(tx) : buyerTitles(tx);

  // A progress row from the first screen on keeps the setup open while the profile is being created.
  React.useEffect(() => {
    if (saved || started.current) return;
    started.current = true;
    save.mutate({ step: 0 });
  }, [saved, save]);
  React.useEffect(() => { track("onboarding_step_viewed", { role, step: keys[step] }); }, [role, step, keys]);
  React.useEffect(() => {
    const raw = localStorage.getItem(draftKey);
    if (!raw) return;
    requestAnimationFrame(() => setSaveState("draft"));
    const restore = () => {
      const form = document.getElementById(`ob-form-${step}`);
      if (!form) return false;
      try {
        const parsed = JSON.parse(raw) as { fields?: Record<string, string> } & Record<string, string>;
        const fields = parsed.fields ?? parsed;
        for (const [id, value] of Object.entries(fields)) {
          const el = document.getElementById(id);
          if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) continue;
          if (el.value === value) continue;
          const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
          Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
      } catch { localStorage.removeItem(draftKey); }
      return true;
    };
    if (restore()) return;
    const observer = new MutationObserver(() => { if (restore()) observer.disconnect(); });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [draftKey, step]);

  const go = (n: number) => { draftSnapshot.current = null; setDir(n >= step ? 1 : -1); setStep(n); };
  // After the old step has faded out: jump to the top and move focus to the new title (screen readers announce it).
  const onSwapped = () => { window.scrollTo({ top: 0 }); requestAnimationFrame(() => heading.current?.focus({ preventScroll: true })); };
  const failNotice = () => toast.error(tx({ ko: "저장하지 못해 다음 단계로 넘어가지 않았습니다. 연결을 확인하고 다시 시도해 주세요.", en: "Couldn't save, so we stayed on this step. Check your connection and try again.", ja: "保存できなかったため、このステップに留まりました。もう一度お試しください。" }));
  const api: StepApi = {
    tx, busy, target, setTarget, formId: `ob-form-${step}`,
    draft: {
      read: () => { try { const raw = localStorage.getItem(draftKey); return raw ? (JSON.parse(raw) as { state?: Record<string, unknown> }).state ?? null : null; } catch { return null; } },
      register: (get) => { draftSnapshot.current = get; },
      clear: () => { localStorage.removeItem(draftKey); },
    },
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
        await save.mutateAsync({ step: exitAfterSave.current ? step : last ? step : step + 1, done: [key], completed: !exitAfterSave.current && last || undefined });
      })().then(() => true, () => false);
      if (!ok) { exitAfterSave.current = false; setSaveState("error"); failNotice(); return false; }
      setSaveState("saved");
      localStorage.removeItem(draftKey);
      if (exitAfterSave.current) { exitAfterSave.current = false; await logout(); router.replace("/"); return true; }
      setDone((d) => [...d.filter((x) => x.replace(/:skipped$/, "") !== keys[step]), key]);
      track(skipped ? "onboarding_skipped_step" : "onboarding_step_completed", { role, step: keys[step] });
      if (last) { track("onboarding_completed", { role }); router.replace(to ?? "/app/dashboard"); }
      else go(step + 1);
      return true;
    },
    afterSubmit: async () => {
      if (!exitAfterSave.current) return;
      exitAfterSave.current = false;
      const ok = await save.mutateAsync({ step }).then(() => true, () => false);
      if (!ok) { setSaveState("error"); failNotice(); return; }
      await logout(); router.replace("/");
    },
  };
  const saveAndExit = () => {
    if (busyRef.current) return;
    setSaveState("saving");
    const form = document.getElementById(api.formId!);
    if (form instanceof HTMLFormElement) {
      const fields: Record<string, string> = {};
      for (const el of Array.from(form.elements)) {
        if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || !el.id) continue;
        if (el.type === "password" || el.type === "email" || /contact|email|phone/i.test(el.id)) continue;
        fields[el.id] = el.value;
      }
      localStorage.setItem(draftKey, JSON.stringify({ fields, state: draftSnapshot.current?.() ?? {} }));
      exitAfterSave.current = true;
      form.requestSubmit();
      return;
    }
    void api.run!(async () => {
      const ok = await save.mutateAsync({ step }).then(() => true, () => false);
      if (!ok) { setSaveState("error"); failNotice(); return; }
      await logout(); router.replace("/");
    });
  };
  const isDone = (k: string) => done.includes(k) || done.includes(`${k}:skipped`);
  // Steps 1-3 are editors: white work area + black live preview. 4-6 use the full width.
  const split = step <= 2;
  const wide = step === 3;
  const width = wide ? "max-w-[1440px]" : "max-w-[1240px]";
  const status = {
    idle: { icon: CloudCheck, cls: "text-muted-foreground", t: tx({ ko: "단계마다 자동 저장", en: "Saved at every step", ja: "ステップごとに自動保存" }) },
    saving: { icon: Loader2, cls: "text-muted-foreground", t: tx({ ko: "저장 중…", en: "Saving…", ja: "保存中…" }) },
    saved: { icon: CloudCheck, cls: "text-foreground", t: tx({ ko: "계정에 저장됨", en: "Saved to your account", ja: "保存済み" }) },
    draft: { icon: CloudCheck, cls: "text-foreground", t: tx({ ko: "이 기기에 임시 저장됨", en: "Draft saved on this device", ja: "この端末に下書きを保存" }) },
    error: { icon: CloudOff, cls: "text-danger", t: tx({ ko: "저장 실패 · 다시 시도해 주세요", en: "Not saved · try again", ja: "保存失敗" }) },
  }[saveState];
  const head = (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"><span className="tabular-nums text-foreground">{String(step + 1).padStart(2, "0")}</span><span className="mx-2 text-silver-border">/</span>06 · {titles[step].short}</p>
      <h1 id="onboarding-title" ref={heading} tabIndex={-1} className="mt-4 max-w-[760px] text-[32px] font-semibold leading-[1.14] tracking-[-0.03em] text-foreground outline-none sm:text-[40px]">{titles[step].title}</h1>
      <p className="mt-4 max-w-[620px] text-[16px] leading-relaxed text-muted-foreground sm:text-[17px]">{titles[step].lead}</p>
    </div>
  );
  const body = role === "EXPORTER" ? <SellerStep step={step} api={api} actorName={actor!.name} actorEmail={actor!.email} /> : <BuyerStep step={step} api={api} actorName={actor!.name} actorEmail={actor!.email} locale={actor!.locale} timezone={actor!.timezone} />;

  return (
    <div data-testid="onboarding" className="flex min-h-dvh flex-col bg-background" style={{ "--ob-top": "116px", "--ob-bar": "81px" } as React.CSSProperties}>
      {/* Black header: wordmark, step, save state and exit stay put while the step body changes. */}
      <header className="on-dark surface-graphite-soft sticky top-0 z-30 border-b border-black-border text-white">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-4 px-5 lg:px-10">
          <BrandMark href="/" />
          <span className="hidden h-5 w-px bg-black-border md:block" aria-hidden />
          <p className="hidden text-[14px] text-muted-foreground md:block">{role === "EXPORTER" ? tx({ ko: "브랜드 시작하기", en: "Brand setup", ja: "ブランド設定" }) : tx({ ko: "바이어 시작하기", en: "Buyer setup", ja: "バイヤー設定" })}</p>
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
        <nav aria-label={tx({ ko: "설정 단계", en: "Setup steps", ja: "設定ステップ" })} className="mx-auto max-w-[1600px] px-5 md:h-[52px] lg:px-10">
          <ol className="flex gap-1.5 pb-3 md:pb-0">
            {titles.map((t, i) => {
              const state = i === step ? "now" : isDone(keys[i]) || i < step ? "past" : "next";
              return (
                <li key={keys[i]} aria-current={i === step ? "step" : undefined} className="min-w-0 flex-1">
                  <div className="h-[3px] overflow-hidden rounded-full bg-black-border" aria-hidden>
                    <ProgressFill value={state === "next" ? 0 : 1} className={cn("h-full rounded-full", state === "now" ? "bg-white" : "bg-silver/70")} />
                  </div>
                  <p className={cn("mt-2 flex items-center gap-1.5 truncate text-[13px] transition-colors duration-200", state === "now" ? "font-medium text-white" : state === "past" ? "text-silver" : "text-subtle-foreground", "max-md:sr-only")}>
                    {state === "past" ? <Check className="size-3.5 shrink-0" aria-hidden /> : <span className="tabular-nums">{String(i + 1).padStart(2, "0")}</span>}
                    <span className="truncate">{t.short}</span>
                    {state === "past" && <span className="sr-only">{tx({ ko: "(완료)", en: "(done)", ja: "（完了）" })}</span>}
                  </p>
                </li>
              );
            })}
          </ol>
          <p className="-mt-1 pb-3 text-[13px] font-medium text-white md:hidden" aria-hidden><span className="tabular-nums text-silver">{String(step + 1).padStart(2, "0")}</span> {titles[step].short}</p>
        </nav>
      </header>
      <ActionSlot.Provider value={slot}>
        <main className="w-full flex-1" aria-labelledby="onboarding-title">
          <ObsidianFocus stepKey={step} direction={dir} onEntered={onSwapped}>
            {/* The title travels inside the animated pane, so the leaving step keeps its own title until it is gone. */}
            <StepHead.Provider value={split ? head : null}>
              {split ? body : (
                <>
                  {/* Full-width steps: the title sits on a black band that continues the header; the work stays on white. */}
                  <div className="on-dark bg-obsidian"><div className={cn("mx-auto px-5 pb-12 pt-10 lg:px-10 lg:pb-14 lg:pt-14", width)}>{head}</div></div>
                  <div className={cn("mx-auto px-5 pb-16 pt-10 lg:px-10", width)}>{body}</div>
                </>
              )}
            </StepHead.Provider>
          </ObsidianFocus>
        </main>
        {/* Stays mounted across steps; each step portals its buttons in. On editor steps it follows the white/black split. */}
        <div className={cn("sticky bottom-0 z-20 grid", split && "lg:grid-cols-[minmax(0,60fr)_minmax(0,40fr)]")}>
          <div className="border-t bg-card/95 backdrop-blur-md">
            <div ref={setSlot} className={cn("mx-auto min-h-[80px] w-full px-4 py-3 sm:px-8 sm:py-3.5", split ? "max-w-[888px] lg:px-12 xl:px-16" : cn("lg:px-10", width))} />
          </div>
          {split && <div className="hidden border-t border-black-border bg-obsidian lg:block" aria-hidden />}
        </div>
      </ActionSlot.Provider>
    </div>
  );
}

function sellerTitles(tx: Tx) {
  return [
    { short: tx({ ko: "브랜드 프로필", en: "Brand profile", ja: "ブランド" }), title: tx({ ko: "당신의 브랜드를 소개해주세요.", en: "Introduce your brand.", ja: "あなたのブランドを紹介してください。" }), lead: tx({ ko: "해외 바이어가 브랜드를 발견할 수 있도록 첫 번째 비즈니스 프로필을 만들어보세요.", en: "Create your first business profile so overseas buyers can discover your brand.", ja: "海外バイヤーがブランドを見つけられるよう、最初のビジネスプロフィールを作成しましょう。" }) },
    { short: tx({ ko: "제품 등록", en: "Products", ja: "製品登録" }), title: tx({ ko: "소개할 제품을 등록하세요.", en: "Add the products you want to share.", ja: "紹介する製品を登録してください。" }), lead: tx({ ko: "제품을 하나씩 저장하며 여러 개 등록할 수 있습니다. 나머지 정보는 나중에 채워도 됩니다.", en: "Save products one at a time. You can add more here and fill in other details later.", ja: "製品を1つずつ保存し、複数登録できます。詳細は後から追加できます。" }) },
    { short: tx({ ko: "찾는 파트너", en: "Partners", ja: "パートナー" }), title: tx({ ko: "어떤 해외 파트너를 찾고 계신가요?", en: "What kind of overseas partner are you looking for?", ja: "どんな海外パートナーをお探しですか？" }), lead: tx({ ko: "꼭 필요한 조건과 원하면 좋은 조건을 나눠 주시면, 그에 맞춰 바이어를 추천해 드립니다.", en: "Tell us what's essential and what's a plus — we recommend buyers to match.", ja: "必須条件と希望条件を分けて教えていただくと、それに合わせてバイヤーを推薦します。" }) },
    { short: tx({ ko: "바이어 탐색", en: "Discover buyers", ja: "バイヤー探索" }), title: tx({ ko: "다음 파트너를 직접 발견하세요.", en: "Discover your next partner.", ja: "次のパートナーを見つけましょう。" }), lead: tx({ ko: "추천 근거를 보고 직접 고르세요. 마음에 드는 바이어는 저장하거나 바로 미팅을 준비할 수 있습니다.", en: "Read the reasons and choose for yourself. Save buyers or prepare a meeting right away.", ja: "根拠を見て自分で選んでください。" }) },
    { short: tx({ ko: "미팅 준비", en: "Prepare a meeting", ja: "商談の準備" }), title: tx({ ko: "미팅 요청을 검토해 보세요.", en: "Review a meeting request.", ja: "商談リクエストを確認しましょう。" }), lead: tx({ ko: "상대와 내용을 확인하고 보낼 수 있습니다. 지금 보내지 않아도 됩니다.", en: "Check the partner and message before sending. You can do this later.", ja: "相手と内容を確認してから送信できます。あとでも大丈夫です。" }) },
    { short: tx({ ko: "준비 확인", en: "Review setup", ja: "設定の確認" }), title: tx({ ko: "입력한 내용을 확인하세요.", en: "Review what you've set up.", ja: "入力内容を確認しましょう。" }), lead: tx({ ko: "프로필 공개 상태와 미팅 요청 여부를 확인하고, 다음 할 일을 고르세요.", en: "Check your profile status and meeting requests, then choose your next step.", ja: "プロフィールの公開状況と商談リクエストを確認し、次の作業を選びましょう。" }) },
  ];
}
function buyerTitles(tx: Tx) {
  return [
    { short: tx({ ko: "회사 프로필", en: "Company Profile", ja: "会社プロフィール" }), title: tx({ ko: "어떤 회사인지 브랜드에게 알려 주세요.", en: "Tell Korean brands who you are.", ja: "韓国ブランドに御社を紹介してください。" }), lead: tx({ ko: "한국 브랜드가 귀사를 믿고 미팅을 수락할 수 있도록 첫 번째 회사 프로필을 만들어 보세요.", en: "Create the company profile Korean brands see before they accept a meeting.", ja: "ブランドが商談を受ける前に見る会社プロフィールを作成しましょう。" }) },
    { short: tx({ ko: "유통 정보", en: "Distribution Profile", ja: "流通情報" }), title: tx({ ko: "어디에서, 어떻게 판매하시나요?", en: "Where and how do you sell?", ja: "どこで、どう販売していますか？" }), lead: tx({ ko: "브랜드가 귀사를 판단할 때 가장 많이 보는 정보입니다. 공개 범위는 직접 정할 수 있습니다.", en: "This is what brands look at most. You decide what is public.", ja: "ブランドが最もよく見る情報です。公開範囲は自分で選べます。" }) },
    { short: tx({ ko: "소싱 조건", en: "Sourcing Preferences", ja: "仕入れ条件" }), title: tx({ ko: "어떤 제품을 찾고 계신가요?", en: "What are you looking to source?", ja: "どんな製品をお探しですか？" }), lead: tx({ ko: "꼭 필요한 조건과 원하면 좋은 조건을 나눠 주시면, 그에 맞춰 한국 브랜드를 추천해 드립니다.", en: "Separate must-haves from nice-to-haves and we'll recommend Korean brands to match.", ja: "必須条件と希望条件を分けていただくと、それに合わせてブランドを推薦します。" }) },
    { short: tx({ ko: "AI 브랜드 탐색", en: "AI Brand Discovery", ja: "AIブランド探索" }), title: tx({ ko: "함께할 한국 브랜드를 발견하세요.", en: "Discover the brands you'll carry.", ja: "取り扱う韓国ブランドを見つけましょう。" }), lead: tx({ ko: "실제로 등록된 제품을 보고 직접 고르세요. 마음에 드는 브랜드는 저장해 두세요.", en: "Browse real listed products and choose for yourself. Save the brands you like.", ja: "実際の製品を見て選んでください。" }) },
    { short: tx({ ko: "미팅 준비", en: "Prepare a meeting", ja: "商談の準備" }), title: tx({ ko: "미팅 요청을 검토해 보세요.", en: "Review a meeting request.", ja: "商談リクエストを確認しましょう。" }), lead: tx({ ko: "상대와 내용을 확인하고 보낼 수 있습니다. 지금 보내지 않아도 됩니다.", en: "Check the partner and message before sending. You can do this later.", ja: "相手と内容を確認してから送信できます。あとでも大丈夫です。" }) },
    { short: tx({ ko: "준비 확인", en: "Review setup", ja: "設定の確認" }), title: tx({ ko: "입력한 내용을 확인하세요.", en: "Review what you've set up.", ja: "入力内容を確認しましょう。" }), lead: tx({ ko: "프로필 공개 상태와 미팅 요청 여부를 확인하고, 다음 할 일을 고르세요.", en: "Check your profile status and meeting requests, then choose your next step.", ja: "プロフィールの公開状況と商談リクエストを確認し、次の作業を選びましょう。" }) },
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
