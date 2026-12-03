"use client";

import * as React from "react";
import { Check, Search, X } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { Input } from "@/components/ui/primitives";
import { COUNTRIES } from "@/config/catalog";
import { cn } from "@/lib/utils";
import type { Visibility } from "@/types/domain";

type Tx = ReturnType<typeof useTx>;

/** A titled block of a setup step. `aside` shows a short note on the right of the title on wide screens. */
export function Block({ title, required, description, children, className }: { title: string; required?: boolean; description?: string; children: React.ReactNode; className?: string }) {
  const tx = useTx();
  return (
    <section className={cn("border-t py-7 first:border-t-0 first:pt-0", className)}>
      <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-[17px] font-semibold">{title}</h2>
        <span className={cn("text-[13px]", required ? "text-primary" : "text-subtle-foreground")}>{required ? tx({ ko: "필수", en: "Required", ja: "必須" }) : tx({ ko: "선택", en: "Optional", ja: "任意" })}</span>
        {description && <p className="w-full text-[14px] text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** Large selectable cards (single or multiple choice) for a small set of options. */
export function ChoiceCards<T extends string>({ options, value, onChange, multiple, columns = 3, label, testId }: {
  options: { value: T; title: string; body?: string; icon?: React.ComponentType<{ className?: string }> }[];
  value: T[]; onChange: (v: T[]) => void; multiple?: boolean; columns?: 2 | 3 | 4; label: string; testId?: string;
}) {
  const cols = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[columns];
  return (
    <div role={multiple ? "group" : "radiogroup"} aria-label={label} className={cn("grid gap-3", cols)} data-testid={testId}>
      {options.map((o) => {
        const on = value.includes(o.value);
        const toggle = () => onChange(multiple ? (on ? value.filter((v) => v !== o.value) : [...value, o.value]) : [o.value]);
        return (
          <button key={o.value} type="button" role={multiple ? "checkbox" : "radio"} aria-checked={on} onClick={toggle}
            className={cn("relative flex items-start gap-3 rounded-xl border bg-card p-4 text-left transition-[border-color,background-color]", on ? "border-primary bg-primary-soft/60 ring-1 ring-primary" : "hover:border-navy/30")}>
            {o.icon && <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", on ? "bg-primary text-white" : "bg-navy-soft text-navy")}><o.icon className="size-5" aria-hidden /></span>}
            <span className="min-w-0 flex-1 pr-5">
              <span className="block text-[15px] font-semibold leading-snug">{o.title}</span>
              {o.body && <span className="mt-1 block text-[13px] leading-snug text-muted-foreground">{o.body}</span>}
            </span>
            <span className={cn("absolute right-3 top-3 flex size-5 items-center justify-center rounded-full border", on ? "border-primary bg-primary text-white" : "bg-card")} aria-hidden>{on && <Check className="size-3.5" />}</span>
          </button>
        );
      })}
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

/** Searchable multi-select of countries grouped by region, with the picked ones shown as removable chips. */
export function CountryPicker({ value, onChange, label, exclude = ["KR"], single, testId }: { value: string[]; onChange: (v: string[]) => void; label: string; exclude?: string[]; single?: boolean; testId?: string }) {
  const tx = useTx();
  const [q, setQ] = React.useState("");
  const name = (c: string) => tx(COUNTRIES[c] ?? { ko: c, en: c });
  const known = new Set(REGIONS.flatMap((r) => r.codes));
  const others = Object.keys(COUNTRIES).filter((c) => !known.has(c) && !exclude.includes(c));
  const groups = [...REGIONS.map((r) => ({ ...r, codes: r.codes.filter((c) => COUNTRIES[c] && !exclude.includes(c)) })), ...(others.length ? [{ key: "other", label: { ko: "기타", en: "Other", ja: "その他" }, codes: others }] : [])];
  const match = (c: string) => !q.trim() || name(c).toLowerCase().includes(q.trim().toLowerCase()) || c.toLowerCase() === q.trim().toLowerCase();
  const toggle = (c: string) => onChange(single ? [c] : value.includes(c) ? value.filter((x) => x !== c) : [...value, c]);
  return (
    <div className="rounded-xl border bg-card" data-testid={testId}>
      <div className="flex items-center gap-2 border-b px-3">
        <Search className="size-4 text-muted-foreground" aria-hidden />
        <Input aria-label={label} placeholder={tx({ ko: "국가 검색", en: "Search countries", ja: "国を検索" })} value={q} onChange={(e) => setQ(e.target.value)} className="h-11 border-0 px-0 shadow-none focus-visible:ring-0" />
      </div>
      {!single && value.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-b px-3 py-2.5">
          {value.map((c) => (
            <span key={c} className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-1 text-[13px] font-medium text-white">
              {name(c)}<button type="button" onClick={() => toggle(c)} aria-label={tx({ ko: `${name(c)} 빼기`, en: `Remove ${name(c)}`, ja: `${name(c)}を外す` })} className="rounded-full p-0.5 hover:bg-white/20"><X className="size-3" aria-hidden /></button>
            </span>
          ))}
        </div>
      )}
      <div className="max-h-72 space-y-4 overflow-y-auto p-3">
        {groups.map((g) => {
          const codes = g.codes.filter(match);
          if (!codes.length) return null;
          return (
            <div key={g.key}>
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-subtle-foreground">{tx(g.label)}</p>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={tx(g.label)}>
                {codes.map((c) => {
                  const on = value.includes(c);
                  return <button key={c} type="button" aria-pressed={on} onClick={() => toggle(c)} className={cn("rounded-full border px-3 py-1.5 text-[14px]", on ? "border-primary bg-primary-soft font-medium text-primary" : "hover:bg-muted")}>{name(c)}</button>;
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Who can see a sensitive field. "PRIVATE" = only our review team. */
export function VisibilityChoice({ value, onChange, tx }: { value: Visibility; onChange: (v: Visibility) => void; tx: Tx }) {
  const opts: { v: Visibility; t: string }[] = [
    { v: "PUBLIC", t: tx({ ko: "모두에게 공개", en: "Everyone", ja: "全員に公開" }) },
    { v: "MATCHED", t: tx({ ko: "미팅 상대에게만", en: "Meeting partners only", ja: "商談相手のみ" }) },
    { v: "PRIVATE", t: tx({ ko: "운영팀 확인용 (비공개)", en: "Review team only", ja: "運営確認用（非公開）" }) },
  ];
  return (
    <div role="radiogroup" aria-label={tx({ ko: "공개 범위", en: "Who can see this", ja: "公開範囲" })} className="inline-flex flex-wrap rounded-lg border bg-background p-1">
      {opts.map((o) => <button key={o.v} type="button" role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)} className={cn("rounded-md px-3 py-1.5 text-[13px]", value === o.v ? "bg-card font-semibold text-navy shadow-xs" : "text-muted-foreground hover:text-foreground")}>{o.t}</button>)}
    </div>
  );
}

/** Sticky right column on wide screens. */
export function Aside({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <aside className={cn("lg:sticky lg:top-[136px] lg:self-start", className)} aria-label={title}>
      <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-subtle-foreground">{title}</p>
      {children}
    </aside>
  );
}

export function Initial({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- data: URLs in DEMO and storage URLs in LIVE
    return <img src={src} alt="" className={cn("rounded-xl bg-card object-cover", className)} />;
  }
  return <span className={cn("flex items-center justify-center rounded-xl bg-navy font-semibold text-white", className)} aria-hidden>{(name.trim()[0] ?? "·").toUpperCase()}</span>;
}
