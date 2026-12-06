"use client";
import { useTranslations } from "next-intl";
import { AlertTriangle, FlaskConical } from "lucide-react";
import Link from "next/link";
import { useSession, useTx } from "@/components/providers/app-providers";

export function ModeBanner() {
  const t = useTranslations("banner");
  const { config, actor, demoScope } = useSession();
  const tx = useTx();
  if (config.mode === "demo") {
    return (
      <div className="flex items-start gap-2 border-b border-warning/30 bg-warning-soft px-4 py-1.5 text-xs text-warning" role="status" data-demo-mark>
        <FlaskConical className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1">{t("demo")}</span>
        {actor && (demoScope === "buyer"
          ? <Link href="/for-buyers" className="shrink-0 font-semibold underline underline-offset-2" data-testid="demo-banner-start">{tx({ ko: "소개 화면", en: "Overview", ja: "紹介ページ" })}</Link>
          : <Link href="/login" className="shrink-0 font-semibold underline underline-offset-2" data-testid="demo-banner-start">{tx({ ko: "체험 시작 화면", en: "Demo start", ja: "体験の開始画面" })}</Link>)}
      </div>
    );
  }
  if (!config.liveReady) {
    return (
      <div className="flex items-start gap-2 border-b border-danger/30 bg-danger-soft px-4 py-2 text-xs text-danger" role="alert">
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>{t("liveMissing", { vars: config.missing.join(", ") })}</span>
      </div>
    );
  }
  return null;
}
