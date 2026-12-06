"use client";
/**
 * Browser side of the landing A/B measurement. First-party only: random IDs (no personal data), the UTM
 * parameters of the landing URL, and four funnel events. Meta Pixel is separate (meta-pixel.tsx) and opt-in.
 */
import type { LpCtaLocation, LpEngagedMark, LpEvent, LpSection } from "@/config/landing";
import type { LpContext, LpUtm } from "@/lib/validation/landing";

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
const memory = new Map<string, string>();

function store(kind: "local" | "session") {
  try { const s = kind === "local" ? window.localStorage : window.sessionStorage; s.getItem("_"); return s; } catch { return null; }
}
function read(kind: "local" | "session", key: string) { return store(kind)?.getItem(key) ?? memory.get(`${kind}:${key}`) ?? null; }
function write(kind: "local" | "session", key: string, value: string) {
  memory.set(`${kind}:${key}`, value);
  try { store(kind)?.setItem(key, value); } catch { /* storage full or blocked: memory copy is enough for this visit */ }
}
function remove(kind: "local" | "session", key: string) { memory.delete(`${kind}:${key}`); try { store(kind)?.removeItem(key); } catch { /* ignore */ } }

const uuid = () => globalThis.crypto.randomUUID();

let cached: LpContext | null = null;

/** Session = this tab's visit (sessionStorage). Visitor = this browser (localStorage), for cross-ad exposure only. */
export function landingContext(): LpContext {
  if (cached) return cached;
  const url = new URL(window.location.href);
  const q = url.searchParams;

  const visitorId = read("local", "lp_vid") ?? uuid();
  write("local", "lp_vid", visitorId);
  const sessionId = read("session", "lp_sid") ?? uuid();
  write("session", "lp_sid", sessionId);

  // UTMs of the URL the visit started with; kept for the rest of the visit (e.g. after opening the privacy page).
  const fromUrl: LpUtm = {};
  for (const k of UTM_KEYS) { const v = q.get(k); if (v) fromUrl[k] = v.slice(0, 200); }
  let utm: LpUtm = fromUrl;
  const saved = read("session", "lp_utm");
  if (saved) { try { utm = JSON.parse(saved) as LpUtm; } catch { utm = fromUrl; } }
  else write("session", "lp_utm", JSON.stringify(fromUrl));

  if (q.get("lp_test") === "1") write("session", "lp_test", "1");
  if (q.get("lp_test") === "0") remove("session", "lp_test");
  if (q.has("fbclid")) write("session", "lp_fbclid", "1");

  const w = window.innerWidth;
  cached = {
    sessionId, visitorId, utm,
    path: url.pathname,
    referrer: document.referrer ? document.referrer.slice(0, 2000) : undefined,
    device: w < 768 ? "mobile" : w < 1024 ? "tablet" : "desktop",
    fbclid: read("session", "lp_fbclid") === "1",
    testFlag: read("session", "lp_test") === "1",
  };
  return cached;
}

export function trackLanding(event: Exclude<LpEvent, "application_submitted">, ctaLocation?: LpCtaLocation, detail?: LpSection | LpEngagedMark) {
  try {
    const body = JSON.stringify({ ...landingContext(), event, ctaLocation, detail });
    void fetch("/api/landing/event", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch { /* measurement must never break the page */ }
}

/** Opt-in state for the Meta Pixel. Versioned so a changed notice asks again. */
const CONSENT_KEY = "lp_pixel_consent";
const CONSENT_VERSION = "1";
export type PixelConsent = "granted" | "denied" | null;
export function readPixelConsent(): PixelConsent {
  const v = read("local", CONSENT_KEY);
  if (!v) return null;
  const [ver, state] = v.split(":");
  return ver === CONSENT_VERSION && (state === "granted" || state === "denied") ? state : null;
}
export function writePixelConsent(state: "granted" | "denied") { write("local", CONSENT_KEY, `${CONSENT_VERSION}:${state}`); }
