/**
 * Landing page A/B validation (/buyer-meeting). Shared by the page (client) and the server route.
 * No secrets here. Operator contact details come from env (see src/config/env.ts → landingContact).
 */

/** Bump when the privacy notice text changes. Stored with every application as proof of what was agreed to. */
export const LP_PRIVACY_VERSION = "2026-12-07";

/** The experiment: both ads point at the same page and differ only in utm_content. */
export const LP_EXPERIMENT = {
  source: "facebook",
  medium: "paid_social",
  campaign: "buyer_validation",
  arms: { ad_a: "ad_a", ad_b: "ad_b" },
} as const;

export const LP_AD_VARIANTS = ["ad_a", "ad_b", "other_campaign", "direct"] as const;
export type LpAdVariant = (typeof LP_AD_VARIANTS)[number];

export const LP_EXPORT_STATUS = [
  { value: "EXPORTING", label: "현재 수출하고 있습니다" },
  { value: "PREPARING", label: "수출을 준비하고 있습니다" },
  { value: "PLANNING", label: "수출을 검토하는 단계입니다" },
] as const;
export type LpExportStatus = (typeof LP_EXPORT_STATUS)[number]["value"];

export const LP_COUNTRIES = [
  { code: "US", label: "미국" },
  { code: "JP", label: "일본" },
  { code: "CN", label: "중국" },
  { code: "VN", label: "베트남" },
  { code: "TH", label: "태국" },
  { code: "ID", label: "인도네시아" },
  { code: "SG", label: "싱가포르" },
  { code: "MY", label: "말레이시아" },
  { code: "PH", label: "필리핀" },
  { code: "TW", label: "대만" },
  { code: "HK", label: "홍콩" },
  { code: "MIDDLE_EAST", label: "중동" },
  { code: "EU", label: "유럽" },
  { code: "GB", label: "영국" },
  { code: "CA", label: "캐나다" },
  { code: "AU", label: "호주" },
  { code: "LATAM", label: "중남미" },
  { code: "OTHER", label: "기타 국가" },
  { code: "UNDECIDED", label: "아직 정하지 않았습니다" },
] as const;
export type LpCountryCode = (typeof LP_COUNTRIES)[number]["code"];

export const LP_CTA_LOCATIONS = ["header", "hero", "values", "process", "guarantee", "faq", "mobile_bar"] as const;
export type LpCtaLocation = (typeof LP_CTA_LOCATIONS)[number];

/**
 * section_view: a section reached the screen (detail = section id). engaged: the tab stayed visible this long
 * (detail = 10s/30s/60s). Both store their detail in lp_events.cta_location, so no new column is needed.
 */
export const LP_EVENTS = ["page_view", "cta_click", "form_start", "form_error", "application_submitted", "section_view", "engaged"] as const;
export type LpEvent = (typeof LP_EVENTS)[number];

/** Sections measured by section_view, top to bottom (the hero is covered by page_view). */
export const LP_SECTIONS = ["service", "process", "guarantee", "apply", "faq"] as const;
export type LpSection = (typeof LP_SECTIONS)[number];
/** Visible time marks measured by engaged. */
export const LP_ENGAGED_MARKS = ["10s", "30s", "60s"] as const;
export type LpEngagedMark = (typeof LP_ENGAGED_MARKS)[number];

/** Free mailbox domains. Not rejected (many small companies use them), only flagged for review. */
export const LP_FREE_EMAIL_DOMAINS = [
  "gmail.com", "naver.com", "daum.net", "hanmail.net", "kakao.com", "nate.com", "outlook.com", "hotmail.com",
  "live.com", "yahoo.com", "yahoo.co.kr", "icloud.com", "me.com", "proton.me", "protonmail.com",
];

/** Email domains reserved for documentation/testing (RFC 2606) and common team test markers. */
export const LP_TEST_EMAIL_DOMAINS = ["example.com", "example.org", "example.net", "test.com", "test.local"];
