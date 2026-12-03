"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { AlertCircle, ArrowLeft, ArrowRight, Clock3 } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type Tx = ReturnType<typeof useTx>;

/** What a step gets to move the setup forward. */
export interface StepApi {
  /** Saves progress and moves on. Resolves false (and stays on the step) if progress couldn't be saved. */
  next: (skipped?: boolean, to?: string) => Promise<boolean>;
  back: () => void;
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
}

/** Lets the setup forms double as edit pages (match conditions, distribution, sourcing). */
export function useEditApi(): StepApi {
  const tx = useTx();
  return { tx, busy: false, edit: true, formId: "edit-form", run: async (f) => { await f(); }, back: () => undefined, next: async () => { toast.success(tx({ ko: "저장했습니다", en: "Saved", ja: "保存しました" })); return true; } };
}

/** The setup's bottom bar lives outside the animated step so it never remounts; steps portal their buttons into it. */
export const ActionSlot = React.createContext<HTMLElement | null>(null);

/** Bottom action bar: back, a hint, "later", and the main action. */
export function Actions({ api, primary, onSkip, disabled, form, onPrimary, first, hint, primaryTestId = "onboarding-next" }: { api: StepApi; primary?: string; onSkip?: () => unknown; disabled?: boolean; form?: boolean; onPrimary?: () => unknown; first?: boolean; hint?: string; primaryTestId?: string }) {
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
    <div className="flex items-center gap-2 sm:gap-3">
      {!first && (
        <Button type="button" variant="ghost" size="xl" className="w-14 shrink-0 px-0 font-medium sm:w-auto sm:px-4" onClick={api.back} disabled={busy} data-testid="onboarding-back" aria-label={api.tx({ ko: "이전", en: "Back", ja: "戻る" })}>
          <ArrowLeft /><span className="hidden sm:inline">{api.tx({ ko: "이전", en: "Back", ja: "戻る" })}</span>
        </Button>
      )}
      {hint && <p className="hidden max-w-[460px] text-[14px] leading-snug text-muted-foreground md:block">{hint}</p>}
      <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-none sm:gap-2.5">
        {onSkip && <Button type="button" variant="outline" size="xl" className="shrink-0 px-4 font-medium sm:px-6" onClick={() => void run(onSkip)} disabled={busy} data-testid="onboarding-skip"><Clock3 className="max-sm:hidden" />{api.tx({ ko: "나중에 하기", en: "Skip for now", ja: "あとで" })}</Button>}
        {primary && (
          <Button type={form ? "submit" : "button"} form={form ? api.formId : undefined} size="xl" className="min-w-0 flex-1 px-4 sm:min-w-48 sm:flex-none sm:px-7" disabled={disabled} loading={busy} data-testid={primaryTestId}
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
export const submitWith = (api: StepApi, f: () => Promise<unknown>) => (e: React.FormEvent) => { e.preventDefault(); void (api.run ? api.run(f) : f()); };

export function ErrorLine({ text }: { text: string }) { return text ? <p role="alert" className="mt-6 flex items-start gap-2 rounded-[12px] border border-danger/20 bg-danger-soft px-4 py-3.5 text-[15px] text-danger"><AlertCircle className="mt-0.5 size-[18px] shrink-0" aria-hidden />{text}</p> : null; }
export const errText = (tx: Tx, e: unknown) => {
  if (e && typeof e === "object" && "issues" in e) return tx({ ko: "필수 항목을 확인해 주세요.", en: "Please check the required fields.", ja: "必須項目を確認してください。" });
  return e && typeof e === "object" && "message" in e ? String((e as { message: string }).message) : tx({ ko: "저장하지 못했습니다. 다시 시도해 주세요.", en: "Couldn't save. Please try again.", ja: "保存できませんでした。もう一度お試しください。" });
};
export const options = <T extends string>(labels: Record<T, { ko: string; en: string }>, tx: Tx) => (Object.keys(labels) as T[]).map((value) => ({ value, label: tx(labels[value]) }));
export const num = (v: string) => (v.trim() === "" ? null : Number(v));

/** Two-column step layout: the work on the left, a live preview / summary on the right. */
export function Split({ children, aside, wideAside }: { children: React.ReactNode; aside: React.ReactNode; wideAside?: boolean }) {
  return <div className={cn("grid gap-10 xl:gap-16", wideAside ? "lg:grid-cols-[minmax(0,1fr)_440px]" : "lg:grid-cols-[minmax(0,1fr)_400px]")}><div className="min-w-0">{children}</div>{aside}</div>;
}

/** Review status shown while our team checks a new profile — browsing and saving still work. */
export function PendingNote({ tx, buyer }: { tx: Tx; buyer?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-[14px] border border-lavender bg-pearl px-5 py-4 text-[15px] sm:flex-row sm:items-center sm:gap-4">
      <span className="inline-flex shrink-0 items-center gap-2 font-semibold text-deep-iris"><span className="size-2 rounded-full bg-iris-soft" aria-hidden />{tx({ ko: "운영팀 확인 중", en: "Under review", ja: "運営チーム確認中" })}</span>
      <span className="text-muted-foreground">{buyer
        ? tx({ ko: "확인이 끝나면 브랜드에게 회사가 공개됩니다. 그동안에도 브랜드를 살펴보고 저장할 수 있습니다.", en: "Once approved, brands can see your company. Meanwhile you can browse and save brands.", ja: "確認後、ブランドに会社が公開されます。その間もブランドを閲覧・保存できます。" })
        : tx({ ko: "확인이 끝나면 바이어에게 브랜드가 공개됩니다. 그동안에도 바이어를 살펴보고 저장할 수 있습니다.", en: "Once approved, buyers can see your brand. Meanwhile you can browse and save buyers.", ja: "確認後、バイヤーにブランドが公開されます。その間もバイヤーを閲覧・保存できます。" })}</span>
    </div>
  );
}

/** "How this is used" list in the right column. */
export function UsageNotes({ title, items }: { title: string; items: { k: string; v: string }[] }) {
  return (
    <div className="mt-4 rounded-[14px] border bg-card p-5">
      <p className="text-[14px] font-semibold text-deep-iris">{title}</p>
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
      {values.length ? <div className="mt-1.5 flex flex-wrap gap-1.5">{values.map((v) => <span key={v} className="rounded-full bg-selected px-2.5 py-0.5 text-[13px] font-medium text-deep-iris">{v}</span>)}</div> : <p className="mt-1 text-[14px] text-subtle-foreground">{empty}</p>}
    </div>
  );
}
