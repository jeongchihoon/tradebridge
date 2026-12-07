"use client";

import * as React from "react";
import { useTx } from "@/components/providers/app-providers";
import { CheckDot, Segmented } from "@/components/ui/fields";
import { cn } from "@/lib/utils";
import type { Visibility } from "@/types/domain";

type Tx = ReturnType<typeof useTx>;

/** A titled section of a setup step. `tag` says whether it is required, optional or can be added later. */
export function Block({ title, required, later, tag, description, children, className, aside }: { title: string; required?: boolean; later?: boolean; tag?: string; description?: string; children: React.ReactNode; className?: string; aside?: React.ReactNode }) {
  const tx = useTx();
  return (
    <section className={cn("border-t border-border/80 py-10 first:border-t-0 first:pt-0", className)}>
      <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <h2 className="text-[22px] font-semibold tracking-[-0.01em] text-deep">{title}</h2>
        <span className={cn("rounded-full px-2 py-0.5 text-[12px] font-medium leading-5", required ? "bg-selected text-primary" : "bg-muted text-muted-foreground")}>
          {tag ?? (required ? tx({ ko: "필수", en: "Required", ja: "必須" }) : later ? tx({ ko: "나중에 입력 가능", en: "Can add later", ja: "あとで入力可" }) : tx({ ko: "선택", en: "Optional", ja: "任意" }))}
        </span>
        {aside && <div className="ml-auto">{aside}</div>}
        {description && <p className="w-full text-[15px] leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** Selectable cards (single = radio cards, multiple = checkbox cards). Selected: lavender surface, iris border, check. */
export function ChoiceCards<T extends string>({ options, value, onChange, multiple, columns = 3, label, testId, compact, stacked }: {
  options: { value: T; title: string; body?: string; icon?: React.ComponentType<{ className?: string }> }[];
  value: T[]; onChange: (v: T[]) => void; multiple?: boolean; columns?: 2 | 3 | 4; label: string; testId?: string; compact?: boolean;
  /** Icon on top, text below: for a few rich options side by side. */
  stacked?: boolean;
}) {
  // Columns follow the space the cards actually get (container queries), not the window width.
  const cols = stacked ? { 2: "@sm:grid-cols-2", 3: "@md:grid-cols-3", 4: "@sm:grid-cols-2 @3xl:grid-cols-4" }[columns]
    : compact ? { 2: "@xs:grid-cols-2", 3: "@md:grid-cols-2 @xl:grid-cols-3", 4: "@sm:grid-cols-2 @3xl:grid-cols-4" }[columns]
    : { 2: "@xs:grid-cols-2", 3: "@md:grid-cols-2 @3xl:grid-cols-3", 4: "@sm:grid-cols-2 @3xl:grid-cols-4" }[columns];
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (multiple) return;
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const j = (i + d + options.length) % options.length;
    onChange([options[j].value]); refs.current[j]?.focus();
  };
  return (
    <div className="@container">
    <div role={multiple ? "group" : "radiogroup"} aria-label={label} className={cn("grid gap-3", cols)} data-testid={testId}>
      {options.map((o, i) => {
        const on = value.includes(o.value);
        const toggle = () => onChange(multiple ? (on ? value.filter((v) => v !== o.value) : [...value, o.value]) : [o.value]);
        return (
          <button key={o.value} ref={(el) => { refs.current[i] = el; }} type="button" role={multiple ? "checkbox" : "radio"} aria-checked={on} onClick={toggle} onKeyDown={(e) => onKey(e, i)}
            tabIndex={multiple || on || (!value.length && i === 0) ? 0 : -1}
            className={cn("relative flex items-start gap-3.5 rounded-[12px] border bg-card text-left transition-[border-color,background-color,box-shadow,transform] duration-150 ease-[var(--ease-obsidian)] active:scale-[0.99]",
              compact ? "min-h-[56px] items-center px-4 py-3" : stacked ? "min-h-[148px] flex-col gap-3 p-5" : "min-h-[84px] p-4",
              on ? "border-primary bg-mist/45 shadow-[0_0_0_1px_var(--primary-ink)]" : "hover:border-silver hover:bg-porcelain/60")}>
            {o.icon && <span className={cn("flex shrink-0 items-center justify-center rounded-[10px] transition-colors duration-150", compact ? "size-9" : "size-11", on ? "bg-primary text-primary-foreground" : "bg-porcelain text-deep")}><o.icon className="size-5" aria-hidden /></span>}
            <span className="min-w-0 flex-1 pr-6">
              <span className="block text-[15px] font-semibold leading-snug text-foreground">{o.title}</span>
              {o.body && <span className="mt-1 block text-[14px] leading-snug text-muted-foreground">{o.body}</span>}
            </span>
            <span className={cn("absolute right-3.5", compact ? "top-1/2 -translate-y-1/2" : "top-3.5")}><CheckDot on={on} /></span>
          </button>
        );
      })}
    </div>
    </div>
  );
}

export { CountryPicker } from "@/components/shared/country-picker";

/** Who can see a sensitive field. "PRIVATE" = only our review team. */
export function VisibilityChoice({ value, onChange, tx }: { value: Visibility; onChange: (v: Visibility) => void; tx: Tx }) {
  return (
    <Segmented size="md" label={tx({ ko: "공개 범위", en: "Who can see this", ja: "公開範囲" })} value={value} onChange={onChange} options={[
      { value: "PUBLIC", label: tx({ ko: "모두 공개", en: "Everyone", ja: "全員" }) },
      { value: "MATCHED", label: tx({ ko: "미팅 상대만", en: "Meeting partners", ja: "商談相手のみ" }) },
      { value: "PRIVATE", label: tx({ ko: "비공개", en: "Private", ja: "非公開" }) },
    ]} />
  );
}

/** Preview column content (sits on the black panel). */
export function Aside({ title, children, className, action }: { title: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <aside className={className} aria-label={title}>
      <div className="mb-6 flex min-h-9 items-center gap-3">
        <p className="flex items-center gap-3 text-[12px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"><span className="h-px w-6 bg-silver/60" aria-hidden />{title}</p>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      {children}
    </aside>
  );
}

export function Initial({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- data: URLs in DEMO and storage URLs in LIVE
    return <img src={src} alt="" className={cn("rounded-xl bg-card object-cover", className)} />;
  }
  return <span className={cn("flex items-center justify-center rounded-xl bg-primary font-semibold text-primary-foreground", className)} aria-hidden>{(name.trim()[0] ?? "·").toUpperCase()}</span>;
}
