/**
 * Product analytics events (client only). Events go to `window.dataLayer` and a `tb:analytics` DOM event,
 * so a tag manager or analytics tool can be attached later without touching screens. Nothing is sent to an
 * external service from here. Never put personal data (names, emails, message text) in `props`.
 */
export type AnalyticsEvent =
  | "home_cta_click"
  | "signup_role_selected"
  | "signup_submitted"
  | "onboarding_step_viewed"
  | "onboarding_step_completed"
  | "onboarding_skipped_step"
  | "onboarding_completed"
  | "discover_tab_changed"
  | "partner_saved"
  | "meeting_request_opened";

type Props = Record<string, string | number | boolean | null | undefined>;

declare global { interface Window { dataLayer?: Record<string, unknown>[] } }

export function track(event: AnalyticsEvent, props: Props = {}) {
  if (typeof window === "undefined") return;
  try {
    const payload = { event, ...props, at: new Date().toISOString() };
    (window.dataLayer ??= []).push(payload);
    window.dispatchEvent(new CustomEvent("tb:analytics", { detail: payload }));
  } catch { /* analytics must never break a screen */ }
}
