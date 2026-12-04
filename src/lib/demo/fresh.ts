/**
 * DEMO "start from scratch" personas. These two accounts are NOT in the seed (so persona pickers and
 * seed IDs stay unchanged). Starting one clears whatever that persona made last time — its company or
 * buyer profile, products, meetings, saved partners and setup progress — and recreates the bare account,
 * which the app then routes into the step-by-step setup (no company/buyer linked yet).
 * Pure function over a snapshot so it is unit-tested (tests/demo-fresh.test.ts). Never used in LIVE.
 */
import type { DataSnapshot } from "@/lib/repositories/memory";
import { did } from "./seed";

export const FRESH_PERSONAS = {
  EXPORTER: did(7, 900),
  BUYER: did(7, 901),
} as const;

export type FreshRole = keyof typeof FRESH_PERSONAS;

export function isFreshPersona(profileId: string): boolean {
  return profileId === FRESH_PERSONAS.EXPORTER || profileId === FRESH_PERSONAS.BUYER;
}

export function resetFreshPersona(data: DataSnapshot, role: FreshRole, now: Date): DataSnapshot {
  const id = FRESH_PERSONAS[role];
  const prev = data.profiles.find((p) => p.id === id);
  const companyId = prev?.companyId;
  const buyerId = prev?.buyerId;
  const meetingIds = new Set(data.meetings.filter((m) => (companyId && m.companyId === companyId) || (buyerId && m.buyerId === buyerId)).map((m) => m.id));
  const byMeeting = <T extends { meetingId: string }>(rows: T[]) => rows.filter((r) => !meetingIds.has(r.meetingId));
  const owned = (row: { companyId?: string | null; buyerId?: string | null }) => (!!companyId && row.companyId === companyId) || (!!buyerId && row.buyerId === buyerId);
  const ts = now.toISOString();
  const profile = role === "EXPORTER"
    ? { id, email: "new-seller@demo.example", fullName: "새 기업 담당자 (체험)", role, locale: "ko" as const, timezone: "Asia/Seoul", createdAt: ts, updatedAt: ts }
    : { id, email: "new-buyer@demo.example", fullName: "New buyer (demo)", role, locale: "en" as const, timezone: "Asia/Singapore", createdAt: ts, updatedAt: ts };
  return {
    ...data,
    profiles: [...data.profiles.filter((p) => p.id !== id), profile],
    companies: data.companies.filter((c) => c.id !== companyId),
    buyers: data.buyers.filter((b) => b.id !== buyerId),
    products: data.products.filter((p) => !companyId || p.companyId !== companyId),
    buyer_demands: data.buyer_demands.filter((d) => !buyerId || d.buyerId !== buyerId),
    matches: data.matches.filter((m) => !owned(m)),
    meetings: data.meetings.filter((m) => !meetingIds.has(m.id)),
    meeting_messages: byMeeting(data.meeting_messages),
    meeting_consents: byMeeting(data.meeting_consents),
    meeting_summaries: byMeeting(data.meeting_summaries),
    transcripts: byMeeting(data.transcripts),
    deals: data.deals.filter((d) => !owned(d)),
    saved_partners: data.saved_partners.filter((s) => s.userId !== id),
    onboarding_progress: data.onboarding_progress.filter((o) => o.id !== id),
    business_identities: (data.business_identities ?? []).filter((x) => x.id !== companyId && x.id !== buyerId),
    verification_records: (data.verification_records ?? []).filter((r) => r.subjectId !== companyId && r.subjectId !== buyerId),
    verification_challenges: (data.verification_challenges ?? []).filter((c) => c.userId !== id),
    notifications: data.notifications.filter((n) => !((companyId && n.recipientId === companyId) || (buyerId && n.recipientId === buyerId))),
  };
}
