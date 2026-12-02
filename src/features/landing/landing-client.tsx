"use client";
import * as React from "react";
import { ArrowRight } from "lucide-react";
import { LP_CTA_LOCATIONS, type LpCtaLocation } from "@/config/landing";
import { MetaPixelConsent } from "./meta-pixel";
import { landingContext, trackLanding } from "./tracking";

/**
 * Page-level behavior for /buyer-meeting:
 *  - one page_view per load (the server fixes the session's ad arm from its UTMs)
 *  - cta_click for any element with data-lp-cta="<location>"
 *  - a sticky apply button on phones, hidden while the hero CTA or the form is on screen
 *  - the Meta Pixel notice when a Pixel ID is configured
 */
/** One page_view per page load, also under React StrictMode (effects run twice in development). */
let pageViewSent = false;

export function LandingClient({ pixelId }: { pixelId: string }) {
  const [barVisible, setBarVisible] = React.useState(false);
  const [consentOpen, setConsentOpen] = React.useState(false);

  React.useEffect(() => {
    landingContext();
    if (!pageViewSent) { pageViewSent = true; trackLanding("page_view"); }
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-lp-cta]");
      const loc = el?.dataset.lpCta as LpCtaLocation | undefined;
      if (loc && (LP_CTA_LOCATIONS as readonly string[]).includes(loc)) trackLanding("cta_click", loc);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  React.useEffect(() => {
    const hero = document.getElementById("hero-cta");
    const form = document.getElementById("apply");
    if (!hero || !form || typeof IntersectionObserver === "undefined") return;
    const seen = new Map<Element, boolean>();
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) seen.set(en.target, en.isIntersecting);
      const heroAbove = hero.getBoundingClientRect().bottom < 0;
      setBarVisible(heroAbove && !seen.get(form));
    });
    io.observe(hero);
    io.observe(form);
    return () => io.disconnect();
  }, []);

  const onConsent = React.useCallback((open: boolean) => setConsentOpen(open), []);

  return (
    <>
      <div
        aria-hidden={!barVisible || consentOpen}
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-lp-line bg-lp-paper/95 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 backdrop-blur transition-transform duration-200 md:hidden ${barVisible && !consentOpen ? "translate-y-0" : "pointer-events-none translate-y-full"}`}
      >
        <a
          href="#apply"
          data-lp-cta="mobile_bar"
          tabIndex={barVisible && !consentOpen ? 0 : -1}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-lp-navy text-[16px] font-semibold text-white"
        >
          사전 이용 신청<ArrowRight className="size-4" aria-hidden />
        </a>
      </div>
      {pixelId && <MetaPixelConsent pixelId={pixelId} onDecided={onConsent} />}
    </>
  );
}
