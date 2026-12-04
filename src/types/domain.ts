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

export type BuyerType = "IMPORTER" | "DISTRIBUTOR" | "WHOLESALER" | "RETAILER" | "ECOMMERCE" | "AGENT";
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

/* ─── Match-ready profile details (all optional: minimal sign-up, fill in later) ─── */
/** Brand owner, OEM/ODM manufacturer, or distributor of other brands. */
export type CompanyBusinessType = "BRAND_OWNER" | "MANUFACTURER" | "DISTRIBUTOR";
/** Per-country product registration / certification readiness. */
export type ReadinessStatus = "READY" | "IN_PROGRESS" | "NOT_STARTED" | "UNKNOWN";
export interface CountryReadiness { country: string; status: ReadinessStatus; note?: string }
/** Region already covered by an exclusive distribution contract (cannot sell there). */
export interface ExclusiveTerritory { country: string; note?: string }
/** Who may see a sensitive field: everyone signed in, only matched/meeting counterparts, or nobody but admins. */
export type Visibility = "PUBLIC" | "MATCHED" | "PRIVATE";
export interface VisibilitySettings { pricing: Visibility; trackRecord: Visibility; evidence: Visibility }
export type PurchaseTiming = "NOW" | "WITHIN_3M" | "WITHIN_6M" | "UNDECIDED";
export type OrderPurpose = "SAMPLE" | "TRIAL" | "STANDARD";
export type TrialSupply = "AVAILABLE" | "NEGOTIABLE" | "UNAVAILABLE";
/** Where a profile value came from. AI-extracted values stay "AI_EXTRACTED" until the user confirms them. */
export type FieldOrigin = "USER" | "AI_EXTRACTED" | "AI_CONFIRMED";

/** A buyer's current, time-bound sourcing need — managed separately from the company profile. */
export interface BuyerDemand {
  id: string;
  buyerId: string;
  title: string;
  categories: ProductCategory[];
  /** Empty = any country the buyer sells in. */
  countries: string[];
  channels: Channel[];
  priceRange: { min?: number | null; max?: number | null; currency: Currency };
  /** null min/max with quantityUndecided=true means "not decided yet". */
  quantity: { min?: number | null; max?: number | null };
  quantityUndecided: boolean;
  orderPurpose?: OrderPurpose | null;
  /** An absolute ceiling for a trial order, separate from the preferred quantity. */
  trialQuantityLimit?: number | null;
  timing: PurchaseTiming | null;
  requiredCertifications: string[];
  notes: string;
  status: "ACTIVE" | "PAUSED" | "CLOSED";
  lastConfirmedAt: string;
  createdAt: string;
  updatedAt: string;
}

/* ─── Verification (separate "the company exists" from "it really distributes") ─── */
export type VerificationItem =
  | "BUSINESS_EXISTS" | "CONTACT_AFFILIATION" | "OFFICIAL_WEBSITE" | "SALES_CHANNELS"
  | "BRANDS_CARRIED" | "DISTRIBUTION_RIGHTS" | "DECISION_MAKER" | "OPEN_TO_NEW_BRANDS";
/** SELF_REPORTED = entered by the company, EVIDENCE_SUBMITTED = file/link provided, VERIFIED = checked by ops. */
export type VerificationState = "SELF_REPORTED" | "EVIDENCE_SUBMITTED" | "VERIFIED" | "NEEDS_CHECK" | "UNVERIFIED";
/** How an item was checked: an official registry lookup, a code sent to a company-domain email, a document, or an ops call. */
export type VerificationMethod = "REGISTRY_KR" | "REGISTRY" | "WORK_EMAIL" | "DOCUMENT" | "OPS";
export interface VerificationRecord {
  id: string;
  subjectType: "company" | "buyer";
  subjectId: string;
  item: VerificationItem;
  status: VerificationState;
  /** Where the check came from (e.g. "사업자등록 조회", "공식 홈페이지", "AI 자료 분석"). */
  source: string;
  method?: VerificationMethod | null;
  /** The value that was checked (normalized business number or email domain). A later change to it voids the check. */
  checkedValue?: string | null;
  evidence: FileRef[];
  note?: string;
  checkedAt: string | null;
  checkedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Registration details used only for the official lookup. Kept apart from the public company/buyer row
 * (readable by owner and admin only; written by the server). id = the company or buyer id.
 */
export interface BusinessIdentity {
  id: string;
  subjectType: "company" | "buyer";
  /** ISO country of registration. */
  country: string;
  /** KR: 10-digit business registration number. Elsewhere: company number, VAT or LEI as given. */
  registrationNumber: string;
  /** KR only, as on the certificate (NTS authenticity check). */
  representativeName: string | null;
  /** KR only, YYYY-MM-DD. */
  openingDate: string | null;
  createdAt: string;
  updatedAt: string;
}

/** One-time code sent to a company-domain email to confirm the person works there. Server-only (no client access). */
export interface VerificationChallenge {
  id: string;
  subjectType: "company" | "buyer";
  subjectId: string;
  userId: string;
  email: string;
  /** SHA-256 of `${id}:${code}`; the code itself is never stored. */
  codeHash: string;
  expiresAt: string;
  attempts: number;
  usedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Post-meeting feedback from each party (match fit, interpreting quality). */
export interface MeetingFeedback {
  id: string;
  meetingId: string;
  role: "EXPORTER" | "BUYER";
  userId: string;
  meetingHeld: boolean;
  /** 1–5, null = no answer */
  matchFit: number | null;
  translationQuality: number | null;
  translationProblems: string;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

/** Business-policy knobs for the meeting guarantee. Values are set by ops; null = not defined yet. */
export interface MeetingGuaranteePolicy {
  enabled: boolean;
  windowDays: number | null;
  maxRearrangements: number | null;
  refundPolicy: string;
}

export interface Company {
  id: string;
  industry: Industry;
  name: string;
  nameEn: string;
  brandName: string;
  logoUrl?: string | null;
  /** Wide brand image shown at the top of the profile (uploaded by the company). */
  coverUrl?: string | null;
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
  businessType?: CompanyBusinessType | null;
  catalogUrl?: string;
  /** null = not decided / negotiable */
  moqNegotiable?: boolean | null;
  sampleAvailable?: boolean | null;
  salesTrackRecord?: string;
  exclusiveTerritories?: ExclusiveTerritory[];
  registrationReadiness?: CountryReadiness[];
  preferredBuyerTypes?: BuyerType[];
  visibility?: VisibilitySettings;
  /** Provenance of auto-filled fields (field name → origin). */
  fieldOrigins?: Record<string, FieldOrigin>;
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
  logoUrl?: string | null;
  buyerType: BuyerType;
  description: string;
  distributionCountries: string[];
  channels: Channel[];
  brandsCarried: string[];
  /** Retailers / accounts the buyer supplies (self-declared). */
  keyAccounts?: string[];
  /** Number of stores operated or supplied (self-declared); null = not given. */
  storeCount?: number | null;
  preferredCategories: ProductCategory[];
  /** Buyer's own words for a product type outside the listed categories ("기타"), e.g. "nail care". Shown to brands; not scored. */
  preferredCategoryOther?: string;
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
  /** Buys and holds stock itself (vs. agent / marketplace). null = unknown */
  purchasesDirectly?: boolean | null;
  /** Legal entity that actually places purchase orders, if different. */
  orderingEntity?: string;
  purchaseTiming?: PurchaseTiming | null;
  importTrackRecord?: string;
  companyDeck?: FileRef | null;
  visibility?: VisibilitySettings;
  fieldOrigins?: Record<string, FieldOrigin>;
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
  trialSupply?: TrialSupply | null;
  trialMinimum?: number | null;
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

/** Step-by-step setup after sign-up. id = the user's profile id. Rows exist only for accounts that started the new setup. */
export interface OnboardingProgress {
  id: string;
  role: "EXPORTER" | "BUYER";
  /** Index of the step to resume at (0-5). */
  step: number;
  /** Step keys finished or skipped, e.g. "company", "products:skipped". */
  doneSteps: string[];
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A counterpart an exporter (buyer) or buyer (brand) saved to come back to. Private to the user who saved it. */
export interface SavedPartner {
  id: string;
  userId: string;
  kind: "BUYER" | "COMPANY";
  targetId: string;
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
  bundlePayment?: "PENDING" | "PAID" | "SIMULATED" | null;
  /** One-way digest of the external payment reference, for duplicate detection. */
  bundlePaymentDigest?: string | null;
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
  /** When the meeting reached SCHEDULED (for "time to confirm" metrics). */
  confirmedAt?: string | null;
  /** Ops cost recorded by admins for this meeting (USD), for cost-per-meeting metrics. */
  opsCostUsd?: number | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MeetingMessage {
  id: string;
  meetingId: string;
  senderRole: Role;
  senderName: string;
  /** What the sender wrote (original language). */
  body: string;
  /** The same message in the recipient's language, made when sent; null when not needed or not available. */
  translation?: { lang: string; text: string } | null;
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

// ─── Post-meeting AI agent ────────────────────────────────────────────
/**
 * What the agent can do. Internal kinds run at once (status DONE); kinds that reach the buyer
 * wait for the exporter's OK (needsConfirm). The agent never confirms an order.
 */
export type AgentActionKind =
  | "SEND_DOCUMENTS"   // share registered files (certificates, catalog, product docs) with the buyer
  | "SEND_QUOTE"       // send a price offer built from the registered product price
  | "SEND_MESSAGE"     // send a short message to the buyer (questions, thanks, requests)
  | "PROPOSE_MEETING"  // propose a follow-up meeting at times that fit the buyer
  | "CREATE_TASK"      // add a to-do for the exporter
  | "REMIND";          // something only a person can do (ship samples, upload a missing file) — a checklist with a due date

export interface AgentSuggestion {
  id: string;
  meetingId: string;
  dealId?: string | null;
  companyId: string;
  buyerId: string;
  kind: AgentActionKind;
  /** Short title shown on the card, e.g. "등록된 CPNP 인증서를 보낼까요?" */
  title: { ko: string; en: string };
  /** Why the agent suggests it (what was said in the meeting). */
  reason: { ko: string; en: string };
  /** Quote from the meeting that triggered it, and transcript segment ids. */
  evidence: { quote: string; segmentIds: string[] };
  /** Kind-specific, server-validated values (file names, product id, price, message text, times, checklist …). */
  payload: Record<string, unknown>;
  needsConfirm: boolean;
  status: "PROPOSED" | "DONE" | "DISMISSED" | "FAILED";
  /** Plain-language result after running (e.g. "바이어에게 보냈어요"). */
  result?: { ko: string; en: string } | null;
  provider: "DEMO_RULES" | "OPENAI";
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
  | "SUMMARY_READY"
  | "AGENT_SUGGESTIONS";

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
  meetingGuarantee?: MeetingGuaranteePolicy;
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
  kind: "TRANSLATION_SESSION" | "SUMMARY" | "AGENT" | "LIVEKIT_TOKEN" | "EMAIL" | "VERIFY" | "ASSISTANT" | "EXTRACT" | "SPECIALIST_SEGMENT" | "TTS";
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
  buyer_demands: BuyerDemand;
  verification_records: VerificationRecord;
  meeting_feedback: MeetingFeedback;
  agent_suggestions: AgentSuggestion;
  onboarding_progress: OnboardingProgress;
  saved_partners: SavedPartner;
  verification_challenges: VerificationChallenge;
  business_identities: BusinessIdentity;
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
