"use client";

import * as React from "react";
import Image from "next/image";
import { useTx } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";
import { SCENES, type SceneId, type ShotId } from "./scenes";

/** Real screen captures exist in these languages; Japanese screens show the English capture. */
const shotSrc = (id: ShotId, lang: string) => `/images/product/${id}-${lang === "ko" ? "ko" : "en"}.jpg`;

/**
 * The right-hand brand panel: one message per screen on semi-gloss graphite.
 * Optional real program screen (demo data, labelled). Static — it never animates while the user types.
 * Text sits in the lower, darker part of the panel so the sheen never runs behind it.
 */
export function BrandPanel({ scene, className, children, compact, noShot }: { scene: SceneId; className?: string; children?: React.ReactNode; compact?: boolean; noShot?: boolean }) {
  const tx = useTx();
  const s = SCENES[scene];
  const lang = tx({ ko: "ko", en: "en", ja: "ja" });
  const shot = !noShot && "shot" in s ? s.shot : undefined;
  return (
    <div className={cn("on-dark surface-graphite flex h-full flex-col overflow-hidden", className)} data-testid="brand-panel" data-scene={scene}>
      <div className={cn("relative flex min-h-0 flex-1 flex-col", compact ? "px-5 py-8 sm:px-8" : "px-8 py-10 xl:px-12 xl:py-12")}>
        <p className="text-[13px] font-medium tracking-[0.02em] text-muted-foreground">{tx(s.eyebrow)}</p>
        {shot && (
          <figure className="mt-8 min-h-0 flex-1" aria-label={tx({ ko: "TradeBridge 실제 화면 (데모 데이터)", en: "A real TradeBridge screen (demo data)", ja: "TradeBridgeの実際の画面（デモデータ）" })}>
            <div className="relative h-full max-h-[400px] min-h-[180px] overflow-hidden rounded-[10px] bg-white shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.10)]">
              <Image src={shotSrc(shot, lang)} alt="" fill sizes="(min-width: 1024px) 40vw, 90vw" className="object-cover object-left-top" />
            </div>
            <figcaption className="mt-3 text-[12px] text-subtle-foreground">{tx({ ko: "실제 TradeBridge 화면 · 데모 데이터", en: "Actual TradeBridge screen · demo data", ja: "TradeBridgeの実際の画面・デモデータ" })}</figcaption>
          </figure>
        )}
        <div className={cn(compact ? "mt-3" : shot ? "mt-10" : "mt-auto pt-16")}>
          <h2 className={cn("whitespace-pre-line break-keep font-semibold leading-[1.2] tracking-[-0.025em] text-white", compact ? "text-[22px]" : "text-[32px] xl:text-[40px]")}>{tx(s.title)}</h2>
          <p className={cn("max-w-[440px] leading-relaxed text-muted-foreground", compact ? "mt-3 text-[15px]" : "mt-5 text-[16px]")}>{tx(s.body)}</p>
          {children && <div className="mt-8">{children}</div>}
        </div>
      </div>
    </div>
  );
}
