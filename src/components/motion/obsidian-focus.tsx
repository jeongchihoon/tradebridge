"use client";

/**
 * OBSIDIAN FOCUS — TradeBridge's signature step transition (user directive 2026-12-03).
 *
 * Leaving content: opacity 1→0, scale 1→0.985, y 0→-6px, blur 0→2px in 110ms.
 * Arriving content: opacity 0→1, scale 0.97→1, y 12px→0, blur 4px→0 in 280ms, ease (0.22, 1, 0.36, 1),
 * so the next step seems to come forward out of depth and sharpen. Going back mirrors the vertical motion.
 *
 * Only the step body animates. The black header, wordmark, progress, save state, background and bottom bar
 * live outside the stage and stay mounted. The blur is applied to the step body only and dropped when it
 * settles, so nothing stays on a blurred layer. Reduced motion: a short cross-fade, no scale/move/blur.
 */
import * as React from "react";
import { AnimatePresence, motion, usePresenceData, useReducedMotion, type Variants } from "motion/react";
import { EASE_OBSIDIAN, MOTION } from "./tokens";

const variants = (reduce: boolean): Variants => reduce
  ? { enter: { opacity: 0 }, center: { opacity: 1, transition: { duration: 0.12 } }, exit: { opacity: 0, transition: { duration: 0.08 } } }
  : {
    enter: (dir: number) => ({ opacity: 0, scale: 0.97, y: dir >= 0 ? 12 : -12, filter: "blur(4px)" }),
    center: { opacity: 1, scale: 1, y: 0, filter: "blur(0px)", transition: { duration: MOTION.focusEnter, ease: EASE_OBSIDIAN }, transitionEnd: { filter: "none" } },
    exit: (dir: number) => ({ opacity: 0, scale: 0.985, y: dir >= 0 ? -6 : 6, filter: "blur(2px)", transition: { duration: MOTION.focusExit, ease: [0.4, 0, 1, 1] } }),
  };

function Pane({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduce = !!useReducedMotion();
  const dir = (usePresenceData() as number | undefined) ?? 1;
  return (
    <motion.div data-obsidian-focus custom={dir} variants={variants(reduce)} initial="enter" animate="center" exit="exit" className={className} style={{ transformOrigin: "50% 0%" }}>
      {children}
    </motion.div>
  );
}

/** Wrap the part of a step that changes. `stepKey` change = transition; `direction` 1 forward, -1 back. */
export function ObsidianFocus({ stepKey, direction, children, onEntered, className }: { stepKey: string | number; direction: 1 | -1; children: React.ReactNode; onEntered?: () => void; className?: string }) {
  return (
    <AnimatePresence mode="wait" initial={false} custom={direction} onExitComplete={onEntered}>
      <Pane key={stepKey} className={className}>{children}</Pane>
    </AnimatePresence>
  );
}

/** Progress fill that animates as a transform (no layout work). */
export function ProgressFill({ value, className }: { value: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} style={{ originX: 0 }} initial={false} animate={{ scaleX: Math.max(0, Math.min(1, value)) }}
      transition={reduce ? { duration: 0 } : { duration: MOTION.progress, ease: EASE_OBSIDIAN }} />
  );
}
