"use client";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { setLocaleCookie } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";

export function LocaleSwitch({ className }: { className?: string }) {
  const locale = useLocale();
  const router = useRouter();
  const set = (l: "ko" | "en") => { setLocaleCookie(l); router.refresh(); };
  return (
    <div className={cn("inline-flex items-center gap-1 rounded-md border bg-card p-0.5 text-xs", className)} role="group" aria-label="Language">
      <Languages className="ml-1 hidden size-3.5 text-muted-foreground sm:block" aria-hidden />
      {(["ko", "en"] as const).map((l) => (
        <button key={l} type="button" onClick={() => set(l)} aria-pressed={locale === l} className={cn("whitespace-nowrap rounded px-2 py-1 font-medium", locale === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}>
          {l === "ko" ? "한국어" : "EN"}
        </button>
      ))}
    </div>
  );
}
