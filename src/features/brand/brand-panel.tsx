"use client";

import * as React from "react";
import { useTx } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";
import { SCENES, type SceneId } from "./scenes";
import { PanelVisual, Phrases, STAGE_W } from "./visuals";

/**
 * The right-hand brand panel on glossy blue gunmetal (user directives 2026-12-04, 12-05).
 * Like a billboard read in passing: a headline of about 7 words or fewer, ONE sentence of body at a comfortable
 * line length, and under it this step's photo stack: each new photo comes over the last one a step further right
 * (visuals.tsx).
 * On phones (noShot) only the words are shown.
 */
export function BrandPanel({ scene, className, children, compact, noShot }: { scene: SceneId; className?: string; children?: React.ReactNode; compact?: boolean; noShot?: boolean }) {
  const tx = useTx();
  const s = SCENES[scene];
  const visual = "visual" in s ? s.visual : undefined;
  const small = !!noShot;
  // Short panels (phones) are mostly words: the quiet header metal keeps every line on dark gunmetal.
  const material = small ? "surface-gunmetal-soft" : "surface-gunmetal";

  if (visual) {
    return (
      <div className={cn("on-dark flex h-full flex-col overflow-hidden", material, className)} data-testid="brand-panel" data-scene={scene} data-visual={visual}>
        <div className={cn("flex min-h-0 flex-1 flex-col", small ? "px-5 py-7 sm:px-8" : "px-10 py-9 xl:px-12 xl:py-10")}>
          <p className="text-[13px] font-medium text-silver">{tx(s.eyebrow)}</p>
          <h2 className={cn("mt-3 max-w-[16em] text-balance font-semibold leading-[1.25] tracking-[-0.02em] text-white", small ? "text-[22px]" : "text-[30px] xl:text-[34px]")}><Phrases text={tx(s.title)} /></h2>
          <p className={cn("mt-3 max-w-[30em] text-balance leading-[1.6] text-muted-foreground", small ? "text-[15px]" : "text-[17px]")}><Phrases text={tx(s.body)} /></p>
          {!small && (
            <figure className="mt-6 flex min-h-0 flex-1 flex-col">
              <Fit>
                <PanelVisual id={visual} />
              </Fit>
            </figure>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("on-dark flex h-full flex-col overflow-hidden", material, className)} data-testid="brand-panel" data-scene={scene}>
      <div className={cn("relative flex min-h-0 flex-1 flex-col", compact || small ? "px-5 py-8 sm:px-8" : "px-8 py-10 xl:px-12 xl:py-12")}>
        <p className="text-[13px] font-medium text-muted-foreground">{tx(s.eyebrow)}</p>
        <div className="mt-3">
          <h2 className={cn("text-balance font-semibold leading-[1.3] tracking-[-0.02em] text-white", compact || small ? "text-[20px]" : "text-[30px] xl:text-[34px]")}><Phrases text={tx(s.title)} /></h2>
          <p className={cn("max-w-[460px] text-balance leading-relaxed text-muted-foreground", compact || small ? "mt-2.5 text-[15px]" : "mt-4 text-[16px]")}><Phrases text={tx(s.body)} /></p>
          {children && <div className="mt-8">{children}</div>}
        </div>
      </div>
    </div>
  );
}

/** Smallest scale at which the photo words stay readable (13px text → about 9.5px). Below it, only words show. */
const MIN_SCALE = 0.72;

/**
 * Fits the example screen into the space left under the words: scales it down on short windows instead of cutting it,
 * and hides it when it would become too small to read.
 */
function Fit({ children }: { children: React.ReactNode }) {
  const box = React.useRef<HTMLDivElement>(null);
  const inner = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState(1);
  React.useLayoutEffect(() => {
    const b = box.current, i = inner.current;
    if (!b || !i) return;
    const update = () => {
      const w = i.offsetWidth, h = i.offsetHeight;
      if (!w || !h) return;
      setScale(Math.min(1, b.clientWidth / w, b.clientHeight / h));
    };
    const ro = new ResizeObserver(update);
    ro.observe(b); ro.observe(i);
    update();
    return () => ro.disconnect();
  }, []);
  const hidden = scale < MIN_SCALE;
  return (
    <div ref={box} className="relative min-h-0 flex-1">
      <div ref={inner} className={cn("absolute left-0 top-1/2 origin-left", hidden && "invisible")} style={{ width: STAGE_W, transform: `translateY(-50%) scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}
