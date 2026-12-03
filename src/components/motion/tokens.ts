/**
 * Motion tokens — the one place for TradeBridge timing and easing (OBSIDIAN, user directive 2026-12-03).
 * Mirrors --ease-obsidian in globals.css. Animate transform/opacity (and a short, small blur only in Obsidian Focus).
 */
export const EASE_OBSIDIAN = [0.22, 1, 0.36, 1] as const;

export const MOTION = {
  /** Obsidian Focus: the step body leaves quickly, the next one comes forward from depth. Total ≈ 390ms. */
  focusExit: 0.11,
  focusEnter: 0.28,
  /** Popovers and dropdowns grow from their trigger. */
  popover: 0.16,
  /** Selection, chips, small state changes. */
  quick: 0.16,
  /** Progress fill. */
  progress: 0.45,
} as const;
