"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { AlertCircle, ArrowLeft, ArrowRight, Clock3, FlaskConical } from "lucide-react";
import { useSession, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Dialog, SheetContent } from "@/components/ui/overlay";
import { BrandPanel } from "@/features/brand/brand-panel";
import { cn } from "@/lib/utils";
import type { SceneId } from "@/features/brand/scenes";

export type Tx = ReturnType<typeof useTx>;

/** What a step gets to move the setup forward. */
export interface StepApi {
  /** Saves progress and moves on. Resolves false (and stays on the step) if progress couldn't be saved. */
  next: (skipped?: boolean, to?: string) => Promise<boolean>;
  back: () => void;
  /** Skips the remaining optional steps up to `key` (each is stored as skipped). */
  skipTo?: (key: string) => Promise<boolean>;
  busy: boolean;
  tx: Tx;
  /** The same form outside the setup (a settings page): one Save button. */
  edit?: boolean;
  /** Runs a save once at a time (repeat clicks are ignored) and shows the busy state on the bottom bar. */
  run?: (f: () => Promise<unknown>) => Promise<void>;
  /** id of the step's <form>, so the bottom bar (rendered outside it) can submit it. */
  formId?: string;
  /** Partner chosen in the discovery step for the meeting step. */
  target?: string | null;
  setTarget?: (id: string | null) => void;
  /** Called when a form submit finishes without moving to another step. */
  afterSubmit?: () => Promise<void>;
  /** Local, per-user draft for fields that cannot yet be saved to the server. */
  draft?: { read: () => Record<string, unknown> | null; register: (get: () => Record<string, unknown>) => void; clear?: () => void };
}

/** Each editor restores its own controlled choices and registers a snapshot for Save and exit. */
export function useStepDraft(api: StepApi, values: Record<string, unknown>, restore: (values: Record<string, unknown>) => void) {
  const hydrated = React.useRef(false);
  React.useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    const saved = api.draft?.read();
    if (saved) queueMicrotask(() => restore(saved));
  }, [api.draft, restore]);
  React.useEffect(() => { api.draft?.register(() => values); }, [api.draft, values]);
}

/** Lets the setup forms double as edit pages (match conditions, distribution, sourcing). */
export function useEditApi(): StepApi {
  const tx = useTx();
  return { tx, busy: false, edit: true, formId: "edit-form", run: async (f) => { await f(); }, back: () => undefined, next: async () => { toast.success(tx({ ko: "저장했습니다", en: "Saved", ja: "保存しました" })); return true; } };
}

/** The setup's bottom bar lives outside the animated step so it never remounts; steps portal their buttons into it. */
export const ActionSlot = React.createContext<HTMLElement | null>(null);

/** Bottom action bar: back, a hint, "later", and the main action. */
export function Actions({ api, primary, onSkip, disabled, form, onPrimary, first, hint, primaryTestId = "onboarding-next", secondarySubmit }: { api: StepApi; primary?: string; onSkip?: () => unknown; disabled?: boolean; form?: boolean; onPrimary?: () => unknown; first?: boolean; hint?: string; primaryTestId?: string; secondarySubmit?: { label: string; name: string; value: string; testId: string } }) {
  const slot = React.useContext(ActionSlot);
  const [running, setRunning] = React.useState(false);
  const run = async (f: () => unknown) => {
    const safe = async () => { try { await f(); } catch (e) { toast.error(errText(api.tx, e)); } };
    if (api.run && !api.edit) return api.run(safe);
    if (running) return; // no double submits
    setRunning(true);
    try { await safe(); } finally { setRunning(false); }
  };
  const busy = api.busy || running;
  if (api.edit) return (
    <div className="flex justify-end border-t pt-6">
      <Button type={form ? "submit" : "button"} form={form ? api.formId : undefined} size="xl" className="min-w-36" disabled={disabled} loading={busy} data-testid="profile-save" onClick={form ? undefined : () => void run(() => onPrimary?.())}>{api.tx({ ko: "저장", en: "Save", ja: "保存" })}</Button>
    </div>
  );
  const bar = (
    <div className={cn("flex items-center gap-2 sm:gap-3", secondarySubmit && "max-sm:flex-wrap")}>
      {!first && (
        <Button type="button" variant="ghost" size="xl" className="w-14 shrink-0 px-0 font-medium sm:w-auto sm:px-4" onClick={api.back} disabled={busy} data-testid="onboarding-back" aria-label={api.tx({ ko: "이전", en: "Back", ja: "戻る" })}>
          <ArrowLeft /><span className="hidden sm:inline">{api.tx({ ko: "이전", en: "Back", ja: "戻る" })}</span>
        </Button>
      )}
      {hint && <p className="hidden max-w-[460px] text-[14px] leading-snug text-muted-foreground md:block">{hint}</p>}
      <div className={cn("ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-none sm:gap-2.5", secondarySubmit && "max-sm:contents")}>
        {onSkip && <Button type="button" variant="outline" size="xl" className={cn("shrink-0 px-4 font-medium sm:px-6", secondarySubmit && "max-sm:ml-auto")} onClick={() => void run(onSkip)} disabled={busy} data-testid="onboarding-skip"><Clock3 className="max-sm:hidden" />{api.tx({ ko: "나중에 하기", en: "Skip for now", ja: "あとで" })}</Button>}
        {secondarySubmit && <Button type="submit" form={api.formId} name={secondarySubmit.name} value={secondarySubmit.value} variant="outline" size="xl" className="min-w-0 flex-1 px-2 max-sm:order-3 max-sm:basis-[calc(50%-0.25rem)] sm:flex-none sm:px-5" disabled={busy || disabled} data-testid={secondarySubmit.testId}><span className="truncate">{secondarySubmit.label}</span></Button>}
        {primary && (
          <Button type={form ? "submit" : "button"} form={form ? api.formId : undefined} size="xl" className={cn("min-w-0 flex-1 px-4 sm:min-w-48 sm:flex-none sm:px-7", secondarySubmit && "max-sm:order-4 max-sm:basis-[calc(50%-0.25rem)] max-sm:px-2")} disabled={disabled} loading={busy} data-testid={primaryTestId}
            onClick={form ? undefined : () => void run(() => (onPrimary ? onPrimary() : api.next()))}>
            <span className="truncate">{primary}</span><ArrowRight className="max-sm:hidden" />
          </Button>
        )}
      </div>
    </div>
  );
  if (slot) return createPortal(bar, slot);
  return <div className="sticky bottom-0 z-20 mt-10 border-t bg-card/95 px-5 py-3.5 backdrop-blur">{bar}</div>;
}

/** Form submit that runs through the setup's single-flight saver. */
export const submitWith = (api: StepApi, f: () => Promise<unknown>) => (e: React.FormEvent) => { e.preventDefault(); const submit = async () => { await f(); await api.afterSubmit?.(); }; void (api.run ? api.run(submit) : submit()); };

export function ErrorLine({ text }: { text: string }) { return text ? <p role="alert" className="mt-6 flex items-start gap-2 rounded-[12px] border border-danger/20 bg-danger-soft px-4 py-3.5 text-[15px] text-danger"><AlertCircle className="mt-0.5 size-[18px] shrink-0" aria-hidden />{text}</p> : null; }
export const errText = (tx: Tx, e: unknown) => {
  if (e && typeof e === "object" && "issues" in e) return tx({ ko: "필수 항목을 확인해 주세요.", en: "Please check the required fields.", ja: "必須項目を確認してください。" });
  return e && typeof e === "object" && "message" in e ? String((e as { message: string }).message) : tx({ ko: "저장하지 못했습니다. 다시 시도해 주세요.", en: "Couldn't save. Please try again.", ja: "保存できませんでした。もう一度お試しください。" });
};
export const options = <T extends string>(labels: Record<T, { ko: string; en: string }>, tx: Tx) => (Object.keys(labels) as T[]).map((value) => ({ value, label: tx(labels[value]) }));
export const num = (v: string) => (v.trim() === "" ? null : Number(v));

/** The current step's title block. Set by the setup wizard (onboarding stage); null on workspace edit pages. */
export const StepHead = React.createContext<React.ReactNode | null>(null);

/**
 * Editor layout. In the setup: a white work area (~60%) and a black live preview (~40%) that runs the full
 * height beside it, sticky under the header. On phones the preview folds into a black bar under the form.
 * On workspace edit pages: the form plus a black preview panel.
 */
export function Split({ children, aside, scene }: { children: React.ReactNode; aside: React.ReactNode; wideAside?: boolean; scene: SceneId }) {
  const head = React.useContext(StepHead);
  const tx = useTx();
  const [open, setOpen] = React.useState(false);
  if (head === null) {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_400px] xl:gap-12">
        <div className="min-w-0">{children}</div>
        <div className="on-dark min-w-0 self-start rounded-[16px] bg-obsidian p-6 lg:sticky lg:top-6">{aside}</div>
      </div>
    );
  }
  return (
    <div className="lg:grid lg:min-h-[calc(100dvh-var(--ob-top)-var(--ob-bar))] lg:grid-cols-[minmax(0,60fr)_minmax(0,40fr)]">
      <div className="min-w-0 bg-card px-5 pb-12 pt-10 sm:px-8 lg:px-12 lg:pb-20 lg:pt-14 xl:px-16">
        <div className="mx-auto max-w-[760px]">
          {head}
          <Dialog open={open} onOpenChange={setOpen}>
            <Button type="button" variant="outline" size="sm" className="mt-6" onClick={() => setOpen(true)} data-testid="onboarding-preview-open">{tx({ ko: "입력 내용 미리보기", en: "Preview your details", ja: "入力内容をプレビュー" })}</Button>
            <SheetContent title={tx({ ko: "입력 내용 미리보기", en: "Preview your details", ja: "入力内容をプレビュー" })}>
              <div className="on-dark min-h-full bg-obsidian p-6">{aside}</div>
            </SheetContent>
          </Dialog>
          <div className="mt-10 lg:mt-12">{children}</div>
        </div>
      </div>
      <div className="min-h-[190px] lg:hidden"><BrandPanel scene={scene} compact noShot /></div>
      {/* Sticky on a wrapper: the panel's material sets position: relative, which would turn `top` into an offset. */}
      <div className="hidden lg:block"><div className="sticky top-[var(--ob-top)] h-[calc(100dvh-var(--ob-top)-var(--ob-bar))]"><BrandPanel scene={scene} compact /></div></div>
    </div>
  );
}

/** Review status shown while our team checks a new profile — browsing and saving still work. */
export function PendingNote({ tx, buyer }: { tx: Tx; buyer?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-[14px] border border-mist bg-porcelain px-5 py-4 text-[15px] sm:flex-row sm:items-center sm:gap-4">
      <span className="inline-flex shrink-0 items-center gap-2 font-semibold text-deep"><span className="size-2 rounded-full bg-silver" aria-hidden />{tx({ ko: "운영팀 확인 중", en: "Under review", ja: "運営チーム確認中" })}</span>
      <span className="text-muted-foreground">{buyer
        ? tx({ ko: "확인이 끝나면 브랜드에게 회사가 공개됩니다. 그전에도 브랜드를 찾아보고 저장할 수 있습니다.", en: "Once approved, brands can see your company. Meanwhile you can browse and save brands.", ja: "確認後、ブランドに会社が公開されます。その間もブランドを閲覧・保存できます。" })
        : tx({ ko: "확인이 끝나면 바이어에게 브랜드가 공개됩니다. 그전에도 바이어를 찾아보고 저장할 수 있습니다.", en: "Once approved, buyers can see your brand. Meanwhile you can browse and save buyers.", ja: "確認後、バイヤーにブランドが公開されます。その間もバイヤーを閲覧・保存できます。" })}</span>
    </div>
  );
}

/** "How this is used" list in the right column. */
export function UsageNotes({ title, items }: { title: string; items: { k: string; v: string }[] }) {
  return (
    <div className="mt-10 border-t pt-6">
      <p className="text-[14px] font-semibold text-foreground">{title}</p>
      <dl className="mt-3 space-y-3 text-[14px]">
        {items.map((x) => <div key={x.k}><dt className="font-medium">{x.k}</dt><dd className="text-muted-foreground">{x.v}</dd></div>)}
      </dl>
    </div>
  );
}

export function SummaryRow({ label, values, empty }: { label: string; values: string[]; empty: string }) {
  return (
    <div className="border-t py-3 first:border-t-0 first:pt-0">
      <p className="text-[13px] text-muted-foreground">{label}</p>
      {values.length ? <div className="mt-1.5 flex flex-wrap gap-1.5">{values.map((v) => <span key={v} className="rounded-full border px-2.5 py-0.5 text-[13px] font-medium text-foreground">{v}</span>)}</div> : <p className="mt-1 text-[14px] text-subtle-foreground">{empty}</p>}
    </div>
  );
}

/**
 * DEMO only: fills the step with fictional sample details so a visitor without real company data can move on.
 * The values stay editable and are saved like any other input. Never shown in LIVE or on edit pages.
 */
export function DemoFill({ api, onFill }: { api: StepApi; onFill: () => void }) {
  const { config } = useSession();
  if (config.mode !== "demo" || api.edit) return null;
  const { tx } = api;
  return (
    <div className="mb-10 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[12px] border border-warning/30 bg-warning-soft px-4 py-3.5" data-testid="onboarding-demo-fill-box">
      <FlaskConical className="size-[18px] shrink-0 text-warning" aria-hidden />
      <p className="min-w-0 flex-1 text-[14px] leading-snug text-foreground">{tx({ ko: "체험 모드입니다. 입력할 정보가 없으면 가상의 예시로 채울 수 있습니다.", en: "Trial: no details at hand? Fill this step with a fictional example.", ja: "体験モードです。入力する情報がなければ、架空の例で埋められます。" })}</p>
      <Button type="button" variant="outline" size="sm" className="h-9 shrink-0 bg-card" onClick={onFill} data-testid="onboarding-demo-fill">{tx({ ko: "예시로 채우기", en: "Fill with example", ja: "例で埋める" })}</Button>
    </div>
  );
}
