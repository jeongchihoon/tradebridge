import type {
  BuyerType, Channel, DealStage, GlossaryCategory, MeetingStatus, ProductCategory, RewardStatus, TradeTermField, Locale,
} from "@/types/domain";

type L = { ko: string; en: string };

export const CATEGORY_LABELS: Record<ProductCategory, L> = {
  SKINCARE: { ko: "스킨케어", en: "Skincare" },
  MAKEUP: { ko: "메이크업", en: "Makeup" },
  SUNCARE: { ko: "선케어", en: "Sun care" },
  HAIRCARE: { ko: "헤어케어", en: "Hair care" },
  BODYCARE: { ko: "바디케어", en: "Body care" },
  CLEANSING: { ko: "클렌징", en: "Cleansing" },
  MASK_PACK: { ko: "마스크팩", en: "Masks & packs" },
  MENS: { ko: "남성 화장품", en: "Men's grooming" },
  FRAGRANCE: { ko: "향수", en: "Fragrance" },
};

export const CHANNEL_LABELS: Record<Channel, L> = {
  ONLINE_MARKETPLACE: { ko: "온라인 마켓플레이스", en: "Online marketplace" },
  OWN_ECOMMERCE: { ko: "자사몰", en: "Own e-commerce" },
  OFFLINE_RETAIL: { ko: "오프라인 리테일", en: "Offline retail" },
  DRUGSTORE: { ko: "드럭스토어", en: "Drugstore" },
  DEPARTMENT_STORE: { ko: "백화점", en: "Department store" },
  DUTY_FREE: { ko: "면세점", en: "Duty free" },
  WHOLESALE: { ko: "도매", en: "Wholesale" },
  SALON_SPA: { ko: "살롱·스파", en: "Salon & spa" },
  SOCIAL_COMMERCE: { ko: "소셜 커머스", en: "Social commerce" },
};

export const BUYER_TYPE_LABELS: Record<BuyerType, L> = {
  IMPORTER: { ko: "수입사", en: "Importer" },
  DISTRIBUTOR: { ko: "유통사", en: "Distributor" },
  WHOLESALER: { ko: "도매업체", en: "Wholesaler" },
  RETAILER: { ko: "소매업체", en: "Retailer" },
  ECOMMERCE: { ko: "이커머스", en: "E-commerce" },
};

export const MEETING_STATUS_LABELS: Record<MeetingStatus, L> = {
  REQUESTED: { ko: "요청됨", en: "Requested" },
  ACCEPTED: { ko: "수락됨", en: "Accepted" },
  DECLINED: { ko: "거절됨", en: "Declined" },
  RESCHEDULE_REQUESTED: { ko: "일정 변경 요청", en: "Reschedule requested" },
  SCHEDULED: { ko: "일정 확정", en: "Scheduled" },
  IN_PROGRESS: { ko: "진행 중", en: "In progress" },
  COMPLETED: { ko: "완료", en: "Completed" },
  CANCELLED: { ko: "취소됨", en: "Cancelled" },
  NO_SHOW: { ko: "노쇼", en: "No-show" },
  EXPIRED: { ko: "응답 기한 만료", en: "Expired" },
};

export const DEAL_STAGES: DealStage[] = [
  "MEETING_DONE", "QUOTE_REQUESTED", "QUOTE_SENT", "SAMPLE_REQUESTED", "SAMPLE_SENT",
  "NEGOTIATION", "CONTRACT_REVIEW", "ORDER_CONFIRMED", "CLOSED",
];

export const DEAL_STAGE_LABELS: Record<DealStage, L> = {
  MEETING_DONE: { ko: "미팅 완료", en: "Meeting done" },
  QUOTE_REQUESTED: { ko: "견적 요청", en: "Quote requested" },
  QUOTE_SENT: { ko: "견적 전달", en: "Quote sent" },
  SAMPLE_REQUESTED: { ko: "샘플 요청", en: "Sample requested" },
  SAMPLE_SENT: { ko: "샘플 발송", en: "Sample sent" },
  NEGOTIATION: { ko: "거래조건 협의", en: "Negotiation" },
  CONTRACT_REVIEW: { ko: "계약 검토", en: "Contract review" },
  ORDER_CONFIRMED: { ko: "주문 확정", en: "Order confirmed" },
  CLOSED: { ko: "거래 종료", en: "Closed" },
};

export const REWARD_STATUS_LABELS: Record<RewardStatus, L> = {
  PENDING_ATTENDANCE: { ko: "참석 확인 대기", en: "Awaiting attendance" },
  ELIGIBLE: { ko: "지급 대상", en: "Eligible" },
  APPROVED: { ko: "지급 승인", en: "Approved" },
  PAID: { ko: "지급 완료", en: "Paid" },
  VOID: { ko: "무효", en: "Void" },
};

export const TRADE_TERM_LABELS: Record<TradeTermField, L> = {
  product: { ko: "제품", en: "Product" },
  unitPrice: { ko: "공급 단가", en: "Unit price" },
  currency: { ko: "통화", en: "Currency" },
  quantity: { ko: "주문 수량", en: "Quantity" },
  moq: { ko: "MOQ", en: "MOQ" },
  incoterms: { ko: "인코텀즈", en: "Incoterms" },
  deliveryDate: { ko: "납품일", en: "Delivery date" },
  leadTime: { ko: "리드타임", en: "Lead time" },
  paymentTerms: { ko: "결제조건", en: "Payment terms" },
  sampleRequested: { ko: "샘플 요청", en: "Sample requested" },
  requiredDocuments: { ko: "필요 서류", en: "Required documents" },
  exclusivity: { ko: "독점 조건", en: "Exclusivity" },
};

export const GLOSSARY_CATEGORY_LABELS: Record<GlossaryCategory, L> = {
  INGREDIENT: { ko: "성분", en: "Ingredient" },
  INDUSTRY: { ko: "산업 용어", en: "Industry" },
  TRADE: { ko: "무역", en: "Trade" },
  CERTIFICATION: { ko: "인증·규제", en: "Certification" },
  BRAND: { ko: "브랜드", en: "Brand" },
  PRODUCT: { ko: "제품", en: "Product" },
  SPEC: { ko: "사양", en: "Spec" },
};

export const COUNTRIES: Record<string, L> = {
  KR: { ko: "대한민국", en: "South Korea" },
  US: { ko: "미국", en: "United States" },
  CA: { ko: "캐나다", en: "Canada" },
  JP: { ko: "일본", en: "Japan" },
  VN: { ko: "베트남", en: "Vietnam" },
  AE: { ko: "아랍에미리트", en: "UAE" },
  SA: { ko: "사우디아라비아", en: "Saudi Arabia" },
  SG: { ko: "싱가포르", en: "Singapore" },
  TH: { ko: "태국", en: "Thailand" },
  MY: { ko: "말레이시아", en: "Malaysia" },
  ID: { ko: "인도네시아", en: "Indonesia" },
  PH: { ko: "필리핀", en: "Philippines" },
  AU: { ko: "호주", en: "Australia" },
  GB: { ko: "영국", en: "United Kingdom" },
  DE: { ko: "독일", en: "Germany" },
  FR: { ko: "프랑스", en: "France" },
  MX: { ko: "멕시코", en: "Mexico" },
  TW: { ko: "대만", en: "Taiwan" },
};

export const CERTIFICATIONS = ["CGMP", "ISO 22716", "ISO 9001", "CPNP", "MoCRA", "FDA Registered", "Halal", "Vegan", "EWG Verified", "Cruelty-free", "PIF", "COA", "MSDS"];

export const label = (l: L, locale: Locale) => l[locale] ?? l.en;
export const countryName = (code: string, locale: Locale) => COUNTRIES[code]?.[locale] ?? code;
