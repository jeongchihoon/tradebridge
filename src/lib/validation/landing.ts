import { z } from "zod";
import { LP_COUNTRIES, LP_CTA_LOCATIONS, LP_ENGAGED_MARKS, LP_EVENTS, LP_SECTIONS } from "@/config/landing";

/** Collapses whitespace and strips control characters. Input is stored as plain text and never rendered as HTML. */
const clean = (max: number, required: string) =>
  z.string(required)
    .transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1, required).max(max, `${max}자 이내로 입력해 주세요.`));

const utmValue = z.string().max(500).transform((s) => s.trim().slice(0, 200)).optional().nullable();

export const lpUtmSchema = z.object({
  utm_source: utmValue,
  utm_medium: utmValue,
  utm_campaign: utmValue,
  utm_content: utmValue,
  utm_term: utmValue,
});
export type LpUtm = z.infer<typeof lpUtmSchema>;

const countryCodes = LP_COUNTRIES.map((c) => c.code) as [string, ...string[]];

/** Browser context sent with every call. Identifiers are random UUIDs generated in the browser (no personal data). */
export const lpContextSchema = z.object({
  sessionId: z.uuid(),
  visitorId: z.uuid(),
  utm: lpUtmSchema.default({}),
  path: z.string().max(300).optional(),
  referrer: z.string().max(2000).optional(),
  device: z.enum(["mobile", "tablet", "desktop"]).optional(),
  fbclid: z.boolean().optional(),
  testFlag: z.boolean().optional(),
});
export type LpContext = z.infer<typeof lpContextSchema>;

export const lpEventSchema = lpContextSchema.extend({
  event: z.enum(LP_EVENTS).exclude(["application_submitted"]),
  ctaLocation: z.enum(LP_CTA_LOCATIONS).optional(),
  /** section_view: which section; engaged: which time mark. */
  detail: z.enum([...LP_SECTIONS, ...LP_ENGAGED_MARKS]).optional(),
});
export type LpEventInput = z.infer<typeof lpEventSchema>;

const emailCheck = z.email();
/** Korean or international phone number: digits with optional +, spaces, dashes or brackets; 9–15 digits. */
export function phoneDigits(v: string): string | null {
  if (!/^\+?[\d\s\-()]+$/.test(v)) return null;
  const digits = v.replace(/\D/g, "");
  return digits.length >= 9 && digits.length <= 15 ? (v.trim().startsWith("+") ? `+${digits}` : digits) : null;
}
export type LpContact = { kind: "email"; value: string } | { kind: "phone"; value: string };
/** One field that takes a mobile number or an email address, whichever the visitor finds easier. */
export function parseContact(raw: string): LpContact | null {
  const v = raw.trim();
  if (v.includes("@")) return emailCheck.safeParse(v).success ? { kind: "email", value: v } : null;
  return phoneDigits(v) ? { kind: "phone", value: v.replace(/\s+/g, " ") } : null;
}

/**
 * Form fields only (used by the browser form and by the server). Messages are shown to the user as-is.
 * Short form (2026-12-07): company, one contact (phone or email), target countries and consent. The contact
 * person, job title and export status are asked when the team calls back.
 */
export const lpApplicationFields = z.object({
  companyName: clean(100, "기업명을 입력해 주세요."),
  contact: z.string("휴대폰 번호나 이메일을 입력해 주세요.").trim().max(254, "너무 깁니다.")
    .pipe(z.string().min(1, "휴대폰 번호나 이메일을 입력해 주세요."))
    .refine((v) => parseContact(v) !== null, "휴대폰 번호(예: 010-1234-5678)나 이메일 주소를 정확히 입력해 주세요."),
  targetCountries: z.array(z.enum(countryCodes)).min(1, "희망 수출 국가를 하나 이상 선택해 주세요.").max(20)
    .transform((list) => Array.from(new Set(list))),
  privacyConsent: z.literal(true, "개인정보 수집·이용에 동의해 주셔야 신청할 수 있습니다."),
});
export type LpApplicationFields = z.input<typeof lpApplicationFields>;

export const lpApplicationSchema = lpContextSchema.extend({
  fields: lpApplicationFields,
  /** Hidden field real people leave empty. */
  website: z.string().max(200).optional(),
  /** Milliseconds between the form appearing and submit (bots submit instantly). */
  elapsedMs: z.number().int().nonnegative().max(86_400_000).optional(),
  privacyVersion: z.string().max(20),
});
export type LpApplicationInput = z.infer<typeof lpApplicationSchema>;
