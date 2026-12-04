"use client";

import * as React from "react";
import Image from "next/image";
import { useTx } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";
import { SCENES, type FocusId, type SceneId, type ShotId } from "./scenes";

/** Real screen captures exist in these languages; Japanese screens show the English capture. */
const shotSrc = (id: ShotId, lang: string) => `/images/product/${id}-${lang === "ko" ? "ko" : "en"}.jpg`;
/** Close-up crops captured at 1.5x device scale; sizes are the image pixels. */
const FOCUS_SIZE: Record<FocusId, [number, number]> = { brand: [516, 698], products: [768, 551], buyer: [768, 767], captions: [599, 822] };

/**
 * The right-hand brand panel on semi-gloss graphite.
 * Setup screens show one still billboard per step (user directive 2026-12-04): what the step's input turns into,
 * as a short headline, one sentence and a sharp close-up of the real screen (demo data, labelled).
 * Other screens show one plain statement. No slogans, no forced line breaks.
 */
export function BrandPanel({ scene, className, children, compact, noShot }: { scene: SceneId; className?: string; children?: React.ReactNode; compact?: boolean; noShot?: boolean }) {
  const tx = useTx();
  const s = SCENES[scene];
  const lang = tx({ ko: "ko", en: "en", ja: "ja" });
  if ("focus" in s && s.focus) return <Billboard scene={scene} focus={s.focus} className={className} image={!noShot} />;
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

/**
 * A still, billboard-like panel for one setup step. Sized from outdoor-ad and readability guidance:
 * a headline of about 7 words or fewer that reads in roughly 5 seconds, one body sentence kept to a comfortable
 * line length (about 50-75 Latin characters), and one picture. Nothing moves, so it never pulls attention from the form.
 */
function Billboard({ scene, focus, className, image }: { scene: SceneId; focus: FocusId; className?: string; image: boolean }) {
  const tx = useTx();
  const s = SCENES[scene];
  const lang = tx({ ko: "ko", en: "en", ja: "ja" });
  const [w, h] = FOCUS_SIZE[focus];
  return (
    <div className={cn("on-dark surface-graphite flex h-full flex-col overflow-hidden", className)} data-testid="brand-panel" data-scene={scene} data-focus={focus}>
      <div className={cn("flex min-h-0 flex-1 flex-col", image ? "px-10 py-10 xl:px-14 xl:py-12" : "px-5 py-7 sm:px-8")}>
        <p className="text-[13px] font-medium text-silver">{tx(s.eyebrow)}</p>
        <h2 className={cn("mt-3 max-w-[15em] text-balance font-semibold leading-[1.25] tracking-[-0.02em] text-white", image ? "text-[30px] xl:text-[34px]" : "text-[22px]")}>{tx(s.title)}</h2>
        <p className={cn("mt-3 max-w-[32em] text-pretty leading-[1.6] text-muted-foreground", image ? "text-[17px]" : "text-[15px]")}>{tx(s.body)}</p>
        {image && (
          <figure className="mt-9 flex min-h-0 flex-1 flex-col" aria-label={tx({ ko: "TradeBridge 실제 화면 (데모 데이터)", en: "A real TradeBridge screen (demo data)", ja: "TradeBridgeの実際の画面（デモデータ）" })}>
            <figcaption className="mb-3 text-[12px] text-subtle-foreground">{tx({ ko: "실제 TradeBridge 화면 · 데모 데이터", en: "Actual TradeBridge screen · demo data", ja: "TradeBridgeの実際の画面・デモデータ" })}</figcaption>
            <div className="flex min-h-0 flex-1 items-start">
              <Image src={`/images/product/focus-${focus}-${lang === "ko" ? "ko" : "en"}.jpg`} alt="" width={w} height={h} priority sizes="(min-width: 1024px) 520px, 1px"
                className="h-auto max-h-full w-auto max-w-full rounded-[12px] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.10)]"
                style={{ maxWidth: `min(100%, ${Math.round((w / 1.5) * 1.3)}px)` }} />
            </div>
          </figure>
        )}
      </div>
    </div>
  );
}
