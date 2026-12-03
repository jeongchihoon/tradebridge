"use client";

import * as React from "react";
import { AnimatePresence } from "motion/react";
import { Search } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { CheckDot, Chip, Segmented } from "@/components/ui/fields";
import { COUNTRIES } from "@/config/catalog";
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
    : compact ? { 2: "@xs:grid-cols-2", 3: "@sm:grid-cols-2 @xl:grid-cols-3", 4: "@sm:grid-cols-2 @3xl:grid-cols-4" }[columns]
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

export const REGIONS: { key: string; label: { ko: string; en: string; ja: string }; codes: string[] }[] = [
  { key: "asia", label: { ko: "아시아", en: "Asia", ja: "アジア" }, codes: ["JP", "TW", "SG", "VN", "TH", "MY", "ID", "PH"] },
  { key: "na", label: { ko: "북미", en: "North America", ja: "北米" }, codes: ["US", "CA", "MX"] },
  { key: "eu", label: { ko: "유럽", en: "Europe", ja: "ヨーロッパ" }, codes: ["GB", "DE", "FR"] },
  { key: "me", label: { ko: "중동", en: "Middle East", ja: "中東" }, codes: ["AE", "SA"] },
  { key: "oc", label: { ko: "오세아니아", en: "Oceania", ja: "オセアニア" }, codes: ["AU"] },
];

/** Searchable country multi-select: picked countries as animated chips on top, regions below, whole-region toggle. */
export function CountryPicker({ value, onChange, label, exclude = ["KR"], single, testId, toolbar }: { value: string[]; onChange: (v: string[]) => void; label: string; exclude?: string[]; single?: boolean; testId?: string; toolbar?: React.ReactNode }) {
  const tx = useTx();
  const [q, setQ] = React.useState("");
  const name = (c: string) => tx(COUNTRIES[c] ?? { ko: c, en: c });
  const known = new Set(REGIONS.flatMap((r) => r.codes));
  const others = Object.keys(COUNTRIES).filter((c) => !known.has(c) && !exclude.includes(c));
  const groups = [...REGIONS.map((r) => ({ ...r, codes: r.codes.filter((c) => COUNTRIES[c] && !exclude.includes(c)) })), ...(others.length ? [{ key: "other", label: { ko: "기타", en: "Other", ja: "その他" }, codes: others }] : [])];
  const term = q.trim().toLowerCase();
  const match = (c: string) => !term || name(c).toLowerCase().includes(term) || c.toLowerCase() === term;
  const toggle = (c: string) => onChange(single ? [c] : value.includes(c) ? value.filter((x) => x !== c) : [...value, c]);
  const firstMatch = groups.flatMap((g) => g.codes).find(match);
  return (
    <div className="overflow-hidden rounded-[14px] border bg-card" data-testid={testId}>
      <div className="flex items-center gap-2.5 border-b px-4 focus-within:bg-porcelain/40">
        <Search className="size-[18px] shrink-0 text-muted-foreground" aria-hidden />
        <input aria-label={label} placeholder={tx({ ko: "국가 이름으로 검색 (예: 일본, Vietnam)", en: "Search by country name", ja: "国名で検索" })} value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (firstMatch) { toggle(firstMatch); setQ(""); } } if (e.key === "Escape") setQ(""); }}
          className="h-[52px] min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-subtle-foreground" />
        {!single && <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[13px] font-medium tabular-nums text-muted-foreground" aria-live="polite">{tx({ ko: `${value.length}개국 선택`, en: `${value.length} selected`, ja: `${value.length}か国選択` })}</span>}
      </div>
      {(toolbar || (!single && value.length > 0)) && (
        <div className="flex min-h-[52px] flex-wrap items-center gap-1.5 border-b bg-porcelain/40 px-3 py-2.5">
          <AnimatePresence initial={false}>
            {!single && value.map((c) => <Chip key={c} onRemove={() => toggle(c)} removeLabel={tx({ ko: `${name(c)} 빼기`, en: `Remove ${name(c)}`, ja: `${name(c)}を外す` })}>{name(c)}</Chip>)}
          </AnimatePresence>
          {toolbar && <div className="ml-auto flex items-center gap-1.5">{toolbar}</div>}
        </div>
      )}
      <div className="grid max-h-[320px] gap-x-6 gap-y-5 overflow-y-auto p-4 sm:grid-cols-2">
        {groups.map((g) => {
          const codes = g.codes.filter(match);
          if (!codes.length) return null;
          const all = codes.every((c) => value.includes(c));
          return (
            <div key={g.key}>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-subtle-foreground">{tx(g.label)}</p>
                {!single && !term && codes.length > 1 && (
                  <button type="button" onClick={() => onChange(all ? value.filter((c) => !codes.includes(c)) : [...new Set([...value, ...codes])])} className="rounded-md px-1.5 py-0.5 text-[13px] font-medium text-primary hover:bg-porcelain">
                    {all ? tx({ ko: "모두 해제", en: "Clear", ja: "すべて解除" }) : tx({ ko: "모두 선택", en: "Select all", ja: "すべて選択" })}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={tx(g.label)}>
                {codes.map((c) => {
                  const on = value.includes(c);
                  return (
                    <button key={c} type="button" aria-pressed={on} onClick={() => toggle(c)}
                      className={cn("h-9 rounded-full border px-3.5 text-[14px] transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97]",
                        on ? "border-primary bg-selected font-medium text-primary" : "bg-card hover:border-silver hover:bg-porcelain")}>{name(c)}</button>
                  );
                })}
              </div>
            </div>
          );
        })}
        {!firstMatch && <p className="col-span-full py-4 text-center text-[14px] text-muted-foreground">{tx({ ko: "검색 결과가 없습니다", en: "No matches", ja: "該当なし" })}</p>}
      </div>
    </div>
  );
}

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
