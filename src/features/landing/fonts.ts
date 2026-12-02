import { Noto_Serif_KR } from "next/font/google";

/** Display serif for /buyer-meeting headings only. Self-hosted by next/font; not preloaded (body text uses system fonts). */
export const lpSerif = Noto_Serif_KR({
  weight: ["600"],
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-lp-serif-face",
});
