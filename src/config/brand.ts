/**
 * Central brand config. Change service name / logo / colors here only.
 * Colors are mirrored as CSS variables in src/app/globals.css (--brand-*).
 */
export const brand = {
  name: "TradeBridge",
  tagline: {
    ko: "K-뷰티 브랜드와 해외 바이어를 잇는 수출 상담 플랫폼",
    en: "The export meeting platform connecting K-beauty brands with global buyers",
  },
  /** Path in /public. Replace with a real logo file when ready. */
  logo: "/logo.svg",
  supportEmail: "support@example.com",
  colors: { primary: "#111111", primaryForeground: "#ffffff", accent: "#5c5c5c", obsidian: "#080808" },
} as const;
