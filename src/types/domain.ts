/**
 * Shared domain types. This file is the contract between UI, services,
 * repositories (demo + Supabase) and API routes. Change with care:
 * see docs/COLLABORATION.md "Shared types".
 *
 * All timestamps are ISO-8601 strings in UTC.
 */

export type Role = "EXPORTER" | "BUYER" | "ADMIN";
export type Locale = "ko" | "en";
export type Industry = "COSMETICS" | "FOOD" | "FASHION" | "HOUSEHOLD";

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
export type VerificationStatus = "UNVERIFIED" | "IN_REVIEW" | "VERIFIED";
export type PartnerStatus = "NONE" | "APPLIED" | "ACTIVE" | "PAUSED";

export type ProductCategory =
  | "SKINCARE"
  | "MAKEUP"
  | "SUNCARE"
  | "HAIRCARE"
  | "BODYCARE"
  | "CLEANSING"
  | "MASK_PACK"
  | "MENS"
  | "FRAGRANCE";

export type Channel =
  | "ONLINE_MARKETPLACE"
  | "OWN_ECOMMERCE"
  | "OFFLINE_RETAIL"
  | "DRUGSTORE"
  | "DEPARTMENT_STORE"
  | "DUTY_FREE"
  | "WHOLESALE"
  | "SALON_SPA"
  | "SOCIAL_COMMERCE";

export type BuyerType = "IMPORTER" | "DISTRIBUTOR" | "WHOLESALER" | "RETAILER" | "ECOMMERCE";
export type Currency = "USD" | "KRW" | "JPY" | "EUR" | "VND" | "AED" | "CAD";
export type Incoterm = "EXW" | "FOB" | "CIF" | "DDP" | "DAP" | "CFR";

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  locale: Locale;
  timezone: string;
  companyId?: string | null;
  buyerId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Contact {
  name: string;
  title?: string;
  email: string;
  phone?: string;
}

export interface Company {
  id: string;
  industry: Industry;
  name: string;
  nameEn: string;
  brandName: string;
  logoUrl?: string | null;
  description: string;
  descriptionEn?: string;
  location: string;
  foundedYear?: number | null;
  website?: string;
  contact: Contact;
  productCategories: ProductCategory[];
  currentExportCountries: string[];
  targetCountries: string[];
  targetChannels: Channel[];
  monthlyCapacityUnits?: number | null;
  certifications: string[];
  catalogFile?: FileRef | null;
  approvalStatus: ApprovalStatus;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FileRef {
  name: string;
  size: number;
  mimeType: string;
  /** data URL in DEMO, storage path in LIVE */
  url: string;
}

export interface Buyer {
  id: string;
  industry: Industry;
  companyName: string;
  country: string; // ISO-3166 alpha-2
  website?: string;
  buyerType: BuyerType;
  description: string;
  distributionCountries: string[];
  channels: Channel[];
  brandsCarried: string[];
  preferredCategories: ProductCategory[];
  preferredAttributes: string[];
  priceRange: { min?: number | null; max?: number | null; currency: Currency };
  moqRange: { min?: number | null; max?: number | null };
  requiredCertifications: string[];
  /** Hard requirements checked before scoring. */
  mustHave: { certifications?: string[]; maxMoq?: number | null; sampleRequired?: boolean };
  sourcingPurpose: string;
  contact: Contact;
  availability: AvailabilityWindow[];
  language: Locale;
  timezone: string;
  partnerStatus: PartnerStatus;
  verificationStatus: VerificationStatus;
  approvalStatus: ApprovalStatus;
  acceptingMeetings: boolean;
  /** Computed from real request history only; null when there is no history. */
  stats: { requestsReceived: number; responded: number; meetingsHeld: number; noShows: number };
  responseDeadlineHours: number;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AvailabilityWindow {
  /** 0=Sun..6=Sat in buyer's timezone */
  weekday: number;
  startHour: number;
  endHour: number;
}

export interface Product {
  id: string;
  companyId: string;
  industry: Industry;
  name: string;
  nameEn: string;
  brand: string;
  category: ProductCategory;
  description: string;
  descriptionEn?: string;
  keyIngredients: string[];
  fullIngredients?: string;
  differentiators: string[];
  volume: string;
  unitPrice?: number | null;
  priceNegotiable: boolean;
  currency: Currency;
  moq: number;
  leadTimeDays: number;
  sampleAvailable: boolean;
  targetCountries: string[];
  certifications: string[];
  documents: FileRef[];
  tradeTerms: { incoterms: Incoterm[]; paymentTerms?: string };
  images: FileRef[];
  isPublic: boolean;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Favorite {
  id: string;
  buyerId: string;
  productId: string;
  createdAt: string;
  updatedAt: string;
}

/** Admin-curated or algorithm-suggested connection. Never forces a meeting. */
export interface Match {
  id: string;
  companyId: string;
  buyerId: string;
  productId?: string | null;
  score: number;
  reasons: MatchReason[];
  source: "ALGORITHM" | "ADMIN";
  note?: string;
  status: "SUGGESTED" | "CONTACTED" | "DISMISSED";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MatchReason {
  code: string;
  kind: "match" | "partial" | "mismatch" | "missing" | "check";
  label: { ko: string; en: string };
}

export type MeetingStatus =
  | "REQUESTED"
  | "ACCEPTED"
  | "DECLINED"
  | "RESCHEDULE_REQUESTED"
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW"
  | "EXPIRED";

export interface TimeProposal {
  id: string;
  startsAt: string; // UTC
  durationMin: number;
  proposedBy: Role;
}

/**
 * Meeting merges the spec's meeting_requests + meetings into one lifecycle record.
 * Time proposals are kept in `proposals` (meeting_proposals table in LIVE).
 */
export interface Meeting {
  id: string;
  companyId: string;
  buyerId: string;
  productIds: string[];
  requestedBy: Role;
  requestedByUserId: string;
  message: string;
  status: MeetingStatus;
  proposals: TimeProposal[];
  scheduledAt?: string | null;
  durationMin: number;
  respondBy: string;
  declineReason?: string;
  attendance?: { exporter: boolean | null; buyer: boolean | null };
  startedAt?: string | null;
  endedAt?: string | null;
  roomName: string;
  reminderSentAt?: string | null;
  replacementForMeetingId?: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MeetingMessage {
  id: string;
  meetingId: string;
  senderRole: Role;
  senderName: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface MeetingConsent {
  id: string;
  meetingId: string;
  role: Role;
  userId: string;
  transcription: boolean;
  storeTranscript: boolean;
  aiSummary: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TranscriptSegment {
  id: string;
  meetingId: string;
  speakerRole: Role;
  sourceLang: Locale;
  targetLang: Locale;
  sourceText: string;
  translatedText: string;
  /** Glossary-corrected translation if the verifier applied a correction. */
  correctedText?: string | null;
  offsetMs: number;
  createdAt: string;
  updatedAt: string;
}

export type GlossaryCategory = "INGREDIENT" | "INDUSTRY" | "TRADE" | "CERTIFICATION" | "BRAND" | "PRODUCT" | "SPEC";

export interface GlossaryTerm {
  id: string;
  ko: string;
  en: string;
  aliases: string[];
  /** Known mistranslations; the verifier replaces these with `en` in corrected subtitles. */
  avoid?: string[];
  description: string;
  category: GlossaryCategory;
  createdAt: string;
  updatedAt: string;
}

export interface MeetingGlossary {
  id: string;
  meetingId: string;
  terms: Pick<GlossaryTerm, "ko" | "en" | "aliases" | "category" | "avoid">[];
  createdAt: string;
  updatedAt: string;
}

export type IssueType = "NUMBER_MISMATCH" | "CURRENCY_MISMATCH" | "INCOTERM_MISMATCH" | "TERM_MISSING" | "DATE_MISMATCH" | "UNIT_MISMATCH";

export interface TranslationIssue {
  id: string;
  meetingId: string;
  segmentId: string;
  type: IssueType;
  severity: "HIGH" | "MEDIUM" | "LOW";
  sourceValue: string;
  translatedValue: string;
  suggestion?: string;
  message: { ko: string; en: string };
  status: "OPEN" | "CONFIRMED_ERROR" | "DISMISSED";
  createdAt: string;
  updatedAt: string;
}

export type TradeTermField =
  | "product"
  | "unitPrice"
  | "currency"
  | "quantity"
  | "moq"
  | "incoterms"
  | "deliveryDate"
  | "leadTime"
  | "paymentTerms"
  | "sampleRequested"
  | "requiredDocuments"
  | "exclusivity";

export interface ExtractedTradeTerm {
  id: string;
  meetingId: string;
  field: TradeTermField;
  value: string;
  segmentIds: string[];
  sourceQuote: string;
  confirmation: { exporter: boolean; buyer: boolean };
  status: "CANDIDATE" | "CONFIRMED" | "REJECTED";
  createdAt: string;
  updatedAt: string;
}

export interface SummaryItem {
  text: { ko: string; en: string };
  segmentIds: string[];
}

export interface MeetingSummary {
  id: string;
  meetingId: string;
  provider: "DEMO_RULES" | "OPENAI";
  participants: string[];
  heldAt: string;
  products: string[];
  qa: SummaryItem[];
  buyerInterests: SummaryItem[];
  discussedTerms: Partial<Record<TradeTermField, SummaryItem>>;
  agreed: SummaryItem[];
  open: SummaryItem[];
  sampleRequested: boolean | null;
  quoteRequested: boolean | null;
  followUpMeetingNeeded: boolean | null;
  followUps: { text: { ko: string; en: string }; owner: Role; dueDate?: string | null }[];
  status: "DRAFT" | "APPROVED";
  approvedBy: Role[];
  createdAt: string;
  updatedAt: string;
}

export type DealStage =
  | "MEETING_DONE"
  | "QUOTE_REQUESTED"
  | "QUOTE_SENT"
  | "SAMPLE_REQUESTED"
  | "SAMPLE_SENT"
  | "NEGOTIATION"
  | "CONTRACT_REVIEW"
  | "ORDER_CONFIRMED"
  | "CLOSED";

export interface Deal {
  id: string;
  companyId: string;
  buyerId: string;
  productIds: string[];
  meetingIds: string[];
  title: string;
  stage: DealStage;
  closedReason?: "WON" | "LOST" | null;
  keyTerms: Partial<Record<TradeTermField, string>>;
  files: FileRef[];
  /** Order confirmation must be confirmed by a user, never by AI. */
  orderConfirmedBy?: Role[];
  estimatedValueUsd?: number | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DealActivity {
  id: string;
  dealId: string;
  actorRole: Role;
  actorName: string;
  type: "STAGE_CHANGE" | "NOTE" | "QUOTE" | "SAMPLE" | "FILE" | "TERMS";
  fromStage?: DealStage | null;
  toStage?: DealStage | null;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  dealId?: string | null;
  meetingId?: string | null;
  companyId: string;
  buyerId: string;
  title: string;
  ownerRole: Role;
  dueDate?: string | null;
  done: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SampleRequest {
  id: string;
  dealId?: string | null;
  productId: string;
  companyId: string;
  buyerId: string;
  quantity: number;
  shippingAddress: string;
  note?: string;
  status: "REQUESTED" | "APPROVED" | "SHIPPED" | "DELIVERED" | "DECLINED";
  trackingNo?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuotationRequest {
  id: string;
  dealId?: string | null;
  productId: string;
  companyId: string;
  buyerId: string;
  quantity: number;
  targetPrice?: number | null;
  currency: Currency;
  incoterm: Incoterm;
  destination: string;
  note?: string;
  status: "REQUESTED" | "QUOTED" | "ACCEPTED" | "DECLINED";
  quotedUnitPrice?: number | null;
  quotedLeadTimeDays?: number | null;
  validUntil?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type RewardStatus = "PENDING_ATTENDANCE" | "ELIGIBLE" | "APPROVED" | "PAID" | "VOID";

export interface Reward {
  id: string;
  buyerId: string;
  meetingId: string;
  amount: number;
  currency: Currency;
  status: RewardStatus;
  approvedBy?: string | null;
  paidAt?: string | null;
  paymentReference?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | "MEETING_REQUESTED"
  | "MEETING_ACCEPTED"
  | "MEETING_DECLINED"
  | "MEETING_RESCHEDULE"
  | "MEETING_SCHEDULED"
  | "MEETING_CANCELLED"
  | "MEETING_REMINDER"
  | "QUOTE_REQUESTED"
  | "SAMPLE_REQUESTED"
  | "DEAL_STAGE_CHANGED"
  | "ADMIN_APPROVAL"
  | "RESPONSE_EXPIRED"
  | "REWARD_STATUS"
  | "SUMMARY_READY";

export interface Notification {
  id: string;
  recipientRole: Role;
  /** companyId / buyerId / "admin" */
  recipientId: string;
  type: NotificationType;
  title: { ko: string; en: string };
  body: { ko: string; en: string };
  link?: string;
  read: boolean;
  email: { status: "NOT_SENT" | "SIMULATED" | "SENT" | "FAILED"; to?: string; error?: string };
  createdAt: string;
  updatedAt: string;
}

export interface MatchingWeights {
  category: number;
  country: number;
  priceMoq: number;
  channel: number;
  engagement: number;
  certification: number;
}

export interface RewardPolicy {
  enabled: boolean;
  amountPerMeeting: number;
  currency: Currency;
  requireBothAttendance: boolean;
  /** Guarantees only shown when backed by real partner agreements. */
  responseGuaranteeEnabled: boolean;
}

export interface PlatformSettings {
  id: "global";
  matchingWeights: MatchingWeights;
  rewardPolicy: RewardPolicy;
  defaultResponseHours: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorRole: Role;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  detail?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UsageLog {
  id: string;
  kind: "TRANSLATION_SESSION" | "SUMMARY" | "LIVEKIT_TOKEN" | "EMAIL" | "VERIFY" | "ASSISTANT";
  actorId: string;
  meetingId?: string | null;
  units: number;
  provider: "DEMO" | "OPENAI" | "LIVEKIT" | "RESEND" | "LOCAL";
  createdAt: string;
  updatedAt: string;
}

/** Map of every persisted collection. Keys double as Supabase table names (snake_case). */
export interface Collections {
  profiles: Profile;
  companies: Company;
  buyers: Buyer;
  products: Product;
  favorites: Favorite;
  matches: Match;
  meetings: Meeting;
  meeting_messages: MeetingMessage;
  meeting_consents: MeetingConsent;
  transcripts: TranscriptSegment;
  glossary_terms: GlossaryTerm;
  meeting_glossaries: MeetingGlossary;
  translation_issues: TranslationIssue;
  extracted_trade_terms: ExtractedTradeTerm;
  meeting_summaries: MeetingSummary;
  deals: Deal;
  deal_activities: DealActivity;
  tasks: Task;
  sample_requests: SampleRequest;
  quotation_requests: QuotationRequest;
  rewards: Reward;
  notifications: Notification;
  platform_settings: PlatformSettings;
  usage_logs: UsageLog;
  audit_logs: AuditLog;
}

export type CollectionName = keyof Collections;

/** The acting user, resolved by AuthProvider (demo session or Supabase JWT). */
export interface Actor {
  userId: string;
  role: Role;
  name: string;
  email: string;
  locale: Locale;
  timezone: string;
  companyId?: string | null;
  buyerId?: string | null;
}
