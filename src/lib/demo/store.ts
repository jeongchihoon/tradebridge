"use client";
/**
 * DEMO persistence: the whole demo dataset lives in localStorage so changes survive reloads
 * and are shared across tabs of the same browser (role switching in multiple tabs).
 */
import { AppError } from "@/lib/errors";
import type { DataSnapshot, SnapshotStore } from "@/lib/repositories/memory";
import { createSeed } from "./seed";

export const DEMO_DATA_KEY = "tradebridge.demo.data.v1";
export const DEMO_SESSION_KEY = "tradebridge.demo.session.v1";
export const DEMO_SESSION_EVENT = "tradebridge:demo-session";

let cache: DataSnapshot | null = null;

/**
 * Saved demo data from before company verification existed: add the seeded registration details and
 * verification results (by id, without touching anything the visitor created), so seeded accounts can still send requests.
 */
export function upgradeSnapshot(data: DataSnapshot): DataSnapshot {
  if (Array.isArray(data.business_identities)) return data;
  const seed = createSeed(new Date());
  const have = new Set((data.verification_records ?? []).map((r) => r.id));
  return {
    ...data,
    business_identities: seed.business_identities,
    verification_challenges: [],
    verification_records: [...(data.verification_records ?? []), ...seed.verification_records.filter((r) => !have.has(r.id))],
  };
}

function load(): DataSnapshot {
  if (cache) return cache;
  const raw = window.localStorage.getItem(DEMO_DATA_KEY);
  if (raw) {
    try { cache = upgradeSnapshot(JSON.parse(raw) as DataSnapshot); return cache; } catch { /* corrupted → reseed */ }
  }
  cache = createSeed(new Date());
  window.localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(cache));
  return cache;
}

export const localSnapshotStore: SnapshotStore = {
  read: () => load(),
  write: (data) => {
    try {
      window.localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(data));
      cache = data;
    } catch {
      throw new AppError("VALIDATION", "Browser storage is full. Remove large images or reset demo data.");
    }
  },
};

/** Invalidate the in-memory cache when another tab writes. */
export function onExternalDemoChange(cb: () => void) {
  const h = (e: StorageEvent) => {
    if (e.key === DEMO_DATA_KEY) { cache = null; cb(); }
    if (e.key === DEMO_SESSION_KEY) cb();
  };
  window.addEventListener("storage", h);
  return () => window.removeEventListener("storage", h);
}

export function resetDemoData() {
  cache = createSeed(new Date());
  window.localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(cache));
  window.dispatchEvent(new Event(DEMO_SESSION_EVENT));
}

/**
 * "buyer": entered from the buyer-only demo page (/for-buyers). The demo then hides the brand side
 * (role switching, brand demo entries) and sends the visitor back to /for-buyers instead of the public home.
 */
export type DemoScope = "buyer";

/** Demo session is per-tab (sessionStorage) so two tabs can act as different roles. */
export function getDemoSession(): { profileId: string; scope?: DemoScope } | null {
  try {
    const raw = window.sessionStorage.getItem(DEMO_SESSION_KEY) ?? window.localStorage.getItem(DEMO_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
export function setDemoSession(profileId: string | null, scope?: DemoScope) {
  if (profileId) {
    const v = JSON.stringify(scope ? { profileId, scope } : { profileId });
    window.sessionStorage.setItem(DEMO_SESSION_KEY, v);
    window.localStorage.setItem(DEMO_SESSION_KEY, v);
  } else {
    window.sessionStorage.removeItem(DEMO_SESSION_KEY);
    window.localStorage.removeItem(DEMO_SESSION_KEY);
  }
  window.dispatchEvent(new Event(DEMO_SESSION_EVENT));
}

/** Subscribe to demo session changes (this tab or others). For useSyncExternalStore. */
export function subscribeDemoSession(cb: () => void) {
  window.addEventListener(DEMO_SESSION_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(DEMO_SESSION_EVENT, cb); window.removeEventListener("storage", cb); };
}
