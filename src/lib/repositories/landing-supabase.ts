import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";
import type { LandingRepo, LpApplicationRow, LpSessionRow } from "./landing";

/** LIVE storage for the landing validation. Uses the service-role client: the tables have no write policies. */
export function createSupabaseLandingRepo(sb: SupabaseClient): LandingRepo {
  const fail = (op: string, error: { code?: string; message?: string } | null) => {
    if (error) throw new AppError("INTERNAL", `landing ${op} failed${error.code ? ` (${error.code})` : ""}`);
  };
  const toSession = (r: Record<string, unknown>): LpSessionRow => ({
    id: r.id as string, visitorId: r.visitor_id as string, createdAt: r.created_at as string, lastSeenAt: r.last_seen_at as string,
    utmSource: r.utm_source as string | null, utmMedium: r.utm_medium as string | null, utmCampaign: r.utm_campaign as string | null,
    utmContent: r.utm_content as string | null, utmTerm: r.utm_term as string | null,
    adVariant: r.ad_variant as LpSessionRow["adVariant"], landingPath: r.landing_path as string | null, referrerHost: r.referrer_host as string | null,
    device: r.device as LpSessionRow["device"], fbclidPresent: !!r.fbclid_present, isTest: !!r.is_test,
  });
  const utm = (r: { utmSource: string | null; utmMedium: string | null; utmCampaign: string | null; utmContent: string | null; utmTerm: string | null }) => ({
    utm_source: r.utmSource, utm_medium: r.utmMedium, utm_campaign: r.utmCampaign, utm_content: r.utmContent, utm_term: r.utmTerm,
  });

  return {
    async getSession(id) {
      const { data, error } = await sb.from("lp_sessions").select("*").eq("id", id).maybeSingle();
      fail("getSession", error);
      return data ? toSession(data) : null;
    },
    async insertSession(s) {
      const { error } = await sb.from("lp_sessions").upsert({
        id: s.id, visitor_id: s.visitorId, created_at: s.createdAt, last_seen_at: s.lastSeenAt, ...utm(s),
        ad_variant: s.adVariant, landing_path: s.landingPath, referrer_host: s.referrerHost, device: s.device,
        fbclid_present: s.fbclidPresent, is_test: s.isTest,
      }, { onConflict: "id", ignoreDuplicates: true });
      fail("insertSession", error);
    },
    async touchSession(id, at) {
      const { error } = await sb.from("lp_sessions").update({ last_seen_at: at }).eq("id", id);
      fail("touchSession", error);
    },
    async insertEvent(e) {
      const { error } = await sb.from("lp_events").insert({
        session_id: e.sessionId, event: e.event, cta_location: e.ctaLocation, ad_variant: e.adVariant, is_test: e.isTest, created_at: e.createdAt,
      });
      fail("insertEvent", error);
    },
    async visitorSessions(visitorId) {
      const { data, error } = await sb.from("lp_sessions").select("ad_variant, created_at").eq("visitor_id", visitorId).order("created_at").limit(200);
      fail("visitorSessions", error);
      return (data ?? []).map((r) => ({ adVariant: r.ad_variant, createdAt: r.created_at }));
    },
    async findApplications({ emailNormalized, phoneNormalized, companyKey }) {
      // Simple equality queries instead of a PostgREST `or` filter, so user text never becomes filter syntax.
      const sel = "id, created_at, is_duplicate";
      const queries = [sb.from("lp_applications").select(sel).eq("company_key", companyKey).limit(50)];
      if (emailNormalized) queries.push(sb.from("lp_applications").select(sel).eq("email_normalized", emailNormalized).limit(50));
      if (phoneNormalized) queries.push(sb.from("lp_applications").select(sel).eq("phone_normalized", phoneNormalized).limit(50));
      const results = await Promise.all(queries);
      fail("findApplications", results.find((r) => r.error)?.error ?? null);
      const rows = new Map<string, { id: string; createdAt: string; isDuplicate: boolean }>();
      for (const r of results.flatMap((x) => x.data ?? [])) rows.set(r.id, { id: r.id, createdAt: r.created_at, isDuplicate: r.is_duplicate });
      return [...rows.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    async insertApplication(a: LpApplicationRow) {
      const { error } = await sb.from("lp_applications").insert({
        id: a.id, session_id: a.sessionId, visitor_id: a.visitorId, created_at: a.createdAt,
        company_name: a.companyName, contact_name: a.contactName, job_title: a.jobTitle, work_email: a.workEmail,
        contact_phone: a.contactPhone, phone_normalized: a.phoneNormalized, email_normalized: a.emailNormalized, company_key: a.companyKey, free_email_domain: a.freeEmailDomain,
        export_status: a.exportStatus, target_countries: a.targetCountries,
        privacy_consent: a.privacyConsent, privacy_policy_version: a.privacyPolicyVersion, consented_at: a.consentedAt,
        ad_variant: a.adVariant, first_ad_variant: a.firstAdVariant, cross_exposed: a.crossExposed, ...utm(a),
        is_test: a.isTest, is_duplicate: a.isDuplicate, duplicate_of: a.duplicateOf, status: a.status, retain_until: a.retainUntil,
      });
      fail("insertApplication", error);
    },
    async purgeExpired(now, sessionsBefore) {
      const apps = await sb.from("lp_applications").delete({ count: "exact" }).lt("retain_until", now);
      fail("purgeApplications", apps.error);
      const sessions = await sb.from("lp_sessions").delete({ count: "exact" }).lt("created_at", sessionsBefore);
      fail("purgeSessions", sessions.error);
      return { applications: apps.count ?? 0, sessions: sessions.count ?? 0 };
    },
  };
}
