"use client";
/**
 * Plays a captured how-to tour like a GIF: real screenshots, a cursor gliding to the button to press,
 * a soft spotlight on it, a gentle zoom, and one caption line. Loops on its own; hover/focus shows controls.
 */
import * as React from "react";
import { useLocale } from "next-intl";
import { ChevronLeft, ChevronRight, MousePointer2, Pause, Play } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";
import { localize } from "@/i18n/locales";
import { TOURS, type TourManifest } from "./tours";

const STEP_MS = 2800;

export function TourPlayer({ tourId, className, zoom = 1.35, autoPlay = true }: { tourId: string; className?: string; zoom?: number; autoPlay?: boolean }) {
  const tx = useTx();
  const locale = useLocale();
  const tour = TOURS.find((t) => t.id === tourId);
  const loc = tour?.locales.includes(locale as "ko") ? locale : "en";
  const [m, setM] = React.useState<TourManifest | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [i, setI] = React.useState(0);
  const [playing, setPlaying] = React.useState(autoPlay);
  const [visible, setVisible] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let alive = true;
    fetch(`/guides/tours/${tourId}/${loc}.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then((j: TourManifest) => { if (alive) { setM(j); setI(0); } }).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [tourId, loc]);

  // Only animate while on screen.
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const n = m?.steps.length ?? 0;
  React.useEffect(() => {
    if (!playing || !visible || n < 2) return;
    const t = setTimeout(() => setI((x) => (x + 1) % n), STEP_MS);
    return () => clearTimeout(t);
  }, [playing, visible, i, n]);

  if (!tour) return null;
  if (failed) return <div className={cn("flex aspect-[16/10] items-center justify-center rounded-xl bg-muted text-sm text-muted-foreground", className)}>{tx({ ko: "영상을 불러오지 못했습니다", en: "Couldn't load", ja: "読み込めませんでした" })}</div>;

  const step = m?.steps[i];
  const box = step?.box;
  const cx = box && m ? ((box.x + box.w / 2) / m.width) * 100 : 50;
  const cy = box && m ? ((box.y + box.h / 2) / m.height) * 100 : 50;
  const caption = tour.steps[i] ? localize(tour.steps[i], locale) : "";

  return (
    <div ref={ref} className={cn("group relative overflow-hidden rounded-xl border bg-muted", className)} role="region" aria-roledescription="tour" aria-label={localize(tour.title, locale)}>
      <div className="relative aspect-[16/10] w-full overflow-hidden">
        {m?.steps.map((s, k) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={s.img} src={s.img} alt="" aria-hidden loading={k === 0 ? "eager" : "lazy"} draggable={false}
            className="absolute inset-0 size-full object-cover object-top transition-[opacity,transform] duration-700 ease-out"
            style={{ opacity: k === i ? 1 : 0, transform: k === i && s.box ? `scale(${zoom})` : "scale(1)", transformOrigin: `${cx}% ${cy}%` }} />
        ))}
        {box && m && (
          <>
            <span aria-hidden className="pointer-events-none absolute rounded-lg ring-2 ring-primary transition-all duration-700 ease-out"
              style={{ left: `${cx}%`, top: `${cy}%`, width: `${(box.w / m.width) * 100 * zoom + 2}%`, height: `${(box.h / m.height) * 100 * zoom + 3}%`, transform: "translate(-50%,-50%)", boxShadow: "0 0 0 9999px rgba(24,24,24,0.18)" }} />
            <MousePointer2 aria-hidden className="pointer-events-none absolute size-6 fill-foreground text-white drop-shadow transition-all duration-700 ease-out"
              style={{ left: `calc(${cx}% + 6px)`, top: `calc(${cy}% + 6px)` }} />
          </>
        )}
        {!m && <div className="absolute inset-0 animate-pulse bg-muted" />}
      </div>
      <div className="flex items-center gap-3 border-t bg-card px-4 py-2.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground tabular-nums">{i + 1}</span>
        <p className="line-clamp-2 min-w-0 flex-1 text-[15px] font-medium leading-snug" aria-live="polite">{caption}</p>
        <div className="flex items-center gap-0.5">
          <button type="button" onClick={() => setI((x) => (x - 1 + n) % n)} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={tx({ ko: "이전", en: "Previous", ja: "前へ" })}><ChevronLeft className="size-4" /></button>
          <button type="button" onClick={() => setPlaying(!playing)} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={playing ? tx({ ko: "멈춤", en: "Pause", ja: "一時停止" }) : tx({ ko: "재생", en: "Play", ja: "再生" })}>{playing ? <Pause className="size-4" /> : <Play className="size-4" />}</button>
          <button type="button" onClick={() => setI((x) => (x + 1) % n)} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={tx({ ko: "다음", en: "Next", ja: "次へ" })}><ChevronRight className="size-4" /></button>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-[45px] flex gap-1 px-3 pb-2" aria-hidden>
        {Array.from({ length: n }, (_, k) => <span key={k} className={cn("h-1 flex-1 rounded-full", k <= i ? "bg-primary" : "bg-mist")} />)}
      </div>
    </div>
  );
}
