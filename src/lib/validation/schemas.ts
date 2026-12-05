import { z } from "zod";
import { REQUEST_LANGUAGES } from "@/config/request-languages";
import { COLLECTIONS } from "@/lib/repositories/types";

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

const buyerType = z.enum(["IMPORTER", "DISTRIBUTOR", "WHOLESALER", "RETAILER", "ECOMMERCE", "AGENT"]);
const visibility = z.enum(["PUBLIC", "MATCHED", "PRIVATE"]);
const visibilitySettings = z.object({ pricing: visibility, trackRecord: visibility, evidence: visibility });
const purchaseTiming = z.enum(["NOW", "WITHIN_3M", "WITHIN_6M", "UNDECIDED"]);
const fieldOrigins = z.record(z.string().max(60), z.enum(["USER", "AI_EXTRACTED", "AI_CONFIRMED"]));
/** Optional match-ready company details; every field can be filled in later. */
const companyDetails = {
  businessType: z.enum(["BRAND_OWNER", "MANUFACTURER", "DISTRIBUTOR"]).nullable().optional(),
  catalogUrl: z.string().url().max(500).or(z.literal("")).optional(),
  moqNegotiable: z.boolean().nullable().optional(),
  sampleAvailable: z.boolean().nullable().optional(),
  salesTrackRecord: z.string().trim().max(2000).optional(),
  exclusiveTerritories: z.array(z.object({ country, note: z.string().trim().max(200).optional() })).max(60).optional(),
  registrationReadiness: z.array(z.object({ country, status: z.enum(["READY", "IN_PROGRESS", "NOT_STARTED", "UNKNOWN"]), note: z.string().trim().max(200).optional() })).max(60).optional(),
  preferredBuyerTypes: z.array(buyerType).max(6).optional(),
  visibility: visibilitySettings.optional(),
  fieldOrigins: fieldOrigins.optional(),
};

export const companyUpdateSchema = z.object({
  name: shortText.min(1),
  nameEn: shortText.min(1),
  brandName: shortText.min(1),
  logoUrl: z.string().max(600_000).nullable().optional(),
  coverUrl: z.string().max(600_000).nullable().optional(),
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
  ...companyDetails,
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
  trialSupply: z.enum(["AVAILABLE", "NEGOTIABLE", "UNAVAILABLE"]).nullish(),
  trialMinimum: z.number().int().positive().max(10_000_000).nullish(),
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
  logoUrl: z.string().max(600_000).nullable().optional(),
  buyerType: buyerType,
  description: longText,
  distributionCountries: z.array(country).max(60),
  channels: z.array(channel).max(9),
  brandsCarried: strList,
  keyAccounts: strList.optional(),
  storeCount: z.number().int().nonnegative().max(1_000_000).nullable().optional(),
  preferredCategories: z.array(category).max(9),
  preferredCategoryOther: z.string().trim().max(100).optional(),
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
  /** Only the buyer's own on/off switch on the meetings page sets this (buyers.setAcceptingMeetings); profile saves leave it alone. */
  acceptingMeetings: z.boolean().optional(),
  purchasesDirectly: z.boolean().nullable().optional(),
  orderingEntity: z.string().trim().max(200).optional(),
  purchaseTiming: purchaseTiming.nullable().optional(),
  importTrackRecord: z.string().trim().max(2000).optional(),
  companyDeck: fileRef.nullable().optional(),
  visibility: visibilitySettings.optional(),
  fieldOrigins: fieldOrigins.optional(),
});
export type BuyerUpdateInput = z.infer<typeof buyerUpdateSchema>;
export const acceptingMeetingsSchema = z.object({ id, acceptingMeetings: z.boolean() });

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
  meetingGuarantee: z.object({
    enabled: z.boolean(),
    windowDays: z.number().int().min(1).max(365).nullable(),
    maxRearrangements: z.number().int().min(0).max(20).nullable(),
    refundPolicy: z.string().trim().max(2000),
  }).optional(),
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
/** Admin data export: one table by name. */
export const exportTableSchema = z.object({ table: z.enum(COLLECTIONS as [ (typeof COLLECTIONS)[number], ...(typeof COLLECTIONS)[number][] ]) });

export const assistantAskSchema = z.object({
  question: z.string().trim().min(1).max(500),
  page: z.string().max(200).default("/app"),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(2000) })).max(8).default([]),
  /** Screen language the user is reading (Japanese is a screen language only). Defaults to the profile language. */
  uiLocale: z.enum(["ko", "en", "ja"]).optional(),
});
export type AssistantAskInput = z.infer<typeof assistantAskSchema>;

export const buyerDemandSchema = z.object({
  title: shortText.min(1),
  categories: z.array(category).max(9),
  countries: z.array(country).max(60),
  channels: z.array(channel).max(9),
  priceRange: z.object({ min: z.number().nonnegative().nullable().optional(), max: z.number().nonnegative().nullable().optional(), currency }),
  quantity: z.object({ min: z.number().int().nonnegative().nullable().optional(), max: z.number().int().nonnegative().nullable().optional() }),
  quantityUndecided: z.boolean(),
  orderPurpose: z.enum(["SAMPLE", "TRIAL", "STANDARD"]).nullish(),
  trialQuantityLimit: z.number().int().positive().max(10_000_000).nullish(),
  timing: purchaseTiming.nullable(),
  requiredCertifications: strList,
  notes: z.string().trim().max(2000),
  status: z.enum(["ACTIVE", "PAUSED", "CLOSED"]),
});
export type BuyerDemandInput = z.infer<typeof buyerDemandSchema>;
export const buyerDemandCreateSchema = buyerDemandSchema.extend({ buyerId: id });
export const buyerDemandUpdateSchema = buyerDemandSchema.partial().extend({ id, reconfirm: z.boolean().optional() });

export const verificationUpsertSchema = z.object({
  subjectType: z.enum(["company", "buyer"]),
  subjectId: id,
  item: z.enum(["BUSINESS_EXISTS", "CONTACT_AFFILIATION", "OFFICIAL_WEBSITE", "SALES_CHANNELS", "BRANDS_CARRIED", "DISTRIBUTION_RIGHTS", "DECISION_MAKER", "OPEN_TO_NEW_BRANDS"]),
  status: z.enum(["SELF_REPORTED", "EVIDENCE_SUBMITTED", "VERIFIED", "NEEDS_CHECK", "UNVERIFIED"]),
  source: z.string().trim().max(300),
  evidence: z.array(fileRef).max(10).default([]),
  note: z.string().trim().max(1000).optional(),
});
export type VerificationUpsertInput = z.infer<typeof verificationUpsertSchema>;
/** Registration details for the official lookup. KR: 10-digit number + representative + opening date. Elsewhere: company/VAT/LEI number. */
export const identitySchema = z.object({
  registrationNumber: z.string().trim().min(4).max(40).regex(/^[A-Za-z0-9 .\-/]+$/),
  representativeName: z.string().trim().max(60).optional(),
  openingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type IdentityInput = z.infer<typeof identitySchema>;
export const workEmailStartSchema = z.object({ email: z.string().trim().email().max(200) });
export const workEmailConfirmSchema = z.object({ challengeId: id, code: z.string().trim().regex(/^\d{6}$/) });
export const verificationListSchema = z.object({ subjectType: z.enum(["company", "buyer"]).optional(), subjectId: id.optional() });

export const meetingFeedbackSchema = z.object({
  meetingId: id,
  meetingHeld: z.boolean(),
  matchFit: z.number().int().min(1).max(5).nullable(),
  translationQuality: z.number().int().min(1).max(5).nullable(),
  translationProblems: z.string().trim().max(2000),
  comment: z.string().trim().max(2000),
});
export type MeetingFeedbackInput = z.infer<typeof meetingFeedbackSchema>;

export const meetingOpsCostSchema = z.object({ id, opsCostUsd: z.number().nonnegative().max(100000).nullable() });

export const profileExtractSchema = z.object({
  kind: z.enum(["company", "buyer"]),
  url: z.string().url().max(500).optional(),
  file: fileRef.optional(),
}).refine((v) => !!v.url !== !!v.file, { message: "Provide either a URL or a file" });
export type ProfileExtractInput = z.infer<typeof profileExtractSchema>;

// ─── Post-meeting agent ─────────────────────────────────────────────
export const agentListSchema = z.object({ meetingId: id.optional() }).default({});
export const agentRunSchema = z.object({ meetingId: id });
export const agentActSchema = z.object({
  id,
  decision: z.enum(["accept", "dismiss"]),
  edits: z.object({
    messageEn: z.string().max(2000).optional(),
    messageKo: z.string().max(2000).optional(),
    unitPrice: z.number().positive().max(1_000_000).optional(),
    quantity: z.number().int().positive().max(100_000_000).optional(),
    slots: z.array(isoDate).max(5).optional(),
  }).optional(),
});

/** Step-by-step setup progress (onboarding). Step keys are short codes, never free text. */
export const onboardingSaveSchema = z.object({
  step: z.number().int().min(0).max(5),
  done: z.array(z.string().regex(/^[a-z]+(:skipped)?$/).max(40)).max(12).optional(),
  completed: z.boolean().optional(),
});
export const savedPartnerToggleSchema = z.object({ kind: z.enum(["BUYER", "COMPANY"]), targetId: z.string().min(1).max(64) });
