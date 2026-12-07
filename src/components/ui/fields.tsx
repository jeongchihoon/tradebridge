"use client";

/**
 * Input set (IRIS & PEARL 2026-12-03, kept through OBSIDIAN / Semi-gloss Graphite).
 * Every field: 52px controls, 16px input text, a real label above (never the placeholder),
 * a Required / Optional / Add later tag, and the states default · hover · focus · filled · error · disabled.
 * Motion is limited to opacity/transform and follows prefers-reduced-motion.
 */
import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Popover as P } from "radix-ui";
import { AlertCircle, Check, ChevronDown, Eye, EyeOff, Globe, Minus, Plus, Search, X } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";

export { EASE_OBSIDIAN } from "@/components/motion/tokens";
import { EASE_OBSIDIAN } from "@/components/motion/tokens";
type Tag = "required" | "optional" | "later";

/** Shared look of every boxed control. `filled` slightly firms the border so a completed field reads as done. */
export const controlClass = (o: { filled?: boolean; invalid?: boolean; focusWithin?: boolean } = {}) => cn(
  "w-full rounded-[11px] border bg-card text-[16px] text-foreground outline-none transition-[border-color,box-shadow,background-color] duration-150",
  "placeholder:text-subtle-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-subtle-foreground",
  o.invalid ? "border-danger shadow-[0_0_0_4px_rgba(185,64,64,0.10)] focus-visible:shadow-[0_0_0_4px_rgba(185,64,64,0.18)]" : o.filled ? "border-filled-border" : "border-input",
  !o.invalid && "hover:border-silver",
  o.focusWithin
    ? !o.invalid && "focus-within:border-primary focus-within:shadow-[var(--focus-ring)]"
    : !o.invalid && "focus-visible:border-primary focus-visible:shadow-[var(--focus-ring)] focus-visible:outline-none",
);

function TagLabel({ tag }: { tag?: Tag }) {
  const tx = useTx();
  if (!tag) return null;
  const t = { required: tx({ ko: "필수", en: "Required", ja: "必須" }), optional: tx({ ko: "선택", en: "Optional", ja: "任意" }), later: tx({ ko: "나중에 입력 가능", en: "Can add later", ja: "あとで入力可" }) }[tag];
  return <span className={cn("rounded-full px-2 py-0.5 text-[12px] font-medium leading-5", tag === "required" ? "bg-selected text-primary" : "bg-muted text-muted-foreground")}>{t}</span>;
}

/** Label row + control + hint / animated error. */
export function FieldShell({ label, htmlFor, tag, hint, error, counter, aside, children, className }: {
  label: string; htmlFor?: string; tag?: Tag; hint?: React.ReactNode; error?: string; counter?: { n: number; max: number }; aside?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  const reduce = useReducedMotion();
  const errId = htmlFor ? `${htmlFor}-error` : undefined;
  return (
    <div className={cn("min-w-0", className)}>
      <div className="mb-2 flex min-h-6 flex-wrap items-center gap-2">
        <label htmlFor={htmlFor} className="text-[15px] font-medium text-foreground">{label}</label>
        <TagLabel tag={tag} />
        {aside && <div className="ml-auto">{aside}</div>}
      </div>
      {children}
      <div className="flex items-start gap-3">
        <AnimatePresence initial={false} mode="popLayout">
          {error ? (
            <motion.p key="e" id={errId} role="alert" className="mt-2 flex items-start gap-1.5 text-[14px] text-danger"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: EASE_OBSIDIAN }}>
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{error}
            </motion.p>
          ) : hint ? <motion.p key="h" className="mt-2 text-[14px] leading-snug text-muted-foreground" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>{hint}</motion.p> : null}
        </AnimatePresence>
        {counter && <span className={cn("ml-auto mt-2 shrink-0 text-[13px] tabular-nums", counter.n > counter.max * 0.9 ? "text-warning" : "text-subtle-foreground")} aria-hidden>{counter.n}/{counter.max}</span>}
      </div>
    </div>
  );
}

type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> & { invalid?: boolean };

/** 52px text input. Shows a quiet check once filled and valid. */
export function TextField({ className, invalid, value, ...props }: InputProps) {
  const filled = value != null && String(value).trim() !== "";
  return (
    <div className="relative">
      <input value={value} aria-invalid={invalid || undefined} className={cn(controlClass({ filled, invalid }), "h-[52px] px-4", filled && !invalid && "pr-10", className)} {...props} />
      {filled && !invalid && <Check className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-silver" aria-hidden />}
    </div>
  );
}

/**
 * Password with a show/hide button. Works with password managers (pass autoComplete), paste is never blocked,
 * and the toggle is a real button with a state the screen reader announces.
 */
export function PasswordField({ className, invalid, ...props }: Omit<InputProps, "type">) {
  const tx = useTx();
  const [shown, setShown] = React.useState(false);
  return (
    <div className="relative">
      <input type={shown ? "text" : "password"} aria-invalid={invalid || undefined} spellCheck={false} autoCapitalize="none" className={cn(controlClass({ invalid }), "h-[52px] pl-4 pr-14", className)} {...props} />
      <button type="button" onClick={() => setShown((v) => !v)} aria-pressed={shown} aria-controls={props.id}
        aria-label={shown ? tx({ ko: "비밀번호 숨기기", en: "Hide password", ja: "パスワードを隠す" }) : tx({ ko: "비밀번호 표시", en: "Show password", ja: "パスワードを表示" })}
        className="absolute right-1.5 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-[8px] text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {shown ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
      </button>
    </div>
  );
}

/** Website: fixed https:// prefix; strips a pasted scheme. */
export function UrlField({ value, onChange, invalid, ...props }: Omit<InputProps, "onChange" | "value"> & { value: string; onChange: (v: string) => void }) {
  const shown = value.replace(/^https?:\/\//i, "");
  return (
    <div className={cn(controlClass({ filled: !!shown, invalid, focusWithin: true }), "flex h-[52px] items-center overflow-hidden")}>
      <span className="flex h-full items-center gap-1.5 border-r bg-muted/60 px-3.5 text-[15px] text-muted-foreground" aria-hidden><Globe className="size-4" />https://</span>
      <input inputMode="url" autoCapitalize="none" spellCheck={false} value={shown} onChange={(e) => onChange(e.target.value.replace(/^https?:\/\//i, "").trim())} aria-invalid={invalid || undefined}
        className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-[16px] outline-none placeholder:text-subtle-foreground" {...props} />
    </div>
  );
}

/** Long text with writing prompts the user can tap to start a sentence, and a live counter. */
export function GuidedTextarea({ value, onChange, prompts, max = 1000, rows = 5, invalid, className, ...props }: Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange" | "value"> & {
  value: string; onChange: (v: string) => void; prompts?: { label: string; start: string }[]; max?: number; invalid?: boolean;
}) {
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const insert = (start: string) => {
    const sep = value && !/\s$/.test(value) ? (value.endsWith(".") ? " " : ". ") : "";
    onChange((value + sep + start).slice(0, max));
    requestAnimationFrame(() => { const el = ref.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } });
  };
  return (
    <div className={cn(controlClass({ filled: !!value.trim(), invalid, focusWithin: true }), "overflow-hidden", className)}>
      <textarea ref={ref} rows={rows} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid || undefined}
        className="block w-full resize-y bg-transparent px-4 py-3.5 text-[16px] leading-relaxed outline-none placeholder:text-subtle-foreground" {...props} />
      {prompts && prompts.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t bg-porcelain/50 px-3 py-2.5">
          {prompts.map((p) => (
            <button key={p.label} type="button" onClick={() => insert(p.start)} className="inline-flex h-8 items-center gap-1 rounded-full border bg-card px-3 text-[13px] font-medium text-deep transition-[border-color,background-color] hover:border-silver hover:bg-selected active:scale-[0.98]">
              <Plus className="size-3.5" aria-hidden />{p.label}
            </button>
          ))}
          <span className={cn("ml-auto text-[13px] tabular-nums", value.length > max * 0.9 ? "text-warning" : "text-subtle-foreground")}>{value.length}/{max}</span>
        </div>
      )}
    </div>
  );
}

const CURRENCIES = ["USD", "EUR", "JPY", "KRW", "AED", "CAD", "VND"] as const;
type Currency = (typeof CURRENCIES)[number];
const SYMBOL: Record<Currency, string> = { USD: "$", EUR: "€", JPY: "¥", KRW: "₩", AED: "AED", CAD: "C$", VND: "₫" };

/** Amount + currency in one control. Empty amount = not given. */
export function MoneyInput({ id, amount, onAmount, currency, onCurrency, invalid, placeholder, currencies = CURRENCIES as unknown as Currency[] }: {
  id?: string; amount: string; onAmount: (v: string) => void; currency: string; /** Omit to show the currency as fixed text (e.g. the second field of a range). */ onCurrency?: (c: Currency) => void; invalid?: boolean; placeholder?: string; currencies?: Currency[];
}) {
  const tx = useTx();
  const cur = (CURRENCIES as readonly string[]).includes(currency) ? (currency as Currency) : "USD";
  return (
    <div className={cn(controlClass({ filled: !!amount, invalid, focusWithin: true }), "flex h-[52px] items-center overflow-hidden")}>
      <span className="pl-4 text-[16px] text-muted-foreground" aria-hidden>{SYMBOL[cur]}</span>
      <input id={id} inputMode="decimal" value={amount} placeholder={placeholder} aria-invalid={invalid || undefined}
        onChange={(e) => onAmount(e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").replace(/^(\d+\.\d{0,2}).*$/, "$1"))}
        className="h-full min-w-0 flex-1 bg-transparent px-2 text-[16px] tabular-nums outline-none placeholder:text-subtle-foreground" />
      {onCurrency ? <label className="relative flex h-full items-center border-l bg-muted/50 hover:bg-muted">
        <span className="sr-only">{tx({ ko: "통화", en: "Currency", ja: "通貨" })}</span>
        <select value={cur} onChange={(e) => onCurrency(e.target.value as Currency)} className="h-full cursor-pointer appearance-none bg-transparent pl-3.5 pr-8 text-[15px] font-medium outline-none focus-visible:bg-selected">
          {currencies.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 size-4 text-muted-foreground" aria-hidden />
      </label> : <span className="pr-4 text-[15px] font-medium text-muted-foreground">{cur}</span>}
    </div>
  );
}

/** Whole-number quantity with − / + steppers and a unit. Arrow keys step too. */
export function QuantityInput({ id, value, onChange, unit, min = 0, max = 10_000_000, step = 1, invalid, placeholder }: {
  id?: string; value: string; onChange: (v: string) => void; unit?: string; min?: number; max?: number; step?: number; invalid?: boolean; placeholder?: string;
}) {
  const tx = useTx();
  const n = value === "" ? null : Number(value);
  const set = (v: number) => onChange(String(Math.min(max, Math.max(min, v))));
  const btn = "flex size-11 shrink-0 items-center justify-center rounded-[9px] text-muted-foreground transition-[background-color,color,transform] hover:bg-selected hover:text-primary active:scale-95 disabled:opacity-40";
  return (
    <div className={cn(controlClass({ filled: n != null, invalid, focusWithin: true }), "flex h-[52px] items-center gap-1 px-1")}>
      <button type="button" className={btn} onClick={() => set((n ?? min) - step)} disabled={n == null || n <= min} aria-label={tx({ ko: "줄이기", en: "Decrease", ja: "減らす" })}><Minus className="size-4" /></button>
      <input id={id} inputMode="numeric" value={value} placeholder={placeholder} aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 9))}
        onKeyDown={(e) => { if (e.key === "ArrowUp") { e.preventDefault(); set((n ?? min) + step); } if (e.key === "ArrowDown") { e.preventDefault(); set((n ?? min) - step); } }}
        className="h-full min-w-0 flex-1 bg-transparent text-center text-[16px] font-medium tabular-nums outline-none placeholder:font-normal placeholder:text-subtle-foreground" />
      {unit && <span className="shrink-0 text-[15px] text-muted-foreground">{unit}</span>}
      <button type="button" className={btn} onClick={() => set((n ?? min - step) + step)} disabled={n != null && n >= max} aria-label={tx({ ko: "늘리기", en: "Increase", ja: "増やす" })}><Plus className="size-4" /></button>
    </div>
  );
}

const UNITS = ["ml", "g", "oz", "fl oz", "ea"] as const;
/** "50ml" ⇄ number + unit. Unknown stored text is kept as the number part so nothing is lost. */
export function parseAmountUnit(v: string): { n: string; unit: string } {
  const m = v.trim().match(/^([\d.,]+)\s*(ml|g|oz|fl oz|ea)?$/i);
  return m ? { n: m[1], unit: (m[2] ?? "ml").toLowerCase() } : { n: v, unit: "ml" };
}
export function NumberUnitInput({ id, value, onChange, invalid, placeholder }: { id?: string; value: string; onChange: (v: string) => void; invalid?: boolean; placeholder?: string }) {
  const tx = useTx();
  const { n, unit } = parseAmountUnit(value);
  const emit = (nn: string, u: string) => onChange(nn ? `${nn}${u}` : "");
  return (
    <div className={cn(controlClass({ filled: !!n, invalid, focusWithin: true }), "flex h-[52px] items-center overflow-hidden")}>
      <input id={id} inputMode="decimal" value={n} placeholder={placeholder} aria-invalid={invalid || undefined} onChange={(e) => emit(e.target.value.replace(/[^\d.,]/g, ""), unit)}
        className="h-full min-w-0 flex-1 bg-transparent px-4 text-[16px] tabular-nums outline-none placeholder:text-subtle-foreground" />
      <div role="radiogroup" aria-label={tx({ ko: "단위", en: "Unit", ja: "単位" })} className="mr-1.5 flex rounded-[9px] bg-muted p-1">
        {UNITS.slice(0, 4).map((u) => (
          <button key={u} type="button" role="radio" aria-checked={unit === u} onClick={() => emit(n, u)}
            className={cn("h-9 rounded-[7px] px-2.5 text-[14px] transition-[background-color,color]", unit === u ? "bg-card font-semibold text-primary shadow-[0_1px_2px_rgba(24,24,24,0.12)]" : "text-muted-foreground hover:text-foreground")}>{u}</button>
        ))}
      </div>
    </div>
  );
}

/** Segmented control with a sliding indicator. Arrow keys move the choice. */
export function Segmented<T extends string>({ value, onChange, options, label, size = "lg", testId }: {
  value: T | null; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string; size?: "sm" | "md" | "lg"; testId?: string;
}) {
  const id = React.useId();
  const reduce = useReducedMotion();
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const j = (i + d + options.length) % options.length;
    onChange(options[j].value); refs.current[j]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} data-testid={testId} className={cn("inline-flex w-full max-w-full rounded-[12px] border bg-muted p-1 sm:w-auto", size === "lg" ? "min-h-[52px]" : size === "md" ? "min-h-11" : "min-h-9 rounded-[10px] p-0.5")}>
      {options.map((o, i) => {
        const on = value === o.value;
        return (
          <button key={o.value} ref={(el) => { refs.current[i] = el; }} type="button" role="radio" aria-checked={on} tabIndex={on || (value == null && i === 0) ? 0 : -1}
            onClick={() => onChange(o.value)} onKeyDown={(e) => onKey(e, i)}
            className={cn("relative min-w-min flex-1 rounded-[9px] px-4 text-[15px] leading-snug transition-colors duration-150 sm:flex-initial sm:px-5", size === "sm" && "rounded-[8px] px-3 text-[13px] sm:px-3.5", on ? "font-semibold text-primary" : "text-muted-foreground hover:text-foreground")}>
            {on && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-[9px] bg-card shadow-[0_1px_3px_rgba(24,24,24,0.14)]" transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 40 }} aria-hidden />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Small round check used by selection cards. */
export function CheckDot({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  return (
    <span className={cn("flex size-[22px] shrink-0 items-center justify-center rounded-full border transition-[background-color,border-color] duration-150", on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card")} aria-hidden>
      <AnimatePresence initial={false}>
        {on && <motion.span initial={reduce ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ duration: 0.16, ease: EASE_OBSIDIAN }}><Check className="size-3.5" strokeWidth={3} /></motion.span>}
      </AnimatePresence>
    </span>
  );
}

/** Removable chip that animates in and out. */
export function Chip({ children, onRemove, removeLabel }: { children: React.ReactNode; onRemove?: () => void; removeLabel?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.span layout={!reduce} initial={reduce ? false : { opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.16, ease: EASE_OBSIDIAN }}
      className="inline-flex h-8 items-center gap-1 rounded-full border border-mist bg-selected pl-3 pr-1 text-[14px] font-medium text-deep">
      {children}
      {onRemove && <button type="button" onClick={onRemove} aria-label={removeLabel} className="flex size-6 items-center justify-center rounded-full text-primary transition-colors hover:bg-mist"><X className="size-3.5" aria-hidden /></button>}
    </motion.span>
  );
}

/** Popover surface that grows from the field (transform-origin follows Radix's side). */
function PopSurface({ children, className, ...props }: React.ComponentProps<typeof P.Content>) {
  return (
    <P.Portal>
      <P.Content sideOffset={6} align="start" collisionPadding={16} {...props}
        className={cn("z-50 w-[var(--radix-popover-trigger-width)] min-w-[260px] origin-[var(--radix-popover-content-transform-origin)] overflow-hidden rounded-[12px] border bg-card shadow-[var(--shadow-lift)] outline-none",
          "data-[state=open]:animate-[pop-in_160ms_var(--ease-obsidian)] data-[state=closed]:animate-[pop-out_100ms_ease-in]", className)}>
        {children}
      </P.Content>
    </P.Portal>
  );
}

export type ComboGroup<T extends string> = { label: string; items: { value: T; label: string; hint?: string }[] };

/** Searchable, grouped single or multiple choice list in a popover. Keyboard: ↑ ↓ Enter, Escape closes. */
export function Combobox<T extends string>({ id, groups, value, onChange, multiple, placeholder, searchPlaceholder, invalid, allowCustom, label, testId }: {
  id?: string; groups: ComboGroup<T>[]; value: T[]; onChange: (v: T[]) => void; multiple?: boolean; placeholder: string; searchPlaceholder?: string; invalid?: boolean; allowCustom?: boolean; label: string; testId?: string;
}) {
  const tx = useTx();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [active, setActive] = React.useState(0);
  const listId = React.useId();
  const all = groups.flatMap((g) => g.items.map((it) => ({ ...it, group: g.label })));
  const nameOf = (v: string) => all.find((x) => x.value === v)?.label ?? v;
  const term = q.trim().toLowerCase();
  const shown = groups.map((g) => ({ ...g, items: g.items.filter((it) => !term || it.label.toLowerCase().includes(term) || it.value.toLowerCase().includes(term) || g.label.toLowerCase().includes(term)) })).filter((g) => g.items.length);
  const flat = shown.flatMap((g) => g.items);
  const custom = allowCustom && term && !all.some((x) => x.label.toLowerCase() === term) ? q.trim() : null;
  const options = [...flat.map((x) => x.value as string), ...(custom ? [custom] : [])];
  const pick = (v: string) => {
    if (multiple) onChange((value.includes(v as T) ? value.filter((x) => x !== v) : [...value, v as T]));
    else { onChange([v as T]); setOpen(false); }
    if (custom && v === custom) setQ("");
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); if (options[active]) pick(options[active]); }
  };
  React.useEffect(() => { document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" }); }, [active, listId]);
  const filled = value.length > 0;
  const triggerText = filled ? (multiple ? tx({ ko: `${value.length}개 선택됨`, en: `${value.length} selected`, ja: `${value.length}件選択` }) : (() => { const it = all.find((x) => x.value === value[0]); return it ? `${it.group} › ${it.label}` : value[0]; })()) : placeholder;
  return (
    <div data-testid={testId}>
      <P.Root open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setQ(""); setActive(0); } }}>
        <P.Trigger asChild>
          <button id={id} type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${triggerText}`} aria-describedby={invalid && id ? `${id}-error` : undefined}
            className={cn(controlClass({ filled, invalid }), "flex min-h-[52px] items-center gap-2 px-4 py-2 text-left", open && "border-primary shadow-[var(--focus-ring)]")}>
            <span className={cn("min-w-0 flex-1 truncate", !filled && "text-subtle-foreground")}>
              {filled ? (multiple ? tx({ ko: `${value.length}개 선택됨`, en: `${value.length} selected`, ja: `${value.length}件選択` }) : (() => { const it = all.find((x) => x.value === value[0]); return it ? <><span className="text-muted-foreground">{it.group} › </span>{it.label}</> : value[0]; })()) : placeholder}
            </span>
            <ChevronDown className={cn("size-[18px] shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-180")} aria-hidden />
          </button>
        </P.Trigger>
        <PopSurface onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement | null)?.querySelector("input")?.focus(); }}>
          <div className="flex items-center gap-2 border-b px-3.5">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={onKey} placeholder={searchPlaceholder ?? tx({ ko: "검색", en: "Search", ja: "検索" })}
              role="combobox" aria-controls={listId} aria-expanded aria-activedescendant={options[active] ? `${listId}-${active}` : undefined} aria-label={label}
              className="h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-subtle-foreground" />
          </div>
          <div id={listId} role="listbox" aria-multiselectable={multiple || undefined} className="max-h-[320px] overflow-y-auto p-1.5">
            {shown.map((g) => (
              <div key={g.label} role="group" aria-label={g.label} className="pb-1">
                <p className="px-2.5 pb-1 pt-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-subtle-foreground">{g.label}</p>
                {g.items.map((it) => {
                  const i = options.indexOf(it.value);
                  const on = value.includes(it.value);
                  return (
                    <div key={it.value} id={`${listId}-${i}`} role="option" aria-selected={on} onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(it.value)}
                      className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-[9px] px-2.5 text-[15px]", i === active && "bg-porcelain", on && "font-semibold text-primary")}>
                      <span className="min-w-0 flex-1">{it.label}{it.hint && <span className="ml-2 text-[13px] font-normal text-muted-foreground">{it.hint}</span>}</span>
                      {on && <Check className="size-4 text-primary" aria-hidden />}
                    </div>
                  );
                })}
              </div>
            ))}
            {custom && (
              <div id={`${listId}-${options.length - 1}`} role="option" aria-selected={false} onMouseEnter={() => setActive(options.length - 1)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(custom)}
                className={cn("flex min-h-11 cursor-pointer items-center gap-2 rounded-[9px] px-2.5 text-[15px] text-primary", active === options.length - 1 && "bg-porcelain")}>
                <Plus className="size-4" aria-hidden />{tx({ ko: `"${custom}" 추가`, en: `Add "${custom}"`, ja: `「${custom}」を追加` })}
              </div>
            )}
            {!options.length && <p className="px-3 py-6 text-center text-[14px] text-muted-foreground">{tx({ ko: "검색 결과가 없습니다", en: "No matches", ja: "該当なし" })}</p>}
          </div>
          {multiple && (
            <div className="flex items-center justify-between border-t bg-porcelain/40 px-3.5 py-2.5">
              <span className="text-[13px] text-muted-foreground">{tx({ ko: `${value.length}개 선택`, en: `${value.length} selected`, ja: `${value.length}件選択` })}</span>
              <P.Close className="h-9 rounded-[9px] bg-primary px-4 text-[14px] font-medium text-primary-foreground hover:bg-primary-hover">{tx({ ko: "완료", en: "Done", ja: "完了" })}</P.Close>
            </div>
          )}
        </PopSurface>
      </P.Root>
      {multiple && value.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          <AnimatePresence initial={false}>
            {value.map((v) => <Chip key={v} onRemove={() => onChange(value.filter((x) => x !== v))} removeLabel={tx({ ko: `${nameOf(v)} 빼기`, en: `Remove ${nameOf(v)}`, ja: `${nameOf(v)}を外す` })}>{nameOf(v)}</Chip>)}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

/** Free-text tags with suggestions. Enter or comma adds; Backspace on empty removes the last. */
export function TagField({ id, value, onChange, suggestions = [], placeholder, max = 20, invalid }: {
  id?: string; value: string[]; onChange: (v: string[]) => void; suggestions?: string[]; placeholder?: string; max?: number; invalid?: boolean;
}) {
  const tx = useTx();
  const [draft, setDraft] = React.useState("");
  const add = (raw: string) => {
    const parts = raw.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    const next = [...value];
    for (const p of parts) if (!next.some((x) => x.toLowerCase() === p.toLowerCase()) && next.length < max) next.push(p);
    if (next.length !== value.length) onChange(next);
    setDraft("");
  };
  const term = draft.trim().toLowerCase();
  const sugg = suggestions.filter((s) => !value.includes(s) && (!term || s.toLowerCase().includes(term))).slice(0, term ? 6 : 8);
  return (
    <div>
      <div className={cn(controlClass({ filled: value.length > 0, invalid, focusWithin: true }), "flex min-h-[52px] flex-wrap items-center gap-1.5 px-2.5 py-2")}>
        <AnimatePresence initial={false}>
          {value.map((v) => <Chip key={v} onRemove={() => onChange(value.filter((x) => x !== v))} removeLabel={tx({ ko: `${v} 삭제`, en: `Remove ${v}`, ja: `${v}を削除` })}>{v}</Chip>)}
        </AnimatePresence>
        <input id={id} value={draft} placeholder={value.length ? "" : placeholder} onBlur={() => draft.trim() && add(draft)}
          onChange={(e) => { const v = e.target.value; if (/[,\n]/.test(v)) add(v); else setDraft(v); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (draft.trim()) add(draft); } if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1)); }}
          className="h-9 min-w-[140px] flex-1 bg-transparent px-1.5 text-[16px] outline-none placeholder:text-subtle-foreground" />
      </div>
      {sugg.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[13px] text-muted-foreground">{tx({ ko: "추천", en: "Suggestions", ja: "候補" })}</span>
          {sugg.map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-input px-3 text-[13px] text-muted-foreground transition-[border-color,color,background-color] hover:border-silver hover:bg-porcelain hover:text-primary active:scale-[0.98]">
              <Plus className="size-3" aria-hidden />{s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Multi-select chips with a live count; Space / Enter toggles. */
export function ChipMulti<T extends string>({ options, value, onChange, label, testId }: { options: { value: T; label: string }[]; value: T[]; onChange: (v: T[]) => void; label: string; testId?: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2" data-testid={testId}>
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
            className={cn("inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-[15px] transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98]",
              on ? "border-primary bg-selected font-medium text-primary" : "bg-card text-foreground hover:border-silver hover:bg-porcelain")}>
            {on && <Check className="size-4" aria-hidden />}{o.label}
          </button>
        );
      })}
    </div>
  );
}

/** A list of short rows the user can add to and remove from (e.g. key accounts). */
export function RepeatableField({ value, onChange, placeholder, addLabel, max = 10, idPrefix }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; addLabel: string; max?: number; idPrefix: string }) {
  const tx = useTx();
  const rows = value.length ? value : [""];
  const set = (i: number, v: string) => onChange(rows.map((x, j) => (j === i ? v : x)));
  // After "Add", move the cursor into the new row.
  const pending = React.useRef<number | null>(null);
  React.useEffect(() => { const i = pending.current; if (i != null) { pending.current = null; document.getElementById(i === 0 ? idPrefix : `${idPrefix}-${i}`)?.focus(); } }, [rows.length, idPrefix]);
  return (
    <div className="space-y-2">
      <AnimatePresence initial={false}>
        {rows.map((r, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16, ease: EASE_OBSIDIAN }} className="flex items-center gap-2">
            <span className="w-6 shrink-0 text-center text-[14px] tabular-nums text-subtle-foreground" aria-hidden>{i + 1}</span>
            <div className="flex-1"><TextField id={i === 0 ? idPrefix : `${idPrefix}-${i}`} value={r} placeholder={i === 0 ? placeholder : undefined} maxLength={120} onChange={(e) => set(i, e.target.value)} aria-label={`${addLabel} ${i + 1}`} /></div>
            <button type="button" onClick={() => onChange(rows.filter((_, j) => j !== i).filter((x, j, a) => a.length > 0 || x))} disabled={rows.length === 1 && !r}
              className="flex size-11 items-center justify-center rounded-[10px] text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-30" aria-label={tx({ ko: `${i + 1}번째 줄 삭제`, en: `Remove row ${i + 1}`, ja: `${i + 1}行目を削除` })}><X className="size-4" /></button>
          </motion.div>
        ))}
      </AnimatePresence>
      {rows.length < max && (
        <button type="button" onClick={() => { pending.current = rows.length; onChange([...rows, ""]); }} disabled={!rows[rows.length - 1].trim()}
          className="ml-8 inline-flex h-10 items-center gap-1.5 rounded-[10px] px-3 text-[15px] font-medium text-primary transition-colors hover:bg-porcelain disabled:text-subtle-foreground disabled:hover:bg-transparent">
          <Plus className="size-4" aria-hidden />{addLabel}
        </button>
      )}
    </div>
  );
}
