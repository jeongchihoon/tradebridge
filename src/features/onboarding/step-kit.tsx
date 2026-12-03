"use client";

import * as React from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Clock3 } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type Tx = ReturnType<typeof useTx>;

/** What a step gets to move the setup forward. */
export interface StepApi {
  next: (skipped?: boolean, to?: string) => Promise<void>;
  back: () => void;
  busy: boolean;
  tx: Tx;
  /** The same form outside the setup (a settings page): one Save button. */
  edit?: boolean;
  /** Partner chosen in the discovery step for the meeting step. */
  target?: string | null;
  setTarget?: (id: string | null) => void;
}

/** Lets the setup forms double as edit pages (match conditions, distribution, sourcing). */
export function useEditApi(): StepApi {
  const tx = useTx();
  return { tx, busy: false, edit: true, back: () => undefined, next: async () => { toast.success(tx({ ko: "저장했습니다", en: "Saved", ja: "保存しました" })); } };
}

/** Bottom action bar. Sticky in the setup so the next action is always in reach. */
export function Actions({ api, primary, onSkip, disabled, form, onPrimary, first, hint }: { api: StepApi; primary?: string; onSkip?: () => void; disabled?: boolean; form?: boolean; onPrimary?: () => Promise<void>; first?: boolean; hint?: string }) {
  if (api.edit) return (
    <div className="flex justify-end border-t pt-5">
      <Button type={form ? "submit" : "button"} size="lg" className="min-w-32" disabled={disabled} data-testid="profile-save" onClick={form ? undefined : () => void onPrimary?.()}>{api.tx({ ko: "저장", en: "Save", ja: "保存" })}</Button>
    </div>
  );
  return (
    <div className="sticky bottom-0 z-20 -mx-5 mt-10 border-t bg-card/95 px-5 py-4 backdrop-blur lg:-mx-8 lg:px-8">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-3">
        {!first && <Button type="button" variant="ghost" size="lg" onClick={api.back} disabled={api.busy} data-testid="onboarding-back"><ArrowLeft />{api.tx({ ko: "이전", en: "Back", ja: "戻る" })}</Button>}
        {hint && <p className="hidden text-[14px] text-muted-foreground md:block">{hint}</p>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {onSkip && <Button type="button" variant="outline" size="lg" onClick={onSkip} disabled={api.busy} data-testid="onboarding-skip"><Clock3 />{api.tx({ ko: "나중에 하기", en: "Skip for now", ja: "あとで" })}</Button>}
          {primary && (
            <Button type={form ? "submit" : "button"} size="lg" variant="navy" className="min-w-44" disabled={api.busy || disabled} data-testid="onboarding-next" onClick={form ? undefined : () => void (onPrimary ? onPrimary() : api.next())}>
              {api.busy ? api.tx({ ko: "저장 중…", en: "Saving…", ja: "保存中…" }) : primary}{!api.busy && <ArrowRight />}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function ErrorLine({ text }: { text: string }) { return text ? <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-4 py-3 text-[15px] text-danger">{text}</p> : null; }
export const errText = (tx: Tx, e: unknown) => {
  if (e && typeof e === "object" && "issues" in e) return tx({ ko: "필수 항목을 확인해 주세요.", en: "Please check the required fields.", ja: "必須項目を確認してください。" });
  return e && typeof e === "object" && "message" in e ? String((e as { message: string }).message) : tx({ ko: "저장하지 못했습니다. 다시 시도해 주세요.", en: "Couldn't save. Please try again.", ja: "保存できませんでした。もう一度お試しください。" });
};
export const options = <T extends string>(labels: Record<T, { ko: string; en: string }>, tx: Tx) => (Object.keys(labels) as T[]).map((value) => ({ value, label: tx(labels[value]) }));
export const num = (v: string) => (v.trim() === "" ? null : Number(v));

/** Two-column step layout: the work on the left, a live preview / summary on the right. */
export function Split({ children, aside, wideAside }: { children: React.ReactNode; aside: React.ReactNode; wideAside?: boolean }) {
  return <div className={cn("grid gap-10 lg:gap-14", wideAside ? "lg:grid-cols-[minmax(0,1fr)_460px]" : "lg:grid-cols-[minmax(0,1fr)_380px]")}><div className="min-w-0">{children}</div>{aside}</div>;
}

/** Review status shown while our team checks a new profile — browsing and saving still work. */
export function PendingNote({ tx, buyer }: { tx: Tx; buyer?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-warning/30 bg-warning-soft px-5 py-4 text-[15px] sm:flex-row sm:items-center sm:gap-4">
      <span className="inline-flex shrink-0 items-center gap-2 font-semibold text-warning"><span className="size-2 rounded-full bg-warning" aria-hidden />{tx({ ko: "운영팀 확인 중", en: "Under review", ja: "運営チーム確認中" })}</span>
      <span className="text-foreground/80">{buyer
        ? tx({ ko: "확인이 끝나면 브랜드에게 회사가 공개됩니다. 그동안에도 브랜드를 살펴보고 저장할 수 있습니다.", en: "Once approved, brands can see your company. Meanwhile you can browse and save brands.", ja: "確認後、ブランドに会社が公開されます。その間もブランドを閲覧・保存できます。" })
        : tx({ ko: "확인이 끝나면 바이어에게 브랜드가 공개됩니다. 그동안에도 바이어를 살펴보고 저장할 수 있습니다.", en: "Once approved, buyers can see your brand. Meanwhile you can browse and save buyers.", ja: "確認後、バイヤーにブランドが公開されます。その間もバイヤーを閲覧・保存できます。" })}</span>
    </div>
  );
}

/** "How this is used" list in the right column. */
export function UsageNotes({ title, items }: { title: string; items: { k: string; v: string }[] }) {
  return (
    <div className="mt-4 rounded-2xl border bg-card p-5">
      <p className="text-[14px] font-semibold">{title}</p>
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
      {values.length ? <div className="mt-1.5 flex flex-wrap gap-1.5">{values.map((v) => <span key={v} className="rounded-md bg-navy-soft px-2 py-0.5 text-[13px] font-medium text-navy">{v}</span>)}</div> : <p className="mt-1 text-[14px] text-subtle-foreground">{empty}</p>}
    </div>
  );
}
