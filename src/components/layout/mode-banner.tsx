"use client";
import { useTranslations } from "next-intl";
import { AlertTriangle, FlaskConical } from "lucide-react";
import { useSession } from "@/components/providers/app-providers";

export function ModeBanner() {
  const t = useTranslations("banner");
  const { config } = useSession();
  if (config.mode === "demo") {
    return (
      <div className="flex items-start gap-2 border-b border-warning/30 bg-warning-soft px-4 py-1.5 text-xs text-warning" role="status" data-demo-mark>
        <FlaskConical className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>{t("demo")}</span>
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
