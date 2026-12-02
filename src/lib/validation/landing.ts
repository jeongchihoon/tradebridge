import { z } from "zod";
import { LP_COUNTRIES, LP_CTA_LOCATIONS, LP_EVENTS, LP_EXPORT_STATUS } from "@/config/landing";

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
const exportStatuses = LP_EXPORT_STATUS.map((s) => s.value) as [string, ...string[]];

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
});
export type LpEventInput = z.infer<typeof lpEventSchema>;

/** Form fields only (used by the browser form and by the server). Messages are shown to the user as-is. */
export const lpApplicationFields = z.object({
  companyName: clean(100, "기업명을 입력해 주세요."),
  contactName: clean(50, "담당자 이름을 입력해 주세요."),
  jobTitle: clean(50, "담당 직책을 입력해 주세요."),
  workEmail: z.string("업무용 이메일 주소를 입력해 주세요.").trim().max(254, "이메일이 너무 깁니다.").pipe(z.email("업무용 이메일 주소를 정확히 입력해 주세요.")),
  exportStatus: z.enum(exportStatuses, "현재 수출 여부를 선택해 주세요."),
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
