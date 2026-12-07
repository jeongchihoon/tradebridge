"use client";
import * as React from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, CheckCircle2, CircleDashed, HelpCircle, Inbox, Upload, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useSession, useTx } from "@/components/providers/app-providers";
import { reasonLabelFor } from "@/features/matching/viewer-labels";
import { Badge, Card, Input, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { cn, formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { intlLocale } from "@/i18n/locales";
import { DEAL_STAGE_LABELS, MEETING_STATUS_LABELS } from "@/config/catalog";
import type { DealStage, FileRef, MatchReason, MeetingStatus } from "@/types/domain";
import { UPLOAD_LIMITS } from "@/lib/validation/schemas";

/** Page title row: title, an optional one-line subtitle (data such as "brand · product", not instructions), actions. */
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold leading-tight tracking-tight [text-wrap:balance]">{title}</h1>
        {description && <p className="mt-1 truncate text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex min-w-0 flex-wrap gap-2 lg:justify-end">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title?: string; description?: string; action?: React.ReactNode }) {
  const t = useTranslations("common");
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed bg-card px-6 py-12 text-center">
      <Inbox className="size-8 text-muted-foreground" aria-hidden />
      <p className="mt-3 text-[15px] font-medium">{title ?? t("empty")}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: { message: string } | null; onRetry?: () => void }) {
  const t = useTranslations("common");
  return (
    <div role="alert" className="flex items-start gap-3 rounded-lg border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <div className="flex-1"><p className="font-medium">{t("error")}</p><p className="mt-0.5 text-xs">{error?.message}</p></div>
      {onRetry && <Button size="sm" variant="outline" onClick={onRetry}>{t("retry")}</Button>}
    </div>
  );
}

export function LoadingRows({ rows = 4 }: { rows?: number }) {
  return <div className="space-y-2" aria-busy>{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>;
}

/** Renders a query's loading / error / empty states uniformly. */
export function QueryState<T>({ q, empty, children }: { q: { isLoading: boolean; error: { message: string } | null; data: T | undefined; refetch: () => unknown }; empty?: React.ReactNode; children: (data: T) => React.ReactNode }) {
  if (q.isLoading) return <LoadingRows />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (q.data === undefined || (Array.isArray(q.data) && q.data.length === 0)) return <>{empty ?? <EmptyState />}</>;
  return <>{children(q.data)}</>;
}

export function StatCard({ label, value, hint, icon: Icon }: { label: string; value: React.ReactNode; hint?: string; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2 text-sm text-muted-foreground"><span className="line-clamp-2">{label}</span>{Icon && <Icon className="size-[18px] shrink-0" />}</div>
      {/* Words ("Announced at launch") get a smaller size than figures so a narrow card never splits a word. */}
      <p className={cn("mt-1.5 line-clamp-2 font-semibold tabular-nums leading-tight [text-wrap:balance]", typeof value === "string" && /\p{L}{4,}/u.test(value) ? "text-[18px]" : "text-[22px]")}>{value}</p>
      {hint && <p className="mt-1 text-[13px] text-muted-foreground">{hint}</p>}
    </Card>
  );
}

const MEETING_TONE: Record<MeetingStatus, "default" | "primary" | "success" | "warning" | "danger" | "outline"> = {
  REQUESTED: "warning", ACCEPTED: "primary", DECLINED: "danger", RESCHEDULE_REQUESTED: "warning", SCHEDULED: "success", IN_PROGRESS: "primary",
  COMPLETED: "default", CANCELLED: "outline", NO_SHOW: "danger", EXPIRED: "outline",
};
export function MeetingStatusBadge({ status }: { status: MeetingStatus }) {
  const tx = useTx();
  return <Badge tone={MEETING_TONE[status]} data-status={status}>{tx(MEETING_STATUS_LABELS[status])}</Badge>;
}
export function DealStageBadge({ stage }: { stage: DealStage }) {
  const tx = useTx();
  const tone = stage === "ORDER_CONFIRMED" ? "success" : stage === "CLOSED" ? "outline" : "primary";
  return <Badge tone={tone}>{tx(DEAL_STAGE_LABELS[stage])}</Badge>;
}

export function DemoBadge({ show = true }: { show?: boolean }) {
  const { config } = useSession();
  if (!show || config.mode !== "demo") return null;
  return <Badge tone="demo" title="Fictional demo data" data-demo-mark>DEMO</Badge>;
}

const REASON_ICON = { match: CheckCircle2, partial: CircleDashed, mismatch: XCircle, missing: HelpCircle, check: AlertCircle };
const REASON_CLS = { match: "text-success", partial: "text-primary", mismatch: "text-danger", missing: "text-muted-foreground", check: "text-warning" };
export function MatchReasons({ reasons, limit }: { reasons: MatchReason[]; limit?: number }) {
  const tx = useTx();
  const { actor } = useSession();
  return (
    <ul className="space-y-1">
      {reasons.slice(0, limit ?? reasons.length).map((r) => {
        const Icon = REASON_ICON[r.kind];
        return <li key={r.code} className={cn("flex items-start gap-2 text-[14px] leading-snug", REASON_CLS[r.kind])}><Icon className="mt-0.5 size-4 shrink-0" aria-hidden /><span className="text-foreground/80">{tx(reasonLabelFor(r.label, actor?.role))}</span></li>;
      })}
    </ul>
  );
}

export function ScorePill({ score, eligible, coverage }: { score: number; eligible: boolean; coverage?: number }) {
  const tx = useTx();
  return (
    <div className="flex flex-col items-end">
      <span className={cn("rounded-md px-2 py-0.5 text-sm font-semibold tabular-nums", !eligible ? "bg-danger-soft text-danger" : score >= 75 ? "bg-success-soft text-success" : score >= 50 ? "bg-primary-soft text-primary" : "bg-muted text-muted-foreground")}>{score}<span className="text-[10px] font-normal">/100</span></span>
      {!eligible && <span className="mt-0.5 text-[10px] text-danger">{tx({ ko: "필수 조건 불충족", en: "Hard requirement failed" })}</span>}
      {eligible && coverage != null && coverage < 1 && <span className="mt-0.5 text-[10px] text-muted-foreground">{tx({ ko: `정보 충족도 ${Math.round(coverage * 100)}%`, en: `Data coverage ${Math.round(coverage * 100)}%`, ja: `情報の充足度 ${Math.round(coverage * 100)}%` })}</span>}
    </div>
  );
}

/** Toggleable chips for multi-select enums. */
export function ChipSelect<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T[]; onChange: (v: T[]) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
            className={cn("rounded-full border px-3 py-1.5 text-[14px]", on ? "border-primary bg-primary-soft font-medium text-primary" : "bg-card text-muted-foreground hover:bg-muted")}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Free-text tag input (Enter or comma to add). */
export function TagInput({ value, onChange, placeholder, id }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; id?: string }) {
  const tx = useTx();
  const [draft, setDraft] = React.useState("");
  const commit = (raw: string) => {
    const parts = raw.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    const next = [...value];
    for (const p of parts) if (!next.includes(p)) next.push(p);
    if (next.length !== value.length) onChange(next);
  };
  const add = () => { commit(draft); setDraft(""); };
  const onDraft = (v: string) => {
    // Typed or pasted commas create tags immediately; the text after the last comma stays as draft.
    if (/[,\n]/.test(v)) { const i = Math.max(v.lastIndexOf(","), v.lastIndexOf("\n")); commit(v.slice(0, i)); setDraft(v.slice(i + 1)); }
    else setDraft(v);
  };
  return (
    <div className="flex min-h-9 flex-wrap items-center gap-1 rounded-md border border-input bg-card px-1.5 py-1">
      {value.map((v) => (
        <span key={v} className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-xs">
          {v}<button type="button" aria-label={tx({ ko: `${v} 삭제`, en: `Remove ${v}`, ja: `${v}を削除` })} onClick={() => onChange(value.filter((x) => x !== v))} className="text-muted-foreground hover:text-foreground">×</button>
        </span>
      ))}
      <input id={id} value={draft} placeholder={placeholder} onChange={(e) => onDraft(e.target.value)} onBlur={add}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1)); }}
        className="min-w-24 flex-1 bg-transparent px-1 text-sm outline-none" />
    </div>
  );
}

/**
 * File picker with type/size validation. DEMO: reads as data URL (local preview, stored in localStorage).
 * LIVE: uploads to Supabase Storage via /api/uploads and stores the returned path.
 */
/** Validates and uploads one file: a data URL in DEMO, storage (public bucket for images) in LIVE. */
export function useUploader(kind: "image" | "document", accept: readonly string[]) {
  const { config } = useSession();
  const tx = useTx();
  const [busy, setBusy] = React.useState(false);
  /** Real transfer progress 0–1 while a file is being read or uploaded; null when idle. */
  const [progress, setProgress] = React.useState<number | null>(null);
  const max = config.mode === "demo" ? UPLOAD_LIMITS.demoMaxBytes : UPLOAD_LIMITS.liveMaxBytes;
  const upload = async (file: File): Promise<FileRef | null> => {
    if (!accept.includes(file.type)) { toast.error(tx({ ko: `허용되지 않는 형식입니다 (${file.type || "unknown"})`, en: `File type not allowed (${file.type || "unknown"})`, ja: `このファイル形式はアップロードできません（${file.type || "不明"}）` })); return null; }
    if (file.size > max) { toast.error(tx({ ko: `파일이 너무 큽니다 (최대 ${Math.round(max / 1024)}KB)`, en: `File too large (max ${Math.round(max / 1024)}KB)`, ja: `ファイルが大きすぎます（最大 ${Math.round(max / 1024)}KB）` })); return null; }
    setBusy(true); setProgress(0);
    try {
      if (config.mode === "demo") {
        const url = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onprogress = (e) => e.lengthComputable && setProgress(e.loaded / e.total); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); });
        return { name: file.name, size: file.size, mimeType: file.type, url };
      }
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      // XHR (not fetch) so the bar shows the real upload progress.
      const json = await new Promise<{ ok: boolean; body: unknown }>((res, rej) => {
        const x = new XMLHttpRequest();
        x.open("POST", "/api/uploads");
        x.upload.onprogress = (e) => e.lengthComputable && setProgress(e.loaded / e.total);
        x.onload = () => { try { res({ ok: x.status >= 200 && x.status < 300, body: JSON.parse(x.responseText) }); } catch { rej(new Error("Upload failed")); } };
        x.onerror = () => rej(new Error(tx({ ko: "네트워크 오류로 올리지 못했습니다", en: "Upload failed (network)", ja: "ネットワークエラーでアップロードできませんでした" })));
        x.send(fd);
      });
      if (!json.ok) throw new Error((json.body as { error?: { message?: string } })?.error?.message ?? "Upload failed");
      return json.body as FileRef;
    } catch (e) { toast.error((e as Error).message); return null; }
    finally { setBusy(false); setProgress(null); }
  };
  return { upload, busy, max, progress };
}

/** File types as people know them, not MIME names. */
const FILE_TYPE_NAME: Record<string, string> = { "image/png": "PNG", "image/jpeg": "JPG", "image/webp": "WebP", "image/svg+xml": "SVG", "application/pdf": "PDF" };

export function FileUpload({ accept, onFile, kind, label }: { accept: string[]; onFile: (f: FileRef) => void; kind: "image" | "document"; label: string }) {
  const { upload, busy, max } = useUploader(kind, accept);
  const tx = useTx();
  const types = [...new Set(accept.map((a) => FILE_TYPE_NAME[a] ?? a.split("/")[1].toUpperCase()))].join(", ");
  const size = max >= 1024 * 1024 ? `${Math.round(max / 1024 / 1024)} MB` : `${Math.round(max / 1024)} KB`;
  return (
    <label className={cn("flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed bg-card px-3 py-4 text-sm text-muted-foreground hover:bg-muted", busy && "opacity-60")}>
      <Upload className="size-4" aria-hidden />
      <span>{label} · {types} · {tx({ ko: `최대 ${size}`, en: `up to ${size}`, ja: `最大${size}` })}</span>
      <input type="file" className="sr-only" accept={accept.join(",")} disabled={busy} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { const r = await upload(f); if (r) onFile(r); } }} />
    </label>
  );
}

/** Large drag-and-drop image area. Shows the image once set; replace and remove stay available. */
export function ImageDropzone({ value, onChange, label, hint, className, aspect = "aspect-[4/3]", rounded = "rounded-2xl", testId }: {
  value?: string | null; onChange: (f: FileRef | null) => void; label: string; hint?: string; className?: string; aspect?: string; rounded?: string; testId?: string;
}) {
  const tx = useTx();
  const { upload, busy, max } = useUploader("image", UPLOAD_LIMITS.imageTypes);
  const [over, setOver] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  const take = async (f?: File) => { if (!f) return; const r = await upload(f); if (r) onChange(r); };
  return (
    <div className={cn("relative overflow-hidden border-2 border-dashed transition-colors", rounded, aspect, over ? "border-primary bg-primary-soft" : value ? "border-transparent" : "border-input bg-background hover:border-primary/60", busy && "opacity-70", className)}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files?.[0]); }} data-testid={testId}>
      {value ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- data: URLs in DEMO and storage URLs in LIVE */}
          <img src={value} alt="" className="absolute inset-0 size-full object-cover" />
          <div className="absolute bottom-3 right-3 flex gap-2">
            <Button type="button" size="sm" variant="outline" className="bg-card/95" onClick={() => input.current?.click()} disabled={busy}>{tx({ ko: "변경", en: "Replace", ja: "変更" })}</Button>
            <Button type="button" size="sm" variant="outline" className="bg-card/95" onClick={() => onChange(null)} disabled={busy}>{tx({ ko: "삭제", en: "Remove", ja: "削除" })}</Button>
          </div>
        </>
      ) : (
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
          <span className="flex size-11 items-center justify-center rounded-full bg-card shadow-sm"><Upload className="size-5 text-primary" aria-hidden /></span>
          <span className="text-[15px] font-medium text-foreground">{busy ? tx({ ko: "올리는 중…", en: "Uploading…", ja: "アップロード中…" }) : label}</span>
          <span className="text-[13px] text-muted-foreground">{hint ?? tx({ ko: `끌어다 놓거나 눌러서 선택 · JPG, PNG, WEBP · ${Math.round(max / 1024)}KB 이하`, en: `Drag and drop or click · JPG, PNG, WEBP · up to ${Math.round(max / 1024)}KB`, ja: `ドラッグ＆ドロップまたはクリック · JPG, PNG, WEBP · ${Math.round(max / 1024)}KBまで` })}</span>
        </button>
      )}
      <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-label={label} accept={UPLOAD_LIMITS.imageTypes.join(",")} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void take(f); }} />
    </div>
  );
}

export function ProductImage({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  if (!src) return <div className={cn("flex items-center justify-center bg-muted text-xs text-muted-foreground", className)}>No image</div>;
  // data: URLs (DEMO uploads) and remote storage URLs are rendered unoptimized.
  return <Image src={src} alt={alt} width={400} height={300} unoptimized className={cn("object-cover", className)} />;
}

/** Locale/timezone-aware formatting bound to the current user. */
export function useFmt() {
  const locale = useLocale();
  const { actor } = useSession();
  const tz = actor?.timezone;
  return {
    dt: (iso?: string | null) => formatDateTime(iso, locale, tz),
    d: (iso?: string | null) => formatDate(iso, locale, tz),
    money: (n: number | null | undefined, c: string) => formatMoney(n, c, locale),
    num: (n: number) => n.toLocaleString(intlLocale(locale)),
    tz,
    locale,
  };
}

/** Current time, refreshed every `ms` (keeps render pure). */
export function useNow(ms = 30_000) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <Input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="max-w-xs" />;
}

/** Human label for a role code (EXPORTER → 수출기업). Never show raw enum codes to users. */
export function RoleName({ role }: { role: string }) {
  const t = useTranslations("roles");
  return <>{["EXPORTER", "BUYER", "ADMIN"].includes(role) ? t(role as "EXPORTER" | "BUYER" | "ADMIN") : role}</>;
}

/** Like RoleName, but the reader's own side is "You" (a buyer never reads "Buyer" for themselves). */
export function PartyName({ role }: { role: string }) {
  const { actor } = useSession();
  const tx = useTx();
  return actor?.role === role ? <>{tx({ ko: "나", en: "You", ja: "自分" })}</> : <RoleName role={role} />;
}

/**
 * Form submit that failed validation must never look like nothing happened: tells the user which fields
 * to fix (by their on-screen label) and moves focus to the first one. Use as `handleSubmit(onValid, onInvalid)`.
 */
export function useInvalidNotice() {
  const tx = useTx();
  return React.useCallback((errors: Record<string, unknown>) => {
    const paths: string[] = [];
    const walk = (o: unknown, base: string) => {
      if (!o || typeof o !== "object") return;
      if ("message" in o || "type" in o) { paths.push(base); return; }
      for (const [k, v] of Object.entries(o)) walk(v, base ? `${base}.${k}` : k);
    };
    walk(errors, "");
    const els = paths.map((p) => document.querySelector<HTMLElement>(`[name="${CSS.escape(p)}"]`)).filter((e): e is HTMLElement => !!e);
    const labels = [...new Set(els.map((e) => (e.id && document.querySelector(`label[for="${CSS.escape(e.id)}"]`)?.textContent?.trim()) || "").filter(Boolean))];
    toast.error(labels.length
      ? tx({ ko: `저장하지 못했습니다. 이 항목을 확인해 주세요: ${labels.join(", ")}`, en: `Not saved. Please check: ${labels.join(", ")}`, ja: `保存できませんでした。次の項目を確認してください：${labels.join("、")}` })
      : tx({ ko: "저장하지 못했습니다. 빨간색으로 표시된 항목을 확인해 주세요.", en: "Not saved. Please check the fields marked in red.", ja: "保存できませんでした。赤く表示された項目を確認してください。" }));
    const first = els[0];
    if (first) { first.scrollIntoView({ block: "center" }); first.focus({ preventScroll: true }); }
  }, [tx]);
}

/** Plain <img> for user uploads (data: URLs in DEMO, storage URLs in LIVE) that next/image can't optimise. */
export function RawImg({ alt, ...props }: React.ImgHTMLAttributes<HTMLImageElement> & { alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- uploaded images
  return <img alt={alt} {...props} />;
}
