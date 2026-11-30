import { z } from "zod";
import { REQUEST_LANGUAGES } from "@/config/request-languages";

const id = z.string().min(1).max(64);
const shortText = z.string().trim().max(200);
const longText = z.string().trim().max(5000);
const strList = z.array(z.string().trim().min(1).max(100)).max(50);
const country = z.string().regex(/^[A-Z]{2}$/);
export const currency = z.enum(["USD", "KRW", "JPY", "EUR", "VND", "AED", "CAD"]);
export const category = z.enum(["SKINCARE", "MAKEUP", "SUNCARE", "HAIRCARE", "BODYCARE", "CLEANSING", "MASK_PACK", "MENS", "FRAGRANCE"]);
export const channel = z.enum(["ONLINE_MARKETPLACE", "OWN_ECOMMERCE", "OFFLINE_RETAIL", "DRUGSTORE", "DEPARTMENT_STORE", "DUTY_FREE", "WHOLESALE", "SALON_SPA", "SOCIAL_COMMERCE"]);
export const incoterm = z.enum(["EXW", "FOB", "CIF", "DDP", "DAP", "CFR"]);
const role = z.enum(["EXPORTER", "BUYER", "ADMIN"]);
const isoDate = z.string().datetime({ offset: true });
export const requestTranslationSchema = z.object({ id, language: z.enum(Object.keys(REQUEST_LANGUAGES) as [keyof typeof REQUEST_LANGUAGES, ...(keyof typeof REQUEST_LANGUAGES)[]]).optional() });
export const localTestLoginSchema = z.object({ account: z.enum(["1234", "5678"]), password: z.string().min(1).max(200) });

/** Max upload sizes. DEMO stores files as data URLs in localStorage, so it is stricter. */
export const UPLOAD_LIMITS = {
  imageTypes: ["image/png", "image/jpeg", "image/webp", "image/svg+xml"],
  docTypes: ["application/pdf", "image/png", "image/jpeg"],
  demoMaxBytes: 400 * 1024,
  liveMaxBytes: 10 * 1024 * 1024,
};

export const fileRef = z.object({
  name: z.string().max(200),
  size: z.number().int().nonnegative().max(UPLOAD_LIMITS.liveMaxBytes),
  mimeType: z.string().max(100),
  url: z.string().max(UPLOAD_LIMITS.demoMaxBytes * 1.4 + 1000),
});

const contact = z.object({
  name: shortText.min(1),
  title: shortText.optional(),
  email: z.string().email().max(200),
  phone: shortText.optional(),
});

export const companyUpdateSchema = z.object({
  name: shortText.min(1),
  nameEn: shortText.min(1),
  brandName: shortText.min(1),
  logoUrl: z.string().max(600_000).nullable().optional(),
  description: longText,
  descriptionEn: longText.optional(),
  location: shortText,
  foundedYear: z.number().int().min(1900).max(2100).nullable().optional(),
  website: z.string().url().max(300).or(z.literal("")).optional(),
  contact,
  productCategories: z.array(category).max(9),
  currentExportCountries: z.array(country).max(60),
  targetCountries: z.array(country).max(60),
  targetChannels: z.array(channel).max(9),
  monthlyCapacityUnits: z.number().int().nonnegative().nullable().optional(),
  certifications: strList,
  catalogFile: fileRef.nullable().optional(),
});
export type CompanyUpdateInput = z.infer<typeof companyUpdateSchema>;

export const productInputSchema = z.object({
  name: shortText.min(1),
  nameEn: shortText.min(1),
  brand: shortText.min(1),
  category,
  description: longText.min(1),
  descriptionEn: longText.optional(),
  keyIngredients: strList,
  fullIngredients: longText.optional(),
  differentiators: strList,
  volume: shortText.min(1),
  unitPrice: z.number().positive().max(100000).nullable(),
  priceNegotiable: z.boolean(),
  currency,
  moq: z.number().int().positive().max(10_000_000),
  leadTimeDays: z.number().int().positive().max(365),
  sampleAvailable: z.boolean(),
  targetCountries: z.array(country).max(60),
  certifications: strList,
  documents: z.array(fileRef).max(10),
  tradeTerms: z.object({ incoterms: z.array(incoterm).max(6), paymentTerms: shortText.optional() }),
  images: z.array(fileRef).max(6),
  isPublic: z.boolean(),
});
export type ProductInput = z.infer<typeof productInputSchema>;

export const buyerUpdateSchema = z.object({
  companyName: shortText.min(1),
  country,
  website: z.string().url().max(300).or(z.literal("")).optional(),
  buyerType: z.enum(["IMPORTER", "DISTRIBUTOR", "WHOLESALER", "RETAILER", "ECOMMERCE"]),
  description: longText,
  distributionCountries: z.array(country).max(60),
  channels: z.array(channel).max(9),
  brandsCarried: strList,
  preferredCategories: z.array(category).max(9),
  preferredAttributes: strList,
  priceRange: z.object({ min: z.number().nonnegative().nullable().optional(), max: z.number().nonnegative().nullable().optional(), currency }),
  moqRange: z.object({ min: z.number().int().nonnegative().nullable().optional(), max: z.number().int().nonnegative().nullable().optional() }),
  requiredCertifications: strList,
  mustHave: z.object({ certifications: strList.optional(), maxMoq: z.number().int().positive().nullable().optional(), sampleRequired: z.boolean().optional() }),
  sourcingPurpose: longText,
  contact,
  availability: z.array(z.object({ weekday: z.number().int().min(0).max(6), startHour: z.number().int().min(0).max(23), endHour: z.number().int().min(1).max(24) })).max(14),
  language: z.enum(["ko", "en"]),
  timezone: z.string().max(64),
  acceptingMeetings: z.boolean(),
});
export type BuyerUpdateInput = z.infer<typeof buyerUpdateSchema>;

export const productListSchema = z.object({
  companyId: id.optional(),
  q: z.string().max(100).optional(),
  category: category.optional(),
  includePrivate: z.boolean().optional(),
}).default({});

export const meetingRequestSchema = z.object({
  companyId: id,
  buyerId: id,
  productIds: z.array(id).max(10),
  message: z.string().trim().min(1).max(2000),
  proposals: z.array(z.object({ startsAt: isoDate, durationMin: z.number().int().min(15).max(180) })).min(1).max(5),
  replacementForMeetingId: id.optional(),
});
export type MeetingRequestInput = z.infer<typeof meetingRequestSchema>;

export const meetingActionSchema = z.object({
  id,
  action: z.enum(["accept", "decline", "propose", "confirm", "cancel", "start", "complete", "noShow"]),
  proposalId: id.optional(),
  proposals: z.array(z.object({ startsAt: isoDate, durationMin: z.number().int().min(15).max(180) })).max(5).optional(),
  reason: z.string().max(1000).optional(),
  noShowParty: z.enum(["EXPORTER", "BUYER"]).optional(),
});
export type MeetingActionInput = z.infer<typeof meetingActionSchema>;

export const consentSchema = z.object({ meetingId: id, transcription: z.boolean(), storeTranscript: z.boolean(), aiSummary: z.boolean() });

export const segmentInputSchema = z.object({
  meetingId: id,
  speakerRole: role,
  sourceLang: z.enum(["ko", "en"]),
  sourceText: z.string().trim().min(1).max(4000),
  translatedText: z.string().trim().max(4000),
  offsetMs: z.number().int().nonnegative(),
});
export type SegmentInput = z.infer<typeof segmentInputSchema>;

export const verifySchema = z.object({
  sourceText: z.string().max(4000),
  translatedText: z.string().max(4000),
  sourceLang: z.enum(["ko", "en"]),
  meetingId: id.optional(),
});

export const sampleInputSchema = z.object({
  productId: id,
  quantity: z.number().int().positive().max(1000),
  shippingAddress: z.string().trim().min(5).max(500),
  note: z.string().max(1000).optional(),
});
export const sampleStatusSchema = z.object({ id, status: z.enum(["APPROVED", "SHIPPED", "DELIVERED", "DECLINED"]), trackingNo: z.string().max(100).optional() });

export const quoteInputSchema = z.object({
  productId: id,
  quantity: z.number().int().positive().max(10_000_000),
  targetPrice: z.number().positive().nullable().optional(),
  currency,
  incoterm,
  destination: z.string().trim().min(2).max(200),
  note: z.string().max(1000).optional(),
});
export const quoteRespondSchema = z.object({
  id,
  status: z.enum(["QUOTED", "ACCEPTED", "DECLINED"]),
  quotedUnitPrice: z.number().positive().nullable().optional(),
  quotedLeadTimeDays: z.number().int().positive().nullable().optional(),
  validUntil: isoDate.nullable().optional(),
});

export const dealStageSchema = z.object({
  id,
  stage: z.enum(["MEETING_DONE", "QUOTE_REQUESTED", "QUOTE_SENT", "SAMPLE_REQUESTED", "SAMPLE_SENT", "NEGOTIATION", "CONTRACT_REVIEW", "ORDER_CONFIRMED", "CLOSED"]),
  closedReason: z.enum(["WON", "LOST"]).optional(),
  note: z.string().max(1000).optional(),
});
export const dealCreateSchema = z.object({ companyId: id, buyerId: id, productIds: z.array(id).max(10), title: shortText.min(1), meetingId: id.optional() });
export const dealTermsSchema = z.object({ id, keyTerms: z.record(z.string(), z.string().max(300)) });
export const dealNoteSchema = z.object({ id, body: z.string().trim().min(1).max(2000), file: fileRef.optional() });

export const taskInputSchema = z.object({
  dealId: id.nullable().optional(),
  meetingId: id.nullable().optional(),
  title: z.string().trim().min(1).max(300),
  ownerRole: z.enum(["EXPORTER", "BUYER"]),
  dueDate: isoDate.nullable().optional(),
});
export const taskUpdateSchema = z.object({ id, done: z.boolean().optional(), title: z.string().trim().min(1).max(300).optional(), dueDate: isoDate.nullable().optional() });

export const glossaryInputSchema = z.object({
  ko: shortText.min(1),
  en: shortText.min(1),
  aliases: strList,
  avoid: strList.optional(),
  description: z.string().max(1000),
  category: z.enum(["INGREDIENT", "INDUSTRY", "TRADE", "CERTIFICATION", "BRAND", "PRODUCT", "SPEC"]),
});

const weight = z.number().min(0).max(100);
export const settingsSchema = z.object({
  matchingWeights: z.object({ category: weight, country: weight, priceMoq: weight, channel: weight, engagement: weight, certification: weight }),
  rewardPolicy: z.object({ enabled: z.boolean(), amountPerMeeting: z.number().min(0).max(10000), currency, requireBothAttendance: z.boolean(), responseGuaranteeEnabled: z.boolean() }),
  defaultResponseHours: z.number().int().min(12).max(336),
});

export const approvalSchema = z.object({
  targetType: z.enum(["company", "buyer"]),
  id,
  approvalStatus: z.enum(["PENDING", "APPROVED", "REJECTED", "SUSPENDED"]).optional(),
  verificationStatus: z.enum(["UNVERIFIED", "IN_REVIEW", "VERIFIED"]).optional(),
  partnerStatus: z.enum(["NONE", "APPLIED", "ACTIVE", "PAUSED"]).optional(),
  note: z.string().max(500).optional(),
});

export const manualMatchSchema = z.object({ companyId: id, buyerId: id, productId: id.nullable().optional(), note: z.string().max(1000).optional() });
export const rewardActionSchema = z.object({ id, action: z.enum(["approve", "markPaid", "void", "markEligible"]), paymentReference: z.string().max(200).optional(), note: z.string().max(500).optional() });
export const summaryUpdateSchema = z.object({ id, patch: z.record(z.string(), z.unknown()) });
export const termConfirmSchema = z.object({ id, accept: z.boolean(), value: z.string().max(300).optional() });
export const issueStatusSchema = z.object({ id, status: z.enum(["OPEN", "CONFIRMED_ERROR", "DISMISSED"]) });
export const messageSchema = z.object({ meetingId: id, body: z.string().trim().min(1).max(2000) });
export const idSchema = z.object({ id });
export const meetingIdSchema = z.object({ meetingId: id });
export const empty = z.object({}).default({});

export const assistantAskSchema = z.object({
  question: z.string().trim().min(1).max(500),
  page: z.string().max(200).default("/app"),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(2000) })).max(8).default([]),
});
export type AssistantAskInput = z.infer<typeof assistantAskSchema>;
