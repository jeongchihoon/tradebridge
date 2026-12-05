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
    primary: "#252525", primaryForeground: "#F5F5F5", accent: "#424242", obsidian: "#181818", surface: "#F5F5F5",
    text: "#181818", textSecondary: "#424242", textMuted: "#595959", background: "#E8E8E8", border: "#D6D6D6",
  },
} as const;
