"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";
import { AUTH_MESSAGES, classifyAuthError, type AuthIssue } from "./auth-errors";

/** Inline message under an auth heading. Errors are announced (role="alert"); success/info politely. */
export function AuthNotice({ tone, children, action, testId }: { tone: "danger" | "success" | "info"; children: React.ReactNode; action?: React.ReactNode; testId?: string }) {
  const Icon = tone === "danger" ? AlertCircle : tone === "success" ? CheckCircle2 : Info;
  return (
    <div role={tone === "danger" ? "alert" : "status"} data-testid={testId}
      className={cn("flex gap-3 rounded-[10px] border px-4 py-3.5 text-[15px] leading-relaxed",
        tone === "danger" && "border-danger/30 bg-danger-soft text-danger",
        tone === "success" && "border-success/30 bg-success-soft text-success",
        tone === "info" && "border-border bg-muted text-foreground")}>
      <Icon className="mt-0.5 size-[18px] shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p>{children}</p>
        {action && <div className="mt-2.5">{action}</div>}
      </div>
    </div>
  );
}

/** Plain-language text for any auth error (never Supabase's raw message). */
export function useAuthMessage() {
  const tx = useTx();
  return React.useCallback((issue: AuthIssue) => tx(AUTH_MESSAGES[issue]), [tx]);
}

export const toIssue = classifyAuthError;

/** Countdown after sending an email (resend is locked until it reaches 0). */
export function useCooldown() {
  const [left, setLeft] = React.useState(0);
  React.useEffect(() => {
    if (left <= 0) return;
    const t = window.setTimeout(() => setLeft((v) => v - 1), 1000);
    return () => window.clearTimeout(t);
  }, [left]);
  return { left, start: (s: number) => setLeft(s) };
}
