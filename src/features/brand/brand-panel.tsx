"use client";

import * as React from "react";
import Image from "next/image";
import { useTx } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";
import { REELS, SCENES, type ReelId, type SceneId, type ShotId } from "./scenes";

/** Real screen captures exist in these languages; Japanese screens show the English capture. */
const shotSrc = (id: ShotId, lang: string) => `/images/product/${id}-${lang === "ko" ? "ko" : "en"}.jpg`;
/** Where each capture's useful content sits, so a narrow frame shows the work area rather than the sidebar. */
const FOCUS: Record<ShotId, string> = {
  "discover-buyers": "45% 45%", "discover-brands": "45% 45%", marketplace: "45% 40%", "meeting-room": "80% 75%", workspace: "45% 30%",
};

/**
 * The right-hand brand panel on semi-gloss graphite.
 * Setup screens show a reel of real program screens (demo data, labelled) that changes slowly, like a short GIF
 * (user directive 2026-12-04). Other screens show one plain statement. No slogans, no forced line breaks.
 */
export function BrandPanel({ scene, className, children, compact, noShot }: { scene: SceneId; className?: string; children?: React.ReactNode; compact?: boolean; noShot?: boolean }) {
  const tx = useTx();
  const s = SCENES[scene];
  const lang = tx({ ko: "ko", en: "en", ja: "ja" });
  if ("reel" in s && s.reel) return <Reel scene={scene} reel={s.reel} className={className} images={!noShot} />;
  const shot = !noShot && "shot" in s ? s.shot : undefined;
  return (
    <div className={cn("on-dark surface-graphite flex h-full flex-col overflow-hidden", className)} data-testid="brand-panel" data-scene={scene}>
      <div className={cn("relative flex min-h-0 flex-1 flex-col", compact ? "px-5 py-8 sm:px-8" : "px-8 py-10 xl:px-12 xl:py-12")}>
        <p className="text-[13px] font-medium text-muted-foreground">{tx(s.eyebrow)}</p>
        {shot && (
          <figure className="mt-8 min-h-0 flex-1" aria-label={tx({ ko: "TradeBridge 실제 화면 (데모 데이터)", en: "A real TradeBridge screen (demo data)", ja: "TradeBridgeの実際の画面（デモデータ）" })}>
            <div className="relative h-full max-h-[400px] min-h-[180px] overflow-hidden rounded-[10px] bg-white shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.10)]">
              <Image src={shotSrc(shot, lang)} alt="" fill sizes="(min-width: 1024px) 40vw, 90vw" className="object-cover object-left-top" />
            </div>
            <figcaption className="mt-3 text-[12px] text-subtle-foreground">{tx({ ko: "실제 TradeBridge 화면 · 데모 데이터", en: "Actual TradeBridge screen · demo data", ja: "TradeBridgeの実際の画面・デモデータ" })}</figcaption>
          </figure>
        )}
        <div className={cn(compact ? "mt-3" : shot ? "mt-10" : "mt-auto pt-16")}>
          <h2 className={cn("text-balance font-semibold leading-[1.35] tracking-[-0.015em] text-white", compact ? "text-[20px]" : "text-[26px] xl:text-[30px]")}>{tx(s.title)}</h2>
          <p className={cn("max-w-[460px] leading-relaxed text-muted-foreground", compact ? "mt-2.5 text-[15px]" : "mt-4 text-[16px]")}>{tx(s.body)}</p>
          {children && <div className="mt-8">{children}</div>}
        </div>
      </div>
    </div>
  );
}

const STEP_MS = 5200;
const MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (cb: () => void) => { const mq = window.matchMedia(MOTION_QUERY); mq.addEventListener("change", cb); return () => mq.removeEventListener("change", cb); };
const reducedMotion = () => window.matchMedia(MOTION_QUERY).matches;

/**
 * What the user gets after setup, shown with real screens that change every few seconds.
 * Pauses while hovered or focused; with reduced motion it stays on the chosen step. Each step can be picked directly.
 */
function Reel({ scene, reel, className, images }: { scene: SceneId; reel: ReelId; className?: string; images: boolean }) {
  const tx = useTx();
  const lang = tx({ ko: "ko", en: "en", ja: "ja" });
  const r = REELS[reel];
  const [i, setI] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const still = React.useSyncExternalStore(subscribeMotion, reducedMotion, () => false);
  const playing = images && !paused && !still;
  React.useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => setI((n) => (n + 1) % r.steps.length), STEP_MS);
    return () => window.clearTimeout(t);
  }, [playing, i, r.steps.length]);

  return (
    <div className={cn("on-dark surface-graphite flex h-full flex-col overflow-hidden", className)} data-testid="brand-panel" data-scene={scene} data-reel={reel}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className={cn("flex min-h-0 flex-1 flex-col", images ? "px-8 py-9 xl:px-12 xl:py-11" : "px-5 py-7 sm:px-8")}>
        <p className="text-[14px] font-medium text-silver">{tx(r.title)}</p>
        {images && (
          <figure className="mt-5 flex min-h-0 flex-1 flex-col" aria-label={tx({ ko: "TradeBridge 실제 화면 (데모 데이터)", en: "Real TradeBridge screens (demo data)", ja: "TradeBridgeの実際の画面（デモデータ）" })}>
            <div className="relative min-h-[200px] flex-1 overflow-hidden rounded-[10px] bg-white shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.10)] lg:max-h-[440px]">
              {r.steps.map((st, n) => (
                <Image key={st.shot} src={shotSrc(st.shot, lang)} alt="" fill sizes="(min-width: 1024px) 40vw, 90vw" priority={n === 0}
                  className={cn("object-cover transition-opacity duration-700 ease-out motion-reduce:transition-none", n === i ? "opacity-100" : "opacity-0")}
                  style={{ objectPosition: FOCUS[st.shot], transform: "scale(1.3)", transformOrigin: FOCUS[st.shot] }} />
              ))}
            </div>
            <figcaption className="mt-2.5 text-[12px] text-subtle-foreground">{tx({ ko: "실제 TradeBridge 화면 · 데모 데이터", en: "Actual TradeBridge screens · demo data", ja: "TradeBridgeの実際の画面・デモデータ" })}</figcaption>
          </figure>
        )}
        <ol className={cn("grid gap-1", images ? "mt-6" : "mt-4")} aria-label={tx(r.title)}>
          {r.steps.map((st, n) => {
            const on = images && n === i;
            return (
              <li key={st.shot}>
                <button type="button" onClick={() => setI(n)} aria-current={on ? "step" : undefined} disabled={!images}
                  className={cn("group relative w-full overflow-hidden rounded-[10px] px-4 py-3 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-default", on ? "bg-white/[0.07]" : images && "hover:bg-white/[0.04]")}>
                  <span className="flex items-baseline gap-3">
                    <span className={cn("w-4 shrink-0 text-[13px] tabular-nums", on || !images ? "text-white" : "text-subtle-foreground")}>{n + 1}</span>
                    <span className="min-w-0">
                      <span className={cn("block text-[15px] font-medium", on || !images ? "text-white" : "text-muted-foreground")}>{tx(st.label)}</span>
                      {(on || !images) && <span className="mt-1 block text-[14px] leading-relaxed text-muted-foreground">{tx(st.body)}</span>}
                    </span>
                  </span>
                  {on && playing && <span key={i} className="reel-progress absolute inset-x-4 bottom-0 h-[2px] origin-left rounded-full bg-white/50" style={{ animationDuration: `${STEP_MS}ms` }} aria-hidden />}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
