"use client";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { setLocaleCookie, useSession } from "@/components/providers/app-providers";
import type { UiLocale } from "@/i18n/locales";
import { cn } from "@/lib/utils";

const NAMES: Record<UiLocale, string> = { ko: "한국어", en: "EN", ja: "日本語" };

export function LocaleSwitch({ className }: { className?: string }) {
  const locale = useLocale();
  const router = useRouter();
  const { actor } = useSession();
  const set = (l: UiLocale) => { setLocaleCookie(l); router.refresh(); };
  // Japanese covers the buyer screens (and sign-in/landing); exporter and admin screens are Korean/English.
  const options: UiLocale[] = actor && actor.role !== "BUYER" ? ["ko", "en"] : ["ko", "en", "ja"];
  return (
    <div className={cn("inline-flex items-center gap-1 rounded-md border bg-card p-0.5 text-xs", className)} role="group" aria-label="Language">
      <Languages className="ml-1 hidden size-3.5 text-muted-foreground sm:block" aria-hidden />
      {options.map((l) => (
        <button key={l} type="button" lang={l} onClick={() => set(l)} aria-pressed={locale === l} className={cn("whitespace-nowrap rounded px-2 py-1 font-medium", locale === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}>
          {NAMES[l]}
        </button>
      ))}
    </div>
  );
}
