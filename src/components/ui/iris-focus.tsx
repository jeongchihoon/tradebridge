"use client";

/**
 * "Iris Focus" step transition (user directive 2026-12-03).
 * Exit ≈100ms: fade, scale 0.985, up 8px, blur 2px. Enter 280ms: fade, scale 0.975→1, 12px→0, blur 4px→0.
 * Going back reverses the vertical direction. Only the step body animates; the header, progress, save state
 * and bottom bar live outside this stage and stay mounted. Reduced motion: a short cross-fade only.
 */
import * as React from "react";
import { AnimatePresence, motion, usePresenceData, useReducedMotion, type Variants } from "motion/react";
import { EASE_IRIS } from "./fields";

const variants = (reduce: boolean): Variants => reduce
  ? { enter: { opacity: 0 }, center: { opacity: 1, transition: { duration: 0.12 } }, exit: { opacity: 0, transition: { duration: 0.08 } } }
  : {
    enter: (dir: number) => ({ opacity: 0, scale: 0.975, y: dir >= 0 ? 12 : -12, filter: "blur(4px)" }),
    // transitionEnd drops the filter so nothing inside stays on a blurred, composited layer.
    center: { opacity: 1, scale: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.29, ease: EASE_IRIS }, transitionEnd: { filter: "none" } },
    exit: (dir: number) => ({ opacity: 0, scale: 0.985, y: dir >= 0 ? -8 : 8, filter: "blur(2px)", transition: { duration: 0.1, ease: "easeIn" } }),
  };

function Pane({ children }: { children: React.ReactNode }) {
  const reduce = !!useReducedMotion();
  const dir = (usePresenceData() as number | undefined) ?? 1;
  return (
    <motion.div custom={dir} variants={variants(reduce)} initial="enter" animate="center" exit="exit" style={{ transformOrigin: "50% 0%" }}>
      {children}
    </motion.div>
  );
}

export function IrisStage({ stepKey, direction, children, onEntered }: { stepKey: string | number; direction: 1 | -1; children: React.ReactNode; onEntered?: () => void }) {
  return (
    <AnimatePresence mode="wait" initial={false} custom={direction} onExitComplete={onEntered}>
      <Pane key={stepKey}>{children}</Pane>
    </AnimatePresence>
  );
}

/** Progress fill that animates its width as a transform (no layout work). */
export function ProgressFill({ value, className }: { value: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} style={{ originX: 0 }} initial={false} animate={{ scaleX: Math.max(0, Math.min(1, value)) }}
      transition={reduce ? { duration: 0 } : { duration: 0.5, ease: EASE_IRIS }} />
  );
}
