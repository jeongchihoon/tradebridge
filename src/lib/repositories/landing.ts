/**
 * Storage for the landing page A/B validation (`lp_*` tables). Independent from the MVP repositories.
 * memory: DEMO mode and tests (process memory on the server). supabase: LIVE (src/lib/repositories/landing-supabase.ts).
 */
import type { LpAdVariant, LpEvent } from "@/config/landing";

export interface LpUtmFields {
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
}

export interface LpSessionRow extends LpUtmFields {
  id: string;
  visitorId: string;
  createdAt: string;
  lastSeenAt: string;
  adVariant: LpAdVariant;
  landingPath: string | null;
  referrerHost: string | null;
  device: "mobile" | "tablet" | "desktop" | null;
  fbclidPresent: boolean;
  isTest: boolean;
}

export interface LpEventRow {
  sessionId: string;
  event: LpEvent;
  ctaLocation: string | null;
  adVariant: LpAdVariant;
  isTest: boolean;
  createdAt: string;
}

export interface LpApplicationRow extends LpUtmFields {
  id: string;
  sessionId: string | null;
  visitorId: string | null;
  createdAt: string;
  companyName: string;
  contactName: string;
  jobTitle: string;
  workEmail: string;
  emailNormalized: string;
  companyKey: string;
  freeEmailDomain: boolean;
  exportStatus: string;
  targetCountries: string[];
  privacyConsent: true;
  privacyPolicyVersion: string;
  consentedAt: string;
  adVariant: LpAdVariant;
  firstAdVariant: LpAdVariant;
  crossExposed: boolean;
  isTest: boolean;
  isDuplicate: boolean;
  duplicateOf: string | null;
  status: "NEW";
  retainUntil: string;
}

export interface LpExistingApplication { id: string; createdAt: string; isDuplicate: boolean }

export interface LandingRepo {
  getSession(id: string): Promise<LpSessionRow | null>;
  /** Inserts the session; a concurrent insert with the same id is ignored. */
  insertSession(row: LpSessionRow): Promise<void>;
  touchSession(id: string, at: string): Promise<void>;
  insertEvent(row: LpEventRow): Promise<void>;
  /** All sessions of one browser, oldest first. */
  visitorSessions(visitorId: string): Promise<Pick<LpSessionRow, "adVariant" | "createdAt">[]>;
  /** Applications with the same normalized email OR the same normalized company name. */
  findApplications(match: { emailNormalized: string; companyKey: string }): Promise<LpExistingApplication[]>;
  insertApplication(row: LpApplicationRow): Promise<void>;
  /** Deletes applications past retain_until and sessions (with their events) created before `sessionsBefore`. */
  purgeExpired(now: string, sessionsBefore: string): Promise<{ applications: number; sessions: number }>;
}

export interface LandingMemoryData { sessions: LpSessionRow[]; events: LpEventRow[]; applications: LpApplicationRow[] }

export function createMemoryLandingRepo(data: LandingMemoryData = { sessions: [], events: [], applications: [] }): LandingRepo & { data: LandingMemoryData } {
  return {
    data,
    async getSession(id) { return data.sessions.find((s) => s.id === id) ?? null; },
    async insertSession(row) { if (!data.sessions.some((s) => s.id === row.id)) data.sessions.push({ ...row }); },
    async touchSession(id, at) { const s = data.sessions.find((x) => x.id === id); if (s) s.lastSeenAt = at; },
    async insertEvent(row) { data.events.push({ ...row }); },
    async visitorSessions(visitorId) {
      return data.sessions.filter((s) => s.visitorId === visitorId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((s) => ({ adVariant: s.adVariant, createdAt: s.createdAt }));
    },
    async findApplications({ emailNormalized, companyKey }) {
      return data.applications.filter((a) => a.emailNormalized === emailNormalized || a.companyKey === companyKey)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((a) => ({ id: a.id, createdAt: a.createdAt, isDuplicate: a.isDuplicate }));
    },
    async insertApplication(row) { data.applications.push({ ...row, targetCountries: [...row.targetCountries] }); },
    async purgeExpired(now, sessionsBefore) {
      const a0 = data.applications.length, s0 = data.sessions.length;
      data.applications = data.applications.filter((a) => a.retainUntil > now);
      const gone = new Set(data.sessions.filter((s) => s.createdAt < sessionsBefore).map((s) => s.id));
      data.sessions = data.sessions.filter((s) => !gone.has(s.id));
      data.events = data.events.filter((e) => !gone.has(e.sessionId));
      return { applications: a0 - data.applications.length, sessions: s0 - data.sessions.length };
    },
  };
}
