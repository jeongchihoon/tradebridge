/**
 * Central brand config. Change service name / logo / colors here only.
 * Colors mirror the Blue Gunmetal tokens in src/app/globals.css, for places that cannot read CSS variables (email).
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
  colors: {
    primary: "#46505D", primaryForeground: "#FFFFFF", accent: "#516A80", obsidian: "#343A42",
    text: "#232A33", textSecondary: "#535D6B", textMuted: "#65717E", background: "#F8FAFC", border: "#DFE5EB",
  },
} as const;
