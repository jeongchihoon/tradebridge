"use client";
/**
 * Meta Pixel, strictly opt-in. Nothing is loaded unless (1) NEXT_PUBLIC_META_PIXEL_ID is configured and
 * (2) the visitor accepts the notice. No personal data is sent: only PageView and Lead (with the application id
 * as event id), never names, emails or form values.
 */
import * as React from "react";
import Link from "next/link";
import { useMounted } from "@/components/providers/app-providers";
import { readPixelConsent, writePixelConsent, type PixelConsent } from "./tracking";

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };
declare global { interface Window { fbq?: Fbq; _fbq?: Fbq } }

let loadedFor = "";

function loadPixel(pixelId: string) {
  if (loadedFor === pixelId || typeof window === "undefined") return;
  loadedFor = pixelId;
  if (!window.fbq) {
    const q: unknown[] = [];
    const fbq: Fbq = (...args: unknown[]) => { if (fbq.callMethod) fbq.callMethod(...args); else q.push(args); };
    fbq.queue = q; fbq.push = fbq; fbq.loaded = true; fbq.version = "2.0";
    window.fbq = fbq; window._fbq = fbq;
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(s);
  }
  window.fbq("init", pixelId);
  window.fbq("track", "PageView");
}

/** Conversion signal for ad optimization. Called after the server stored the application. */
export function pixelLead(applicationId: string) {
  if (loadedFor && window.fbq) window.fbq("track", "Lead", {}, { eventID: applicationId });
}

export function MetaPixelConsent({ pixelId, onDecided }: { pixelId: string; onDecided?: (open: boolean) => void }) {
  const mounted = useMounted();
  const [decided, setDecided] = React.useState<PixelConsent>(null);
  const consent: PixelConsent | "unknown" = decided ?? (mounted ? readPixelConsent() : "unknown");

  React.useEffect(() => { if (consent === "granted") loadPixel(pixelId); }, [consent, pixelId]);
  React.useEffect(() => { onDecided?.(consent === null); }, [consent, onDecided]);

  if (consent !== null) return null;
  const decide = (state: "granted" | "denied") => {
    writePixelConsent(state);
    setDecided(state);
  };
  return (
    <div role="region" aria-label="광고 성과 측정 동의" className="fixed inset-x-0 bottom-0 z-50 border-t border-lp-line bg-lp-paper/97 shadow-[0_-12px_40px_-20px_rgba(14,27,47,0.35)] backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[14px] leading-relaxed text-lp-ink">
          광고 성과를 측정하기 위해 Meta 픽셀을 사용해도 될까요? 동의하지 않아도 모든 기능을 그대로 이용할 수 있습니다.{" "}
          <Link href="/buyer-meeting/privacy#pixel" className="font-medium text-lp-gold-ink underline underline-offset-4">자세히 보기</Link>
        </p>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => decide("denied")} className="h-10 flex-1 rounded-full border border-lp-line bg-transparent px-5 text-[14px] font-medium text-lp-ink hover:bg-lp-sand sm:flex-none">거부</button>
          <button type="button" onClick={() => decide("granted")} className="h-10 flex-1 rounded-full bg-lp-navy px-5 text-[14px] font-medium text-white hover:bg-lp-navy-2 sm:flex-none">동의</button>
        </div>
      </div>
    </div>
  );
}

/** Lets a visitor change their Pixel choice from the privacy page. */
export function PixelConsentReset() {
  const mounted = useMounted();
  const [state, setState] = React.useState<PixelConsent | undefined>(undefined);
  const current = state !== undefined ? state : mounted ? readPixelConsent() : null;
  const label = current === "granted" ? "동의함" : current === "denied" ? "거부함" : "선택 안 함";
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-lp-line bg-white px-4 py-3 text-[15px]">
      <span>현재 이 브라우저의 선택: <strong className="font-semibold">{label}</strong></span>
      {current === "granted" && (
        <button type="button" onClick={() => { writePixelConsent("denied"); setState("denied"); window.location.reload(); }} className="h-9 rounded-full border border-lp-line px-4 text-[14px] font-medium hover:bg-lp-sand">
          동의 철회
        </button>
      )}
    </div>
  );
}
