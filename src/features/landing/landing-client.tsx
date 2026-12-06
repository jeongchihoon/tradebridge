"use client";
import * as React from "react";
import { ArrowRight } from "lucide-react";
import { LP_CTA_LOCATIONS, LP_ENGAGED_MARKS, LP_SECTIONS, type LpCtaLocation } from "@/config/landing";
import { MetaPixelConsent } from "./meta-pixel";
import { landingContext, trackLanding } from "./tracking";

/**
 * Page-level behavior for /buyer-meeting:
 *  - one page_view per load (the server fixes the session's ad arm from its UTMs)
 *  - cta_click for any element with data-lp-cta="<location>"
 *  - a sticky apply button on phones, hidden while the hero CTA or the form is on screen
 *  - section_view once per section that reaches the screen, and engaged at 10/30/60 s of visible time,
 *    so the funnel shows where visitors stop reading (no personal data, same endpoint as the other events)
 *  - the Meta Pixel notice when a Pixel ID is configured
 */
/** One page_view per page load, also under React StrictMode (effects run twice in development). */
let pageViewSent = false;
/** Same for section_view and engaged: each section and time mark is sent at most once per page load. */
const sectionsSent = new Set<string>();
const marksSent = new Set<string>();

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
    // Section reach: a section counts once a quarter of it (or 40% of the screen) is visible.
    const seen = sectionsSent;
    const sections = LP_SECTIONS.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && sections.length) {
      io = new IntersectionObserver((entries) => {
        for (const en of entries) {
          const id = en.target.id as (typeof LP_SECTIONS)[number];
          const enough = en.intersectionRatio >= 0.25 || en.intersectionRect.height >= window.innerHeight * 0.4;
          if (en.isIntersecting && enough && !seen.has(id)) { seen.add(id); trackLanding("section_view", undefined, id); io?.unobserve(en.target); }
        }
      }, { threshold: [0, 0.25, 0.5] });
      for (const el of sections) io.observe(el);
    }

    // Visible time: counts only while the tab is in front, so a tab left open in the background does not inflate it.
    const marks = LP_ENGAGED_MARKS.map((m) => ({ m, ms: Number.parseInt(m, 10) * 1000 }));
    let visibleMs = 0, last = document.visibilityState === "visible" ? performance.now() : null, next = 0;
    const tick = () => {
      if (last !== null) { const t = performance.now(); visibleMs += t - last; last = t; }
      while (next < marks.length && visibleMs >= marks[next].ms) {
        if (!marksSent.has(marks[next].m)) { marksSent.add(marks[next].m); trackLanding("engaged", undefined, marks[next].m); }
        next++;
      }
      if (next >= marks.length) window.clearInterval(timer);
    };
    const onVisibility = () => { tick(); last = document.visibilityState === "visible" ? performance.now() : null; };
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", onVisibility);
    return () => { io?.disconnect(); window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisibility); };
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
