import type { Metadata } from "next";
import { Manrope, Noto_Sans_JP, Noto_Sans_KR } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { brand } from "@/config/brand";
import { getPublicConfig } from "@/config/env";
import { AppProviders } from "@/components/providers/app-providers";
import "./globals.css";
import "./tb-display-kr.css";

const noto = Noto_Sans_KR({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-noto-kr", display: "swap", preload: false });
// Fallback for Japanese screens on devices without a Japanese system font. Only downloaded when used.
const notoJp = Noto_Sans_JP({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-noto-jp", display: "swap", preload: false });
// Heading face for Latin, Vietnamese, Cyrillic and Greek (typography system 2026-12-06, SIL OFL 1.1, self-hosted by
// next/font with unicode-range slices). Korean headings use TB Display KR (SUIT, ./tb-display-kr.css); Japanese
// headings keep Pretendard JP. No Arial-based fallback face: it would supply glyphs Manrope lacks in another design;
// the stack falls through to the Korean/Japanese faces and Pretendard instead.
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap", adjustFontFallback: false });

export const metadata: Metadata = {
  title: { default: brand.name, template: `%s · ${brand.name}` },
  description: brand.tagline.en,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const config = getPublicConfig();
  return (
    <html lang={locale} className={`${noto.variable} ${notoJp.variable} ${manrope.variable}`}>
      <head>
        {/* Body and interface: Pretendard / Pretendard JP (SIL Open Font License 1.1), split by unicode range: only the
            glyphs a page uses are downloaded. Japanese glyphs load only on Japanese screens. */}
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
        {locale === "ja" && <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-jp-dynamic-subset.min.css" />}
      </head>
      <body className="min-h-dvh antialiased">
        <NextIntlClientProvider>
          <AppProviders config={config}>{children}</AppProviders>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
