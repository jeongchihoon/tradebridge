"use client";

/** IRIS & PEARL upload controls: logo, product gallery, and document (catalogue). Real transfer progress only. */
import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { FileText, ImagePlus, RefreshCw, Star, Trash2, Upload } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { RawImg, useUploader } from "@/components/shared";
import { UPLOAD_LIMITS } from "@/lib/validation/schemas";
import { cn } from "@/lib/utils";
import type { FileRef } from "@/types/domain";
import { EASE_OBSIDIAN } from "./fields";

function Bar({ value }: { value: number | null }) {
  if (value == null) return null;
  return (
    <div className="absolute inset-x-3 bottom-3 h-1.5 overflow-hidden rounded-full bg-white/70" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <div className="h-full origin-left rounded-full bg-primary transition-transform duration-200 ease-[var(--ease-obsidian)]" style={{ transform: `scaleX(${Math.max(0.04, value)})` }} />
    </div>
  );
}

/** Shared drag-and-drop wiring. */
function useDrop(take: (f?: File) => void) {
  const [over, setOver] = React.useState(false);
  return {
    over,
    bind: {
      onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (!over) setOver(true); },
      onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); },
      onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); },
    },
  };
}

/** Square logo with a round-crop preview of how it appears on cards. */
export function LogoUploader({ value, onChange, name, testId }: { value: string | null; onChange: (url: string | null) => void; name: string; testId?: string }) {
  const tx = useTx();
  const { upload, busy, progress, max } = useUploader("image", UPLOAD_LIMITS.imageTypes);
  const input = React.useRef<HTMLInputElement>(null);
  const take = async (f?: File) => { if (!f) return; const r = await upload(f); if (r) onChange(r.url); };
  const { over, bind } = useDrop((f) => void take(f));
  return (
    <div className="flex items-center gap-5" data-testid={testId}>
      <div {...bind} onClick={() => !value && input.current?.click()}
        className={cn("relative flex size-[112px] shrink-0 items-center justify-center overflow-hidden rounded-[18px] border-2 transition-[border-color,background-color] duration-150",
          over ? "border-primary bg-selected" : value ? "border-transparent bg-card shadow-[var(--shadow-soft)]" : "cursor-pointer border-dashed border-input bg-porcelain/60 hover:border-silver")}>
        {value ? <RawImg key={value.slice(-32)} src={value} alt="" className="img-fade size-full object-cover" />
          : <span className="flex flex-col items-center gap-1 text-primary"><ImagePlus className="size-6" aria-hidden /><span className="text-[12px] font-medium">{tx({ ko: "로고", en: "Logo", ja: "ロゴ" })}</span></span>}
        <Bar value={progress} />
      </div>
      <div className="min-w-0">
        <p className="text-[15px] font-medium">{value ? name || tx({ ko: "브랜드 로고", en: "Brand logo", ja: "ブランドロゴ" }) : tx({ ko: "로고를 끌어다 놓거나 선택하세요", en: "Drop your logo here or choose a file", ja: "ロゴをドロップまたは選択" })}</p>
        <p className="mt-1 text-[14px] text-muted-foreground">{tx({ ko: `정사각형 · PNG, JPG, SVG · ${Math.round(max / 1024)}KB 이하`, en: `Square · PNG, JPG, SVG · up to ${Math.round(max / 1024)}KB`, ja: `正方形 · PNG, JPG, SVG · ${Math.round(max / 1024)}KBまで` })}</p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border bg-card px-3.5 text-[14px] font-medium transition-[border-color,background-color,transform] hover:border-silver hover:bg-porcelain active:scale-[0.98] disabled:opacity-50">
            {value ? <RefreshCw className="size-4" aria-hidden /> : <Upload className="size-4" aria-hidden />}{busy ? tx({ ko: "올리는 중…", en: "Uploading…", ja: "アップロード中…" }) : value ? tx({ ko: "변경", en: "Replace", ja: "変更" }) : tx({ ko: "파일 선택", en: "Choose file", ja: "ファイルを選択" })}
          </button>
          {value && <button type="button" onClick={() => onChange(null)} disabled={busy} className="inline-flex h-10 items-center gap-1.5 rounded-[10px] px-3 text-[14px] text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger"><Trash2 className="size-4" aria-hidden />{tx({ ko: "삭제", en: "Remove", ja: "削除" })}</button>}
        </div>
      </div>
      <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-label={tx({ ko: "로고 파일", en: "Logo file", ja: "ロゴファイル" })} accept={UPLOAD_LIMITS.imageTypes.join(",")} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void take(f); }} />
    </div>
  );
}

/** Wide cover image with drop, replace and remove. */
export function CoverUploader({ value, onChange, testId }: { value: string | null; onChange: (url: string | null) => void; testId?: string }) {
  const tx = useTx();
  const { upload, busy, progress, max } = useUploader("image", UPLOAD_LIMITS.imageTypes);
  const input = React.useRef<HTMLInputElement>(null);
  const take = async (f?: File) => { if (!f) return; const r = await upload(f); if (r) onChange(r.url); };
  const { over, bind } = useDrop((f) => void take(f));
  return (
    <div {...bind} data-testid={testId} className={cn("group relative aspect-[16/6] overflow-hidden rounded-[14px] border-2 transition-[border-color,background-color] duration-150",
      over ? "border-primary bg-selected" : value ? "border-transparent" : "border-dashed border-input bg-porcelain/60 hover:border-silver")}>
      {value ? (
        <>
          <RawImg key={value.slice(-32)} src={value} alt="" className="img-fade absolute inset-0 size-full object-cover" />
          <div className="absolute right-3 top-3 flex gap-2">
            <button type="button" onClick={() => input.current?.click()} disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-[9px] bg-card/95 px-3 text-[14px] font-medium shadow-sm hover:bg-card"><RefreshCw className="size-4" aria-hidden />{tx({ ko: "변경", en: "Replace", ja: "変更" })}</button>
            <button type="button" onClick={() => onChange(null)} disabled={busy} className="inline-flex size-9 items-center justify-center rounded-[9px] bg-card/95 shadow-sm hover:text-danger" aria-label={tx({ ko: "대표 이미지 삭제", en: "Remove cover", ja: "カバーを削除" })}><Trash2 className="size-4" /></button>
          </div>
        </>
      ) : (
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-center">
          <ImagePlus className="size-6 text-primary" aria-hidden />
          <span className="text-[15px] font-medium">{busy ? tx({ ko: "올리는 중…", en: "Uploading…", ja: "アップロード中…" }) : tx({ ko: "대표 이미지 추가(가로형)", en: "Add a cover image (landscape)", ja: "カバー画像を追加（横長）" })}</span>
          <span className="text-[13px] text-muted-foreground">{tx({ ko: `매장·제품·작업 공간 사진 · ${Math.round(max / 1024)}KB 이하`, en: `Store, product or studio photo · up to ${Math.round(max / 1024)}KB`, ja: `店舗・製品・作業空間の写真 · ${Math.round(max / 1024)}KBまで` })}</span>
        </button>
      )}
      <Bar value={progress} />
      <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-label={tx({ ko: "대표 이미지 파일", en: "Cover image file", ja: "カバー画像ファイル" })} accept={UPLOAD_LIMITS.imageTypes.join(",")} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void take(f); }} />
    </div>
  );
}

/** Product photos: large main image, thumbnails to reorder as main or delete, drop zone for more. */
/** `compact`: main photo and thumbnails side by side — for editors where a large live preview shows the photo already. */
export function ProductGallery({ images, onChange, max = 6, testId, compact }: { images: FileRef[]; onChange: (v: FileRef[]) => void; max?: number; testId?: string; compact?: boolean }) {
  const tx = useTx();
  const reduce = useReducedMotion();
  const { upload, busy, progress, max: maxBytes } = useUploader("image", UPLOAD_LIMITS.imageTypes);
  const input = React.useRef<HTMLInputElement>(null);
  const take = async (files: File[]) => {
    let acc = images;
    for (const f of files.slice(0, max - images.length)) {
      const r = await upload(f);
      if (r) { acc = [...acc, r]; onChange(acc); }
    }
  };
  const [over, setOver] = React.useState(false);
  const bind = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (!over) setOver(true); },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); void take([...(e.dataTransfer.files ?? [])]); },
  };
  const main = images[0];
  const makeMain = (i: number) => onChange([images[i], ...images.filter((_, j) => j !== i)]);
  const remove = (i: number) => onChange(images.filter((_, j) => j !== i));
  const picker = <input ref={input} type="file" multiple className="sr-only" tabIndex={-1} aria-label={tx({ ko: "제품 사진 파일", en: "Product photo files", ja: "製品写真ファイル" })} accept={UPLOAD_LIMITS.imageTypes.join(",")} onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; void take(fs); }} />;
  return (
    <div data-testid={testId} {...bind} className={cn(compact && main && "grid gap-4 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)] sm:items-start")}>
      <div className={cn("relative overflow-hidden rounded-[12px] border-2 transition-[border-color,background-color] duration-150",
        over ? "border-primary bg-selected" : main ? "border-transparent bg-porcelain" : "border-dashed border-input bg-porcelain/60 hover:border-silver")}>
        {main ? (
          <div className={cn("relative", compact ? "aspect-[4/5]" : "aspect-[4/3]")}>
            <RawImg key={main.url.slice(-40)} src={main.url} alt={tx({ ko: "대표 사진", en: "Main photo", ja: "メイン写真" })} className="img-fade absolute inset-0 size-full object-cover" />
            <span className="absolute left-3 top-3 inline-flex h-7 items-center gap-1 rounded-full bg-absolute/85 px-2.5 text-[12px] font-medium text-white"><Star className="size-3.5" aria-hidden />{tx({ ko: "대표 사진", en: "Main photo", ja: "メイン" })}</span>
            <div className="absolute right-3 top-3 flex gap-2">
              <button type="button" onClick={() => remove(0)} className="inline-flex h-9 items-center gap-1.5 rounded-[9px] bg-card/95 px-3 text-[14px] shadow-sm hover:text-danger"><Trash2 className="size-4" aria-hidden />{tx({ ko: "삭제", en: "Remove", ja: "削除" })}</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="flex aspect-[16/6] min-h-[200px] w-full flex-col items-center justify-center gap-2 p-6 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-card shadow-[var(--shadow-soft)]"><ImagePlus className="size-6 text-primary" aria-hidden /></span>
            <span className="text-[16px] font-semibold">{busy ? tx({ ko: "올리는 중…", en: "Uploading…", ja: "アップロード中…" }) : tx({ ko: "제품 사진을 끌어다 놓으세요", en: "Drop product photos here", ja: "製品写真をドロップ" })}</span>
            <span className="text-[14px] text-muted-foreground">{tx({ ko: `또는 눌러서 선택 · 여러 장 가능 · 최대 ${max}장 · 장당 ${Math.round(maxBytes / 1024)}KB 이하`, en: `or click to choose · several at once · up to ${max} · ${Math.round(maxBytes / 1024)}KB each`, ja: `またはクリックで選択 · 最大${max}枚` })}</span>
          </button>
        )}
        <Bar value={progress} />
      </div>
      {main && (
        <ul className={cn("grid grid-cols-3 gap-2.5", compact ? "content-start sm:grid-cols-3" : "mt-3 sm:grid-cols-6")} aria-label={tx({ ko: "제품 사진 목록", en: "Product photos", ja: "製品写真" })}>
          <AnimatePresence initial={false}>
            {images.map((im, i) => (
              <motion.li key={im.url.slice(-40) + im.name} layout={!reduce} initial={reduce ? false : { opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: 0.2, ease: EASE_OBSIDIAN }}
                className={cn("group relative aspect-square overflow-hidden rounded-[10px] border-2", i === 0 ? "border-primary" : "border-transparent")}>
                <RawImg src={im.url} alt="" className="size-full object-cover" />
                {i > 0 && (
                  <div className="absolute inset-0 flex items-end justify-between gap-1 bg-gradient-to-t from-gunmetal-950/55 to-transparent p-1.5 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                    <button type="button" onClick={() => makeMain(i)} className="h-7 rounded-[7px] bg-card px-2 text-[12px] font-medium" aria-label={tx({ ko: `${i + 1}번째 사진을 대표로`, en: `Make photo ${i + 1} the main photo`, ja: `${i + 1}枚目をメインに` })}>{tx({ ko: "대표로", en: "Main", ja: "メイン" })}</button>
                    <button type="button" onClick={() => remove(i)} className="flex size-7 items-center justify-center rounded-[7px] bg-card hover:text-danger" aria-label={tx({ ko: `${i + 1}번째 사진 삭제`, en: `Remove photo ${i + 1}`, ja: `${i + 1}枚目を削除` })}><Trash2 className="size-3.5" /></button>
                  </div>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
          {images.length < max && (
            <li>
              <button type="button" onClick={() => input.current?.click()} disabled={busy} className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[10px] border-2 border-dashed border-input text-[13px] text-muted-foreground transition-[border-color,color,background-color] hover:border-silver hover:bg-porcelain hover:text-primary">
                <ImagePlus className="size-5" aria-hidden />{tx({ ko: "추가", en: "Add", ja: "追加" })}
              </button>
            </li>
          )}
        </ul>
      )}
      {picker}
    </div>
  );
}

/** One document (PDF / image), e.g. a product catalogue. */
export function DocUploader({ value, onChange, label }: { value: FileRef | null; onChange: (f: FileRef | null) => void; label: string }) {
  const tx = useTx();
  const { upload, busy, progress, max } = useUploader("document", UPLOAD_LIMITS.docTypes);
  const input = React.useRef<HTMLInputElement>(null);
  const take = async (f?: File) => { if (!f) return; const r = await upload(f); if (r) onChange(r); };
  const { over, bind } = useDrop((f) => void take(f));
  return (
    <div {...bind} className={cn("relative flex min-h-[76px] items-center gap-4 overflow-hidden rounded-[12px] border-2 px-4 py-3 transition-[border-color,background-color]",
      over ? "border-primary bg-selected" : value ? "border-solid border-border bg-card" : "border-dashed border-input bg-porcelain/40 hover:border-silver")}>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-selected text-primary"><FileText className="size-5" aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{value ? value.name : label}</p>
        <p className="text-[13px] text-muted-foreground">{value ? `${Math.max(1, Math.round(value.size / 1024))}KB` : tx({ ko: `PDF, JPG, PNG · ${Math.round(max / 1024)}KB 이하 · 끌어다 놓아도 됩니다`, en: `PDF, JPG, PNG · up to ${Math.round(max / 1024)}KB · or drop it here`, ja: `PDF, JPG, PNG · ${Math.round(max / 1024)}KBまで` })}</p>
      </div>
      <button type="button" onClick={() => input.current?.click()} disabled={busy} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] border bg-card px-3.5 text-[14px] font-medium transition-[border-color,background-color,transform] hover:border-silver hover:bg-porcelain active:scale-[0.98] disabled:opacity-50">
        {busy ? tx({ ko: "올리는 중…", en: "Uploading…", ja: "アップロード中…" }) : value ? tx({ ko: "변경", en: "Replace", ja: "変更" }) : tx({ ko: "파일 선택", en: "Choose file", ja: "ファイルを選択" })}
      </button>
      {value && <button type="button" onClick={() => onChange(null)} className="flex size-10 shrink-0 items-center justify-center rounded-[10px] text-muted-foreground hover:bg-danger-soft hover:text-danger" aria-label={tx({ ko: "파일 삭제", en: "Remove file", ja: "ファイルを削除" })}><Trash2 className="size-4" /></button>}
      <Bar value={progress} />
      <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-label={label} accept={UPLOAD_LIMITS.docTypes.join(",")} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void take(f); }} />
    </div>
  );
}
