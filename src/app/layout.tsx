import type { Metadata } from "next";
import { Inter, Noto_Sans_KR } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { brand } from "@/config/brand";
import { getPublicConfig } from "@/config/env";
import { AppProviders } from "@/components/providers/app-providers";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const noto = Noto_Sans_KR({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-noto-kr", display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: brand.name, template: `%s · ${brand.name}` },
  description: brand.tagline.en,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const config = getPublicConfig();
  return (
    <html lang={locale} className={`${inter.variable} ${noto.variable}`}>
      <body className="min-h-dvh antialiased">
        <NextIntlClientProvider>
          <AppProviders config={config}>{children}</AppProviders>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
