/**
 * DEMO seed. ALL companies, buyers, people and products below are FICTIONAL and exist only
 * for demonstration. They are flagged `isDemo: true` and shown with a DEMO badge.
 * Dates are generated relative to `now` so upcoming meetings stay upcoming.
 */
import type {
  Buyer, BuyerType, Channel, Company, Currency, Deal, DealActivity, GlossaryTerm, Meeting, Notification, Product,
  ProductCategory, Reward, SampleRequest, QuotationRequest, Task, TranscriptSegment, TranslationIssue, ExtractedTradeTerm, MeetingConsent, Collections,
} from "@/types/domain";
import { emptySnapshot, type DataSnapshot } from "@/lib/repositories/memory";
import { withCheckDigit } from "@/features/verification/rules";
import { CATEGORY_LABELS, CHANNEL_LABELS } from "@/config/catalog";
import { DEFAULT_MATCHING_WEIGHTS, DEFAULT_RESPONSE_HOURS, DEFAULT_REWARD_POLICY } from "@/config/matching";
import { verifyTranslation } from "@/features/translation/verify";
import { extractTradeTerms } from "@/features/translation/extract";
import { buildMeetingGlossary } from "@/features/glossary/build";
import { buildRuleSummary } from "@/features/summaries/rules";
import { DEMO_SCENARIO } from "./scenario";

/** Deterministic UUID-shaped ids so the same seed can be exported to SQL. */
export const did = (type: number, n: number) => `${String(type).padStart(8, "0")}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const T = { company: 1, buyer: 2, product: 3, meeting: 4, deal: 5, term: 6, profile: 7, misc: 9 };

type CompanyRow = [string, string, string, string, string, number, ProductCategory[], string[], string[], Channel[], number, string[], string, string];
// name, nameEn, brand, location, desc, founded, categories, currentExport, target, channels, capacity, certs, contactName, contactEmail
const COMPANIES: CompanyRow[] = [
  ["한울랩", "Hanul Lab", "HANUL LAB", "경기 성남시", "피부 장벽 케어에 집중하는 더마 스킨케어 브랜드입니다. 병풀·세라마이드 기반 처방을 자체 연구소에서 개발합니다.", 2017, ["SKINCARE"], ["JP", "SG"], ["CA", "US", "VN", "AE"], ["DRUGSTORE", "ONLINE_MARKETPLACE", "OFFLINE_RETAIL"], 120000, ["CGMP", "ISO 22716", "CPNP", "Vegan"], "김지현", "jihyun.kim@hanullab.example"],
  ["서리담", "Seoridam", "SEORIDAM", "충북 청주시", "인삼·쑥 등 한방 원료를 현대적으로 재해석한 프리미엄 한방 스킨케어.", 2012, ["SKINCARE", "MASK_PACK"], ["CN", "TW"], ["AE", "SA", "US", "SG"], ["DEPARTMENT_STORE", "DUTY_FREE", "OWN_ECOMMERCE"], 60000, ["CGMP", "ISO 22716", "Halal"], "박서윤", "seoyun.park@seoridam.example"],
  ["모아글로우", "Moaglow", "MOAGLOW", "서울 성동구", "MZ세대를 위한 컬러 메이크업. 쿠션, 틴트, 아이 팔레트를 주력으로 합니다.", 2019, ["MAKEUP"], ["VN", "TH"], ["US", "CA", "MX", "VN"], ["SOCIAL_COMMERCE", "ONLINE_MARKETPLACE", "DRUGSTORE"], 200000, ["CGMP", "Cruelty-free"], "이도현", "dohyun.lee@moaglow.example"],
  ["선데이브릭", "Sunday Brick", "SUNDAY BRICK", "인천 연수구", "가볍고 백탁 없는 선케어 전문 브랜드. 무기자차/혼합자차 라인업.", 2018, ["SUNCARE"], ["JP"], ["CA", "AU", "US", "SG"], ["DRUGSTORE", "OFFLINE_RETAIL"], 150000, ["CGMP", "ISO 22716", "FDA Registered"], "최민준", "minjun.choi@sundaybrick.example"],
  ["결채", "Gyeolchae", "GYEOLCHAE", "서울 마포구", "두피 과학 기반 헤어케어. 탈모 증상 완화 기능성 샴푸와 트리트먼트.", 2016, ["HAIRCARE"], ["VN"], ["JP", "TH", "MY", "ID"], ["SALON_SPA", "DRUGSTORE", "ONLINE_MARKETPLACE"], 80000, ["CGMP", "Halal"], "정하은", "haeun.jung@gyeolchae.example"],
  ["바다숨", "Badasum", "BADASUM", "부산 해운대구", "해양 심층수와 해조류 추출물을 담은 시트 마스크 및 워시오프 팩.", 2015, ["MASK_PACK"], ["US"], ["JP", "VN", "PH", "AE"], ["WHOLESALE", "DRUGSTORE", "ONLINE_MARKETPLACE"], 500000, ["CGMP", "ISO 22716"], "강지우", "jiwoo.kang@badasum.example"],
  ["이로운결", "Iroungyeol", "IROUN", "경기 화성시", "비건 인증 약산성 클렌징 전문 브랜드.", 2020, ["CLEANSING"], [], ["US", "GB", "DE", "CA"], ["OWN_ECOMMERCE", "ONLINE_MARKETPLACE", "OFFLINE_RETAIL"], 90000, ["Vegan", "EWG Verified", "CPNP"], "윤서아", "seoa.yoon@iroun.example"],
  ["단정", "Danjeong", "DANJEONG MEN", "서울 강남구", "남성을 위한 올인원 스킨케어와 쉐이빙 라인.", 2014, ["MENS", "SKINCARE"], ["SG"], ["AE", "SA", "US"], ["DEPARTMENT_STORE", "DUTY_FREE", "ONLINE_MARKETPLACE"], 70000, ["CGMP"], "한준서", "junseo.han@danjeong.example"],
  ["포근바디", "Pogeun Body", "POGEUN", "대구 달서구", "민감 피부 가족을 위한 저자극 바디로션과 바디워시.", 2013, ["BODYCARE"], ["VN", "MY"], ["VN", "TH", "PH", "ID"], ["WHOLESALE", "OFFLINE_RETAIL", "DRUGSTORE"], 300000, ["CGMP", "ISO 9001"], "오유진", "yujin.oh@pogeun.example"],
  ["그린노트", "Green Note", "GREEN NOTE", "제주 제주시", "제주 식물 원료를 활용한 니치 향수와 헤어 퍼퓸.", 2021, ["FRAGRANCE"], [], ["JP", "US", "FR"], ["DEPARTMENT_STORE", "OWN_ECOMMERCE"], 20000, [], "문채원", "chaewon.moon@greennote.example"],
];

/** English location and description for each company above (buyers read these; same order as COMPANIES). */
const COMPANY_EN: [string, string][] = [
  ["Seongnam, Gyeonggi", "Derma skincare brand focused on skin-barrier care. Its in-house lab develops formulas built on centella and ceramide."],
  ["Cheongju, Chungbuk", "Premium skincare that gives Korean herbal ingredients such as ginseng and mugwort a modern formula."],
  ["Seongdong-gu, Seoul", "Color makeup led by cushions, lip tints and eye palettes."],
  ["Yeonsu-gu, Incheon", "Sun care specialist with light mineral and hybrid sunscreens that leave no white cast."],
  ["Mapo-gu, Seoul", "Scalp-science hair care, including functional shampoos and treatments that relieve hair-loss symptoms."],
  ["Haeundae-gu, Busan", "Sheet masks and wash-off packs made with deep-sea water and seaweed extracts."],
  ["Hwaseong, Gyeonggi", "Vegan-certified, low-pH cleansing specialist."],
  ["Gangnam-gu, Seoul", "All-in-one skincare and shaving products for men."],
  ["Dalseo-gu, Daegu", "Gentle body lotions and body washes for families with sensitive skin."],
  ["Jeju", "Niche perfumes and hair perfumes made with Jeju botanicals."],
];

/** English differentiator for each product below (same order as PRODUCTS). */
const PRODUCT_DIFF_EN = [
  "40% centella asiatica extract", "Five types of hyaluronic acid", "10% niacinamide, functional brightening", "Embossed double-sided pads",
  "Fermented six-year-old red ginseng", "Ganghwa mugwort", "Retinol with a herbal complex", "21 shades", "12-hour wear", "Nine neutral shades",
  "Mineral filters with no white cast", "Clear stick texture", "Lavender tone-up", "Functional shampoo that relieves hair-loss symptoms",
  "Protein care for damaged hair", "Cooling tonic", "Deep-sea water base", "Clears pores", "Firming care", "pH 5.5", "Balm with ceramide", "0.5% BHA",
  "Toner, lotion and serum in one", "Cooling shaving gel", "Tone-up cushion for men", "Gentle for the whole family", "Fragrance-free option", "Gift set",
  "Jeju green tea accord", "With camellia oil", "Portable solid perfume", "Gentle retinol formula", "Mineral sunscreen for kids",
];

type ProductRow = [number, string, string, ProductCategory, string[], string, number | null, Currency, number, number, boolean, string[], string];
// companyIdx, name, nameEn, category, keyIngredients, volume, price, currency, moq, leadDays, sample, certs, differentiator
const PRODUCTS: ProductRow[] = [
  [0, "시카 배리어 크림", "Cica Barrier Cream", "SKINCARE", ["Centella Asiatica", "Ceramide", "Panthenol"], "50ml", 3.2, "USD", 1500, 28, true, ["CPNP", "Vegan"], "병풀 추출물 40% 고함량"],
  [0, "세라마이드 수분 토너", "Ceramide Hydra Toner", "SKINCARE", ["Ceramide", "Hyaluronic Acid"], "200ml", 2.6, "USD", 2000, 28, true, ["CPNP"], "5중 히알루론산"],
  [0, "나이아신아마이드 10 세럼", "Niacinamide 10 Serum", "SKINCARE", ["Niacinamide", "Panthenol"], "30ml", 3.8, "USD", 1000, 35, true, ["CPNP", "Vegan"], "나이아신아마이드 10% 미백 기능성"],
  [0, "시카 진정 패드", "Cica Calming Pad", "SKINCARE", ["Centella Asiatica", "Panthenol"], "70매", 4.1, "USD", 1500, 30, false, [], "엠보 양면 패드"],
  [1, "인삼 에센스", "Ginseng First Essence", "SKINCARE", ["Ginseng Extract", "Niacinamide"], "150ml", 9.5, "USD", 500, 45, true, ["Halal"], "6년근 홍삼 발효"],
  [1, "쑥 진정 마스크", "Mugwort Calming Mask", "MASK_PACK", ["Mugwort", "Centella Asiatica"], "25g x 10", 6.0, "USD", 1000, 30, true, ["Halal"], "강화 사자발쑥 사용"],
  [1, "한방 리페어 크림", "Herbal Repair Cream", "SKINCARE", ["Ginseng Extract", "Retinol"], "60ml", null, "USD", 500, 45, true, ["Halal"], "레티놀 + 한방 복합물"],
  [2, "글로우 쿠션 SPF50+", "Glow Cushion SPF50+", "MAKEUP", ["Niacinamide", "Hyaluronic Acid"], "15g", 4.5, "USD", 3000, 40, true, ["Cruelty-free"], "21가지 셰이드"],
  [2, "벨벳 립 틴트", "Velvet Lip Tint", "MAKEUP", ["Jojoba Oil"], "4g", 1.9, "USD", 5000, 35, true, ["Cruelty-free"], "12시간 지속"],
  [2, "데일리 아이 팔레트", "Daily Eye Palette", "MAKEUP", ["Mica"], "8g", 3.7, "USD", 3000, 45, false, [], "9구 뉴트럴 팔레트"],
  [3, "에어리 선크림 SPF50+ PA++++", "Airy Sun Cream SPF50+ PA++++", "SUNCARE", ["Zinc Oxide", "Centella Asiatica"], "50ml", 2.9, "USD", 2000, 30, true, ["FDA Registered"], "백탁 없는 무기자차"],
  [3, "선 스틱", "Clear Sun Stick", "SUNCARE", ["Niacinamide"], "20g", 3.1, "USD", 2000, 30, true, ["FDA Registered"], "투명 스틱 제형"],
  [3, "톤업 선 에센스", "Tone-up Sun Essence", "SUNCARE", ["Niacinamide", "Hyaluronic Acid"], "50ml", 3.4, "USD", 1500, 35, true, [], "라벤더 톤업"],
  [4, "두피 스케일링 샴푸", "Scalp Scaling Shampoo", "HAIRCARE", ["Salicylic Acid", "Panthenol"], "500ml", 4.8, "USD", 1000, 30, true, ["Halal"], "탈모 증상 완화 기능성"],
  [4, "단백질 헤어 트리트먼트", "Protein Hair Treatment", "HAIRCARE", ["Keratin", "Panthenol"], "300ml", 4.2, "USD", 1000, 30, true, [], "손상모 단백질 케어"],
  [4, "두피 토닉", "Scalp Tonic", "HAIRCARE", ["Panthenol", "Niacinamide"], "100ml", 5.5, "USD", 800, 30, false, ["Halal"], "쿨링 토닉"],
  [5, "해양 수분 시트마스크", "Deep Sea Hydra Sheet Mask", "MASK_PACK", ["Hyaluronic Acid", "Seaweed Extract"], "25ml x 10", 0.45, "USD", 20000, 25, true, ["ISO 22716"], "해양 심층수 베이스"],
  [5, "머드 워시오프 팩", "Marine Mud Wash-off Pack", "MASK_PACK", ["Kaolin", "Seaweed Extract"], "100g", 2.2, "USD", 5000, 30, true, [], "모공 클리어"],
  [5, "콜라겐 시트마스크", "Marine Collagen Sheet Mask", "MASK_PACK", ["Collagen", "Ceramide"], "25ml x 10", 0.55, "USD", 20000, 25, true, [], "탄력 케어"],
  [6, "약산성 젤 클렌저", "Low pH Gel Cleanser", "CLEANSING", ["Centella Asiatica", "Panthenol"], "150ml", 2.4, "USD", 2000, 30, true, ["Vegan", "EWG Verified", "CPNP"], "pH 5.5"],
  [6, "클렌징 밤", "Melting Cleansing Balm", "CLEANSING", ["Ceramide"], "100ml", 3.6, "USD", 1500, 35, true, ["Vegan", "CPNP"], "세라마이드 함유 밤"],
  [6, "BHA 폼 클렌저", "BHA Foam Cleanser", "CLEANSING", ["Salicylic Acid"], "150ml", 2.1, "USD", 2000, 30, true, ["Vegan"], "BHA 0.5%"],
  [7, "올인원 플루이드", "All-in-one Fluid", "MENS", ["Niacinamide", "Panthenol"], "150ml", 5.2, "USD", 1000, 35, true, [], "토너·로션·세럼 일체형"],
  [7, "쉐이빙 젤", "Smooth Shaving Gel", "MENS", ["Aloe Vera"], "200ml", 2.8, "USD", 2000, 30, true, [], "쿨링 쉐이빙 젤"],
  [7, "옴므 선 쿠션", "Homme Sun Cushion", "MENS", ["Zinc Oxide"], "15g", 4.9, "USD", 1500, 40, false, [], "남성 톤업 쿠션"],
  [8, "민감 바디로션", "Sensitive Body Lotion", "BODYCARE", ["Ceramide", "Panthenol"], "400ml", 3.0, "USD", 3000, 30, true, ["ISO 9001"], "가족 저자극"],
  [8, "약산성 바디워시", "Gentle Body Wash", "BODYCARE", ["Panthenol"], "500ml", 2.5, "USD", 3000, 30, true, ["ISO 9001"], "무향 옵션"],
  [8, "핸드크림 3종 세트", "Hand Cream Trio", "BODYCARE", ["Shea Butter", "Ceramide"], "50ml x 3", 3.9, "USD", 2000, 30, true, [], "선물 세트"],
  [9, "제주 녹차 오드퍼퓸", "Jeju Green Tea Eau de Parfum", "FRAGRANCE", ["Green Tea"], "50ml", 12.0, "USD", 300, 60, true, [], "제주 녹차 어코드"],
  [9, "헤어 퍼퓸 미스트", "Hair Perfume Mist", "FRAGRANCE", ["Camellia Oil"], "80ml", null, "USD", 500, 45, true, [], "동백 오일 함유"],
  [9, "고체 향수", "Solid Perfume Balm", "FRAGRANCE", ["Beeswax"], "10g", 5.5, "USD", 500, 45, false, [], "휴대용 고체 향수"],
  [1, "인삼 아이크림", "Ginseng Eye Cream", "SKINCARE", ["Ginseng Extract", "Retinol"], "25ml", 7.8, "USD", 500, 45, true, ["Halal"], "레티놀 저자극 처방"],
  [3, "키즈 선로션", "Kids Mild Sun Lotion", "SUNCARE", ["Zinc Oxide", "Panthenol"], "80ml", 3.3, "USD", 2000, 30, true, ["FDA Registered"], "무기자차 키즈 전용"],
];

type BuyerRow = [string, string, BuyerType, string[], Channel[], ProductCategory[], [number | null, number | null], [number | null, number | null], string[], string, string, string, "ACTIVE" | "APPLIED" | "NONE" | "PAUSED", "VERIFIED" | "IN_REVIEW" | "UNVERIFIED", [number, number, number, number], string, string[]];
// company, country, type, distribution, channels, cats, price[min,max] USD, moq[min,max], requiredCerts, contactName, email, tz, partner, verification, stats[req,resp,held,noShow], purpose, mustHaveCerts
const BUYERS: BuyerRow[] = [
  ["Maple Glow Distribution", "CA", "DISTRIBUTOR", ["CA", "US"], ["DRUGSTORE", "OFFLINE_RETAIL", "ONLINE_MARKETPLACE"], ["SKINCARE", "SUNCARE", "CLEANSING"], [1.5, 6], [500, 3000], ["CPNP"], "Olivia Tremblay", "olivia@mapleglow.example", "America/Toronto", "ACTIVE", "VERIFIED", [14, 13, 9, 0], "Expanding derma skincare shelf in 120 Canadian drugstores", []],
  ["Pacific Beauty Supply", "US", "IMPORTER", ["US"], ["ONLINE_MARKETPLACE", "SOCIAL_COMMERCE"], ["SKINCARE", "MAKEUP", "MASK_PACK"], [1, 8], [1000, 10000], ["MoCRA"], "Daniel Brooks", "daniel@pacificbeauty.example", "America/Los_Angeles", "ACTIVE", "VERIFIED", [22, 18, 12, 1], "Amazon & TikTok Shop K-beauty assortment", []],
  ["Sakura Cosmetics Trading", "JP", "IMPORTER", ["JP"], ["DRUGSTORE", "ONLINE_MARKETPLACE"], ["SKINCARE", "HAIRCARE", "MASK_PACK"], [2, 10], [500, 5000], [], "Yuki Tanaka", "yuki@sakuratrading.example", "Asia/Tokyo", "ACTIVE", "VERIFIED", [9, 8, 6, 0], "Drugstore chain private assortment", []],
  ["Saigon Glow Co.", "VN", "DISTRIBUTOR", ["VN", "KH"], ["OFFLINE_RETAIL", "SOCIAL_COMMERCE", "WHOLESALE"], ["SKINCARE", "BODYCARE", "MAKEUP"], [1, 5], [1000, 5000], [], "Nguyen Minh Anh", "minhanh@saigonglow.example", "Asia/Ho_Chi_Minh", "ACTIVE", "VERIFIED", [11, 9, 7, 1], "Nationwide retail & livestream", []],
  ["Desert Bloom Trading LLC", "AE", "DISTRIBUTOR", ["AE", "SA", "QA", "KW"], ["DEPARTMENT_STORE", "DUTY_FREE"], ["SKINCARE", "FRAGRANCE", "MENS"], [3, 20], [300, 2000], ["Halal"], "Omar Haddad", "omar@desertbloom.example", "Asia/Dubai", "ACTIVE", "VERIFIED", [7, 3, 2, 1], "Premium GCC department stores", ["Halal"]],
  ["Northern Leaf Retail", "CA", "RETAILER", ["CA"], ["OWN_ECOMMERCE", "OFFLINE_RETAIL"], ["CLEANSING", "SKINCARE"], [1.5, 5], [300, 1500], ["Vegan"], "Emma Leblanc", "emma@northernleaf.example", "America/Vancouver", "APPLIED", "IN_REVIEW", [0, 0, 0, 0], "Clean beauty boutique chain", ["Vegan"]],
  ["Lion City Beauty Hub", "SG", "WHOLESALER", ["SG", "MY", "ID"], ["WHOLESALE", "ONLINE_MARKETPLACE"], ["SKINCARE", "SUNCARE", "MASK_PACK"], [0.4, 6], [2000, 30000], [], "Tan Wei Ling", "weiling@lioncity.example", "Asia/Singapore", "ACTIVE", "VERIFIED", [16, 14, 10, 0], "Regional e-commerce wholesale", []],
  ["Bangkok Bloom", "TH", "DISTRIBUTOR", ["TH"], ["DRUGSTORE", "SALON_SPA"], ["HAIRCARE", "BODYCARE", "SKINCARE"], [1, 6], [500, 3000], ["Halal"], "Somchai Wong", "somchai@bangkokbloom.example", "Asia/Bangkok", "ACTIVE", "VERIFIED", [8, 6, 4, 1], "Salon & drugstore distribution", []],
  ["Aussie Sunshine Supply", "AU", "IMPORTER", ["AU", "NZ"], ["DRUGSTORE", "OFFLINE_RETAIL"], ["SUNCARE", "SKINCARE"], [2, 6], [1000, 5000], ["FDA Registered"], "Chloe Martin", "chloe@aussiesun.example", "Australia/Sydney", "NONE", "VERIFIED", [5, 4, 3, 0], "TGA-compliant sun care range", []],
  ["London K-Edit", "GB", "RETAILER", ["GB", "IE"], ["OWN_ECOMMERCE", "DEPARTMENT_STORE"], ["SKINCARE", "CLEANSING", "MAKEUP"], [2, 9], [300, 2000], ["CPNP"], "Harriet Shaw", "harriet@kedit.example", "Europe/London", "ACTIVE", "VERIFIED", [6, 5, 3, 0], "Curated K-beauty edit for UK", ["CPNP"]],
  ["Riyadh Grooming Co.", "SA", "DISTRIBUTOR", ["SA", "AE"], ["DEPARTMENT_STORE", "ONLINE_MARKETPLACE"], ["MENS", "FRAGRANCE"], [3, 15], [500, 3000], ["Halal"], "Faisal Al-Qahtani", "faisal@riyadhgrooming.example", "Asia/Riyadh", "APPLIED", "UNVERIFIED", [0, 0, 0, 0], "Men's grooming expansion", ["Halal"]],
  ["Manila Beauty Mart", "PH", "WHOLESALER", ["PH"], ["WHOLESALE", "SOCIAL_COMMERCE"], ["MASK_PACK", "BODYCARE"], [0.3, 4], [5000, 50000], [], "Maria Santos", "maria@manilabeauty.example", "Asia/Manila", "ACTIVE", "VERIFIED", [10, 7, 5, 2], "Mass-market sheet masks", []],
  ["Jakarta Halal Beauty", "ID", "DISTRIBUTOR", ["ID", "MY"], ["DRUGSTORE", "ONLINE_MARKETPLACE"], ["HAIRCARE", "SKINCARE", "BODYCARE"], [1, 6], [1000, 8000], ["Halal"], "Putri Rahma", "putri@jakartahalal.example", "Asia/Jakarta", "ACTIVE", "IN_REVIEW", [3, 3, 2, 0], "Halal-certified assortment", ["Halal"]],
  ["Kuala Lumpur Glow", "MY", "RETAILER", ["MY"], ["OFFLINE_RETAIL", "OWN_ECOMMERCE"], ["SKINCARE", "HAIRCARE"], [1.5, 7], [300, 2000], [], "Aisyah Rahman", "aisyah@klglow.example", "Asia/Kuala_Lumpur", "NONE", "UNVERIFIED", [0, 0, 0, 0], "Mall-based beauty concept store", []],
  ["Berlin Clean Cosmetics", "DE", "IMPORTER", ["DE", "AT", "CH"], ["OWN_ECOMMERCE", "DRUGSTORE"], ["CLEANSING", "SKINCARE"], [1.5, 6], [1000, 5000], ["CPNP", "Vegan"], "Lena Fischer", "lena@berlinclean.example", "Europe/Berlin", "ACTIVE", "VERIFIED", [4, 4, 2, 0], "EU clean beauty import", ["CPNP"]],
  ["Paris Atelier Parfum", "FR", "RETAILER", ["FR"], ["DEPARTMENT_STORE"], ["FRAGRANCE"], [8, 30], [100, 1000], [], "Camille Laurent", "camille@atelierparfum.example", "Europe/Paris", "NONE", "VERIFIED", [2, 1, 1, 0], "Niche fragrance counters", []],
  ["Mexico Belleza Directa", "MX", "DISTRIBUTOR", ["MX"], ["SOCIAL_COMMERCE", "ONLINE_MARKETPLACE", "DRUGSTORE"], ["MAKEUP", "SKINCARE"], [1, 5], [2000, 10000], [], "Sofia Hernández", "sofia@bellezadirecta.example", "America/Mexico_City", "ACTIVE", "VERIFIED", [7, 6, 4, 0], "LATAM social commerce", []],
  ["Taipei Beauty Lab", "TW", "IMPORTER", ["TW"], ["DRUGSTORE", "ONLINE_MARKETPLACE"], ["SKINCARE", "SUNCARE"], [2, 8], [500, 3000], [], "Chen Yu-Ting", "yuting@taipeibeauty.example", "Asia/Taipei", "PAUSED", "VERIFIED", [6, 2, 1, 2], "Drugstore import", []],
  ["Toronto Barber Supply", "CA", "WHOLESALER", ["CA"], ["SALON_SPA", "WHOLESALE"], ["MENS", "HAIRCARE"], [2, 8], [500, 3000], [], "Liam O'Connor", "liam@torontobarber.example", "America/Toronto", "ACTIVE", "VERIFIED", [3, 3, 2, 0], "Barbershop retail supply", []],
  ["New York Derm Select", "US", "RETAILER", ["US"], ["OWN_ECOMMERCE", "DEPARTMENT_STORE"], ["SKINCARE"], [4, 15], [300, 1500], ["MoCRA"], "Ava Goldberg", "ava@nyderm.example", "America/New_York", "ACTIVE", "VERIFIED", [5, 5, 3, 0], "Dermatologist-curated online shop", ["MoCRA"]],
  ["Hanoi Fresh Beauty", "VN", "RETAILER", ["VN"], ["SOCIAL_COMMERCE"], ["SKINCARE", "MASK_PACK", "CLEANSING"], [0.5, 4], [500, 5000], [], "Tran Thu Ha", "thuha@hanoifresh.example", "Asia/Ho_Chi_Minh", "APPLIED", "UNVERIFIED", [0, 0, 0, 0], "Livestream beauty seller", []],
  ["Dubai Duty Free Select", "AE", "RETAILER", ["AE"], ["DUTY_FREE"], ["FRAGRANCE", "SKINCARE"], [5, 30], [200, 2000], [], "Layla Nasser", "layla@ddfselect.example", "Asia/Dubai", "NONE", "IN_REVIEW", [1, 1, 0, 0], "Travel retail K-beauty corner", []],
];

type GRow = [string, string, string[], string, GlossaryTerm["category"], string[]?];
const GLOSSARY: GRow[] = [
  ["나이아신아마이드", "Niacinamide", ["Vitamin B3"], "미백 기능성 성분 (비타민 B3)", "INGREDIENT"],
  ["레티놀", "Retinol", ["Vitamin A"], "주름 개선 기능성 성분", "INGREDIENT"],
  ["병풀", "Centella Asiatica", ["Cica", "시카", "Tiger grass", "Gotu kola"], "진정·장벽 케어 대표 성분", "INGREDIENT", ["disease grass", "sick grass"]],
  ["히알루론산", "Hyaluronic Acid", ["Sodium Hyaluronate"], "보습 성분", "INGREDIENT"],
  ["세라마이드", "Ceramide", ["Ceramide NP"], "피부 장벽 지질 성분", "INGREDIENT"],
  ["판테놀", "Panthenol", ["Pro-vitamin B5", "Vitamin B5"], "진정·보습 성분", "INGREDIENT"],
  ["살리실산", "Salicylic Acid", ["BHA"], "각질·모공 케어 성분", "INGREDIENT"],
  ["피부 장벽", "Skin barrier", ["barrier", "장벽"], "피부 보호막", "INDUSTRY"],
  ["미백", "Brightening", ["whitening", "tone-up"], "미백 기능성 (수출 시 'Brightening' 권장)", "INDUSTRY"],
  ["주름 개선", "Anti-aging", ["anti-wrinkle"], "주름 개선 기능성", "INDUSTRY"],
  ["OEM", "OEM", ["주문자 상표 부착 생산"], "주문자 상표 부착 생산", "INDUSTRY"],
  ["ODM", "ODM", ["제조자 개발 생산"], "제조자 개발 생산", "INDUSTRY"],
  ["전성분", "INCI", ["INCI name", "full ingredients"], "국제 화장품 성분 명칭", "INDUSTRY"],
  ["자외선 차단 지수", "SPF", ["Sun Protection Factor"], "UVB 차단 지수", "INDUSTRY"],
  ["PA", "PA", ["Protection Grade of UVA"], "UVA 차단 등급", "INDUSTRY"],
  ["최소 주문 수량", "MOQ", ["minimum order quantity", "minimum order", "최소주문수량"], "Minimum Order Quantity", "TRADE"],
  ["본선인도", "FOB", ["Free On Board"], "선적항 본선 인도 조건", "TRADE"],
  ["운임보험료포함", "CIF", ["Cost, Insurance and Freight"], "운임·보험료 포함 조건", "TRADE"],
  ["공장인도", "EXW", ["Ex Works"], "공장 인도 조건", "TRADE"],
  ["관세지급인도", "DDP", ["Delivered Duty Paid"], "관세 지급 인도 조건", "TRADE"],
  ["리드타임", "Lead time", ["리드 타임", "lead-time", "production time"], "주문~출하 소요 기간", "TRADE"],
  ["견적 송장", "Proforma Invoice", ["PI", "견적서", "pro forma invoice"], "견적 송장", "TRADE"],
  ["상업 송장", "Commercial Invoice", ["CI"], "상업 송장", "TRADE"],
  ["원산지 증명서", "Certificate of Origin", ["C/O", "CO"], "원산지 증명서", "TRADE"],
  ["MoCRA", "MoCRA", ["Modernization of Cosmetics Regulation Act"], "미국 화장품 규제 현대화법", "CERTIFICATION", ["mocha"]],
  ["CPNP", "CPNP", ["Cosmetic Products Notification Portal"], "EU 화장품 신고 포털", "CERTIFICATION"],
  ["제품정보파일", "PIF", ["Product Information File"], "EU 제품정보파일", "CERTIFICATION"],
  ["GMP", "GMP", ["CGMP", "우수 제조 관리 기준"], "우수 제조 관리 기준", "CERTIFICATION"],
  ["ISO 22716", "ISO 22716", ["화장품 GMP 국제표준"], "화장품 GMP 국제 표준", "CERTIFICATION"],
  ["할랄", "Halal", ["Halal certified"], "할랄 인증", "CERTIFICATION"],
  ["비건", "Vegan", ["vegan certified"], "비건 인증", "CERTIFICATION"],
];

export function createSeed(now: Date = new Date()): DataSnapshot {
  const t0 = now.getTime();
  const at = (hours: number) => new Date(t0 + hours * 3600_000).toISOString();
  const day = (d: number, h = 0) => at(d * 24 + h);
  const st = (createdHoursAgo: number) => ({ createdAt: at(-createdHoursAgo), updatedAt: at(-createdHoursAgo) });
  const data = emptySnapshot();
  const push = <K extends keyof Collections>(k: K, v: Collections[K]) => { (data[k] as Collections[K][]).push(v); };

  // ── Companies ──
  COMPANIES.forEach((c, i) => {
    push("companies", {
      id: did(T.company, i + 1), industry: "COSMETICS", name: c[0], nameEn: c[1], brandName: c[2], logoUrl: null,
      description: `[DEMO] ${c[4]}`, descriptionEn: COMPANY_EN[i][1], location: COMPANY_EN[i][0], foundedYear: c[5],
      website: `https://${c[1].toLowerCase().replace(/\s+/g, "")}.example`, contact: { name: c[12], title: "Overseas Sales", email: c[13] },
      productCategories: c[6], currentExportCountries: c[7], targetCountries: c[8], targetChannels: c[9], monthlyCapacityUnits: c[10], certifications: c[11],
      catalogFile: null, approvalStatus: i === 9 ? "PENDING" : "APPROVED", isDemo: true, ...st(24 * (200 - i * 7)),
    } satisfies Company);
  });

  // ── Products ──
  PRODUCTS.forEach((p, i) => {
    const company = COMPANIES[p[0]];
    push("products", {
      id: did(T.product, i + 1), companyId: did(T.company, p[0] + 1), industry: "COSMETICS", name: p[1], nameEn: p[2], brand: company[2], category: p[3],
      description: `[DEMO] ${p[1]} — ${p[12]}.`, descriptionEn: `Made in Korea · ${CATEGORY_LABELS[p[3] as keyof typeof CATEGORY_LABELS].en} · ${p[5]}`, // the differentiator is listed right below
      keyIngredients: p[4], fullIngredients: `Water, Glycerin, ${p[4].join(", ")}, Butylene Glycol, 1,2-Hexanediol`, differentiators: [PRODUCT_DIFF_EN[i]],
      volume: p[5], unitPrice: p[6], priceNegotiable: p[6] == null, currency: p[7], moq: p[8], leadTimeDays: p[9], sampleAvailable: p[10],
      targetCountries: company[8], certifications: p[11], documents: [], tradeTerms: { incoterms: ["FOB", "EXW"], paymentTerms: "T/T 30% deposit, 70% before shipment" },
      images: [{ name: `${p[3].toLowerCase()}.svg`, size: 1200, mimeType: "image/svg+xml", url: `/demo/${p[3].toLowerCase()}.svg` }],
      isPublic: i !== 3, isDemo: true, ...st(24 * (120 - i * 3)),
    } satisfies Product);
  });

  // ── Buyers ──
  BUYERS.forEach((b, i) => {
    const pending = b[12] === "APPLIED" && b[13] === "UNVERIFIED";
    push("buyers", {
      id: did(T.buyer, i + 1), industry: "COSMETICS", companyName: b[0], country: b[1], website: `https://${b[0].toLowerCase().replace(/[^a-z]/g, "")}.example`,
      buyerType: b[2], description: `${b[15]}.`, distributionCountries: b[3], channels: b[4], brandsCarried: [],
      preferredCategories: b[5], preferredAttributes: ["clean formula", "clinical claims"], priceRange: { min: b[6][0], max: b[6][1], currency: "USD" }, moqRange: { min: b[7][0], max: b[7][1] },
      requiredCertifications: b[8], mustHave: { certifications: b[16], maxMoq: null, sampleRequired: false }, sourcingPurpose: b[15],
      contact: { name: b[9], title: "Buying Manager", email: b[10] }, availability: [1, 2, 3, 4].map((w) => ({ weekday: w, startHour: 9, endHour: 17 })),
      language: "en", timezone: b[11], partnerStatus: b[12], verificationStatus: b[13], approvalStatus: pending ? "PENDING" : "APPROVED",
      acceptingMeetings: b[12] !== "PAUSED", stats: { requestsReceived: b[14][0], responded: b[14][1], meetingsHeld: b[14][2], noShows: b[14][3] },
      responseDeadlineHours: 72, isDemo: true, ...st(24 * (150 - i * 5)),
    } satisfies Buyer);
  });

  // ── Glossary ──
  GLOSSARY.forEach((g, i) => push("glossary_terms", { id: did(T.term, i + 1), ko: g[0], en: g[1], aliases: g[2], description: g[3], category: g[4], avoid: g[5] ?? [], ...st(24 * 300) }));

  // ── Profiles (demo personas) ──
  push("profiles", { id: did(T.profile, 100), email: "admin@tradebridge.example", fullName: "TradeBridge Ops (Demo)", role: "ADMIN", locale: "ko", timezone: "Asia/Seoul", ...st(24 * 365) });
  COMPANIES.forEach((c, i) => push("profiles", { id: did(T.profile, i + 1), email: c[13], fullName: c[12], role: "EXPORTER", locale: "ko", timezone: "Asia/Seoul", companyId: did(T.company, i + 1), ...st(24 * 200) }));
  BUYERS.forEach((b, i) => push("profiles", { id: did(T.profile, 200 + i + 1), email: b[10], fullName: b[9], role: "BUYER", locale: "en", timezone: b[11], buyerId: did(T.buyer, i + 1), ...st(24 * 150) }));

  push("platform_settings", { id: "global", matchingWeights: DEFAULT_MATCHING_WEIGHTS, rewardPolicy: DEFAULT_REWARD_POLICY, defaultResponseHours: DEFAULT_RESPONSE_HOURS, meetingGuarantee: { enabled: false, windowDays: null, maxRearrangements: null, refundPolicy: "" }, ...st(24 * 365) });

  // Current sourcing demand for some buyers (FICTIONAL). One is deliberately stale to show "re-check".
  data.buyers.slice(0, 6).forEach((b, i) => {
    push("buyer_demands", {
      id: did(10, i + 1), buyerId: b.id,
      title: `${CATEGORY_LABELS[b.preferredCategories[0] ?? "SKINCARE"].en} for ${b.channels[0] ? CHANNEL_LABELS[b.channels[0]].en.toLowerCase() : "retail"}`,
      categories: b.preferredCategories.slice(0, 2), countries: [], channels: b.channels.slice(0, 2),
      priceRange: b.priceRange, quantity: { min: b.moqRange.min ?? null, max: b.moqRange.max ?? null }, quantityUndecided: b.moqRange.max == null,
      timing: (["NOW", "WITHIN_3M", "WITHIN_6M"] as const)[i % 3], requiredCertifications: b.requiredCertifications, notes: "",
      status: "ACTIVE", lastConfirmedAt: at(i === 5 ? -24 * 120 : -24 * (i + 2)), ...st(24 * (i === 5 ? 150 : 20 + i)),
    });
  });
  // Verification examples (FICTIONAL): separate "exists" from "actually distributes".
  data.buyers.slice(0, 3).forEach((b, i) => {
    push("verification_records", { id: did(11, i * 2 + 1), subjectType: "buyer", subjectId: b.id, item: "BUSINESS_EXISTS", status: "VERIFIED", source: "Demo ops check (fictional)", evidence: [], checkedAt: at(-24 * 10), checkedBy: "demo-admin", ...st(24 * 10) });
    push("verification_records", { id: did(11, i * 2 + 2), subjectType: "buyer", subjectId: b.id, item: "SALES_CHANNELS", status: i === 0 ? "EVIDENCE_SUBMITTED" : "NEEDS_CHECK", source: i === 0 ? "Store listing links provided (fictional)" : "", evidence: [], checkedAt: null, checkedBy: null, ...st(24 * 10) });
  });

  // Company and contact checks for every seeded profile (FICTIONAL numbers with valid check digits; nothing real is looked up).
  data.companies.forEach((c, i) => {
    const bno = withCheckDigit(`22081${String(i + 1).padStart(4, "0")}`);
    push("business_identities", { id: c.id, subjectType: "company", country: "KR", registrationNumber: bno, representativeName: c.contact.name, openingDate: `${c.foundedYear ?? 2018}-03-02`, ...st(24 * 30) });
    push("verification_records", { id: did(11, 101 + i), subjectType: "company", subjectId: c.id, item: "BUSINESS_EXISTS", status: "VERIFIED", source: "국세청 사업자등록 조회 (데모) · NTS lookup (demo)", method: "REGISTRY_KR", checkedValue: bno, evidence: [], checkedAt: at(-24 * 30), checkedBy: "system", ...st(24 * 30) });
    push("verification_records", { id: did(11, 201 + i), subjectType: "company", subjectId: c.id, item: "CONTACT_AFFILIATION", status: "VERIFIED", source: "회사 메일 확인 (데모) · Company email (demo)", method: "WORK_EMAIL", checkedValue: new URL(c.website!).hostname, evidence: [], checkedAt: at(-24 * 30), checkedBy: "system", ...st(24 * 30) });
  });
  data.buyers.forEach((b, i) => {
    const number = `DEMO-${b.country}-${String(1000 + i)}`;
    push("business_identities", { id: b.id, subjectType: "buyer", country: b.country, registrationNumber: number, representativeName: null, openingDate: null, ...st(24 * 30) });
    if (i >= 3) push("verification_records", { id: did(11, 301 + i), subjectType: "buyer", subjectId: b.id, item: "BUSINESS_EXISTS", status: "VERIFIED", source: "Official registry check (demo)", method: "REGISTRY", checkedValue: number, evidence: [], checkedAt: at(-24 * 30), checkedBy: "demo-admin", ...st(24 * 30) });
    push("verification_records", { id: did(11, 401 + i), subjectType: "buyer", subjectId: b.id, item: "CONTACT_AFFILIATION", status: "VERIFIED", source: "Company email confirmed (demo)", method: "WORK_EMAIL", checkedValue: new URL(b.website!).hostname, evidence: [], checkedAt: at(-24 * 30), checkedBy: "system", ...st(24 * 30) });
  });

  // ── Meetings ──
  const C = (n: number) => did(T.company, n);
  const B = (n: number) => did(T.buyer, n);
  const P = (n: number) => did(T.product, n);
  const M = (n: number) => did(T.meeting, n);
  const meeting = (n: number, m: Partial<Meeting> & Pick<Meeting, "companyId" | "buyerId" | "status" | "requestedBy">, createdHoursAgo: number): Meeting => ({
    id: M(n), productIds: [], requestedByUserId: m.requestedBy === "EXPORTER" ? did(T.profile, 1) : did(T.profile, 201), message: "", proposals: [], scheduledAt: null, durationMin: 30,
    respondBy: at(-createdHoursAgo + 72), attendance: { exporter: null, buyer: null }, roomName: `tb-demo-${n}`, isDemo: true, ...st(createdHoursAgo), ...m,
  });
  const prop = (n: number, startsAt: string, by: "EXPORTER" | "BUYER") => ({ id: did(T.misc, 1000 + n), startsAt, durationMin: 30, proposedBy: by });

  const m1 = meeting(1, { companyId: C(1), buyerId: B(1), requestedBy: "EXPORTER", productIds: [P(1)], status: "COMPLETED", message: "캐나다 드럭스토어 입점을 위한 시카 배리어 크림 상담을 요청드립니다.", proposals: [prop(1, day(-5, 1), "EXPORTER")], scheduledAt: day(-5, 1), startedAt: day(-5, 1), endedAt: day(-5, 1.6), attendance: { exporter: true, buyer: true } }, 24 * 9);
  const meetings: Meeting[] = [
    m1,
    meeting(2, { companyId: C(1), buyerId: B(2), requestedBy: "EXPORTER", productIds: [P(3)], status: "REQUESTED", message: "미국 아마존 채널용 나이아신아마이드 세럼 소개 미팅을 요청드립니다.", proposals: [prop(2, day(3, 2), "EXPORTER"), prop(3, day(4, 3), "EXPORTER")], respondBy: day(2) }, 20),
    meeting(3, { companyId: C(1), buyerId: B(3), requestedBy: "BUYER", requestedByUserId: did(T.profile, 203), productIds: [P(2)], status: "REQUESTED", message: "We'd like to discuss the Ceramide Hydra Toner for Japanese drugstores.", proposals: [prop(4, day(2, 1), "BUYER"), prop(5, day(2, 5), "BUYER")], respondBy: day(2, 12) }, 10),
    meeting(4, { companyId: C(1), buyerId: B(4), requestedBy: "EXPORTER", productIds: [P(1), P(2)], status: "SCHEDULED", message: "베트남 리테일 채널 상담", proposals: [prop(6, day(1, 2), "EXPORTER")], scheduledAt: day(1, 2) }, 24 * 3),
    meeting(5, { companyId: C(1), buyerId: B(5), requestedBy: "EXPORTER", productIds: [P(1)], status: "EXPIRED", message: "UAE 백화점 채널 상담 요청", proposals: [prop(7, day(-1, 3), "EXPORTER")], respondBy: day(-1) }, 24 * 5),
    // Follow-up with HANUL LAB on the product of m1, so the scripted demo meeting room matches the brand and product.
    meeting(6, { companyId: C(3), buyerId: B(1), requestedBy: "EXPORTER", requestedByUserId: did(T.profile, 3), productIds: [P(8)], status: "SCHEDULED", message: "쿠션 제품 캐나다 진출 상담", proposals: [prop(8, day(3, 1), "EXPORTER")], scheduledAt: day(3, 1) }, 24 * 2),
    meeting(7, { companyId: C(2), buyerId: B(1), requestedBy: "BUYER", requestedByUserId: did(T.profile, 201), productIds: [P(5)], status: "RESCHEDULE_REQUESTED", message: "Interested in your ginseng essence for premium doors.", proposals: [prop(9, day(1, 6), "BUYER"), prop(10, day(5, 1), "EXPORTER")], respondBy: day(2) }, 30),
    meeting(8, { companyId: C(6), buyerId: B(2), requestedBy: "EXPORTER", requestedByUserId: did(T.profile, 6), productIds: [P(17)], status: "NO_SHOW", message: "시트마스크 대량 공급 상담", proposals: [prop(11, day(-3), "EXPORTER")], scheduledAt: day(-3), attendance: { exporter: true, buyer: false } }, 24 * 8),
    meeting(9, { companyId: C(4), buyerId: B(1), requestedBy: "EXPORTER", requestedByUserId: did(T.profile, 4), productIds: [P(11)], status: "COMPLETED", message: "선케어 캐나다 상담", proposals: [prop(12, day(-12), "EXPORTER")], scheduledAt: day(-12), startedAt: day(-12), endedAt: day(-12, 0.7), attendance: { exporter: true, buyer: true } }, 24 * 16),
    meeting(10, { companyId: C(2), buyerId: B(5), requestedBy: "EXPORTER", requestedByUserId: did(T.profile, 2), productIds: [P(5), P(7)], status: "COMPLETED", message: "중동 백화점 한방 라인 상담", proposals: [prop(13, day(-20), "EXPORTER")], scheduledAt: day(-20), startedAt: day(-20), endedAt: day(-20, 0.8), attendance: { exporter: true, buyer: true } }, 24 * 25),
    meeting(11, { companyId: C(3), buyerId: B(2), requestedBy: "BUYER", requestedByUserId: did(T.profile, 202), productIds: [P(8), P(9)], status: "ACCEPTED", message: "Cushion + tint bundle for TikTok Shop", proposals: [prop(14, day(2, 4), "BUYER")], scheduledAt: day(2, 4) }, 26),
    meeting(12, { companyId: C(7), buyerId: B(10), requestedBy: "EXPORTER", requestedByUserId: did(T.profile, 7), productIds: [P(20)], status: "DECLINED", message: "영국 클린뷰티 채널 상담", proposals: [prop(15, day(1), "EXPORTER")], declineReason: "Category already covered this season" }, 24 * 4),
    // New brand requests waiting for the buyer persona (the buyer-only demo starts with requests to answer).
    meeting(13, { companyId: C(7), buyerId: B(1), requestedBy: "EXPORTER", requestedByUserId: did(T.profile, 7), productIds: [P(21)], status: "REQUESTED", message: "비건 인증 약산성 클렌징 밤을 캐나다 드럭스토어에 소개하고 싶습니다. 샘플 발송도 가능합니다.", proposals: [prop(16, day(2, 3), "EXPORTER"), prop(17, day(3, 5), "EXPORTER")], respondBy: day(2, 20) }, 6),
    meeting(14, { companyId: C(8), buyerId: B(1), requestedBy: "EXPORTER", requestedByUserId: did(T.profile, 8), productIds: [P(23)], status: "REQUESTED", message: "캐나다 드럭스토어 남성 스킨케어 매대용 올인원 플루이드 상담을 요청드립니다.", proposals: [prop(18, day(4, 2), "EXPORTER"), prop(19, day(5, 4), "EXPORTER")], respondBy: day(2, 8) }, 14),
  ];
  meetings.forEach((m) => push("meetings", m));

  // Consents for completed demo meeting (both parties, recorded as DEMO data)
  for (const role of ["EXPORTER", "BUYER"] as const) {
    push("meeting_consents", { id: did(T.misc, role === "EXPORTER" ? 1 : 2), meetingId: m1.id, role, userId: role === "EXPORTER" ? did(T.profile, 1) : did(T.profile, 201), transcription: true, storeTranscript: true, aiSummary: true, ...st(24 * 5) } satisfies MeetingConsent);
  }

  // Transcript + issues + terms + summary for m1, produced by the real pipeline
  const company1 = data.companies[0];
  const glossary = buildMeetingGlossary(data.glossary_terms, company1, data.products.filter((p) => p.id === P(1)));
  push("meeting_glossaries", { id: did(T.misc, 3), meetingId: m1.id, terms: glossary, ...st(24 * 5) });
  let offset = 0;
  const segs: TranscriptSegment[] = DEMO_SCENARIO.map((line, i) => {
    offset += line.pauseMs + 2500;
    const v = verifyTranslation(line.source, line.translated, line.lang, glossary);
    // Confirmed errors were fixed after the meeting, so the notes read the corrected interpretation.
    const seg: TranscriptSegment = { id: did(T.misc, 100 + i), meetingId: m1.id, speakerRole: line.speaker, sourceLang: line.lang, targetLang: line.lang === "ko" ? "en" : "ko", sourceText: line.source, translatedText: line.translated, correctedText: line.corrected ?? v.correctedText, offsetMs: offset, ...st(24 * 5) };
    v.issues.forEach((iss, k) => push("translation_issues", { id: did(T.misc, 300 + i * 10 + k), meetingId: m1.id, segmentId: seg.id, ...iss, status: "CONFIRMED_ERROR", ...st(24 * 5) } satisfies TranslationIssue));
    return seg;
  });
  segs.forEach((s) => push("transcripts", s));
  const terms: ExtractedTradeTerm[] = extractTradeTerms(segs, glossary).map((c, i) => ({
    id: did(T.misc, 500 + i), meetingId: m1.id, ...c,
    confirmation: { exporter: ["moq", "unitPrice", "currency", "incoterms"].includes(c.field), buyer: ["moq", "unitPrice", "currency", "incoterms"].includes(c.field) },
    status: ["moq", "unitPrice", "currency", "incoterms"].includes(c.field) ? "CONFIRMED" : "CANDIDATE", ...st(24 * 5),
  }));
  terms.forEach((t) => push("extracted_trade_terms", t));
  const draft = buildRuleSummary({ segments: segs, terms, participants: ["HANUL LAB (Jihyun Kim)", "Maple Glow Distribution (Olivia Tremblay)"], productNames: ["Cica Barrier Cream"], heldAt: m1.startedAt! });
  push("meeting_summaries", { id: did(T.misc, 4), meetingId: m1.id, ...draft, status: "DRAFT", approvedBy: ["EXPORTER"], ...st(24 * 5) });

  push("meeting_messages", { id: did(T.misc, 5), meetingId: m1.id, senderRole: "EXPORTER", senderName: "김지현", body: "제품 카탈로그 PDF 공유드립니다.", translation: { lang: "en", text: "Here is our product catalog PDF." }, ...st(24 * 5) });
  push("meeting_messages", { id: did(T.misc, 6), meetingId: m1.id, senderRole: "BUYER", senderName: "Olivia Tremblay", body: "Thanks! Received.", translation: { lang: "ko", text: "감사합니다! 잘 받았습니다." }, ...st(24 * 5) });

  // ── Deals ──
  const D = (n: number) => did(T.deal, n);
  const deal = (n: number, d: Partial<Deal> & Pick<Deal, "companyId" | "buyerId" | "stage" | "title">, hoursAgo: number): Deal => ({ id: D(n), productIds: [], meetingIds: [], keyTerms: {}, files: [], orderConfirmedBy: [], isDemo: true, ...st(hoursAgo), ...d });
  const deals: Deal[] = [
    deal(1, { companyId: C(1), buyerId: B(1), stage: "SAMPLE_REQUESTED", title: "HANUL LAB × Maple Glow Distribution", productIds: [P(1)], meetingIds: [M(1)], keyTerms: { moq: "1,500 units", unitPrice: "USD 3.20", incoterms: "FOB Busan", paymentTerms: "30% T/T deposit, balance before shipment" }, estimatedValueUsd: 9600 }, 24 * 4),
    deal(2, { companyId: C(4), buyerId: B(1), stage: "NEGOTIATION", title: "SUNDAY BRICK × Maple Glow Distribution", productIds: [P(11)], meetingIds: [M(9)], keyTerms: { moq: "2,000 units", unitPrice: "USD 2.90", incoterms: "FOB Incheon" }, estimatedValueUsd: 14500 }, 24 * 6),
    deal(3, { companyId: C(2), buyerId: B(5), stage: "ORDER_CONFIRMED", title: "SEORIDAM × Desert Bloom Trading", productIds: [P(5), P(7)], meetingIds: [M(10)], keyTerms: { quantity: "1,200 units", unitPrice: "USD 9.50", incoterms: "CIF Jebel Ali" }, orderConfirmedBy: ["EXPORTER", "BUYER"], estimatedValueUsd: 11400 }, 24 * 3),
    deal(4, { companyId: C(3), buyerId: B(2), stage: "QUOTE_SENT", title: "MOAGLOW × Pacific Beauty Supply", productIds: [P(8)], estimatedValueUsd: 22500 }, 24 * 2),
    deal(5, { companyId: C(6), buyerId: B(3), stage: "CLOSED", closedReason: "LOST", title: "BADASUM × Sakura Cosmetics Trading", productIds: [P(17)] }, 24 * 30),
  ];
  deals.forEach((d) => push("deals", d));
  const act = (n: number, dealId: string, a: Partial<DealActivity>, hoursAgo: number) => push("deal_activities", { id: did(T.misc, 700 + n), dealId, actorRole: "EXPORTER", actorName: "김지현", type: "NOTE", body: "", fromStage: null, toStage: null, ...st(hoursAgo), ...a } as DealActivity);
  act(1, D(1), { type: "STAGE_CHANGE", body: "Meeting completed", toStage: "MEETING_DONE" }, 24 * 5);
  act(2, D(1), { type: "STAGE_CHANGE", actorRole: "BUYER", actorName: "Olivia Tremblay", body: "Sample requested: Cica Barrier Cream × 20", fromStage: "MEETING_DONE", toStage: "SAMPLE_REQUESTED" }, 24 * 4);
  act(3, D(2), { type: "STAGE_CHANGE", body: "Quote accepted, negotiating payment terms", fromStage: "QUOTE_SENT", toStage: "NEGOTIATION", actorName: "최민준" }, 24 * 6);
  act(4, D(3), { type: "STAGE_CHANGE", body: "Order confirmed by both parties", fromStage: "CONTRACT_REVIEW", toStage: "ORDER_CONFIRMED", actorName: "박서윤" }, 24 * 3);
  act(5, D(4), { type: "QUOTE", body: "Quote sent: USD 4.50/unit, 3,000 units FOB", fromStage: "QUOTE_REQUESTED", toStage: "QUOTE_SENT", actorName: "이도현" }, 24 * 2);

  push("sample_requests", { id: did(T.misc, 800), dealId: D(1), productId: P(1), companyId: C(1), buyerId: B(1), quantity: 20, shippingAddress: "88 Harbour Lane, Toronto, ON, Canada", note: "For drugstore buyer panel", status: "REQUESTED", ...st(24 * 4) } satisfies SampleRequest);
  push("quotation_requests", { id: did(T.misc, 810), dealId: D(1), productId: P(1), companyId: C(1), buyerId: B(1), quantity: 3000, targetPrice: 3.0, currency: "USD", incoterm: "FOB", destination: "Toronto, CA", note: "Initial order", status: "REQUESTED", ...st(24 * 4) } satisfies QuotationRequest);
  push("quotation_requests", { id: did(T.misc, 811), dealId: D(4), productId: P(8), companyId: C(3), buyerId: B(2), quantity: 5000, targetPrice: 4.2, currency: "USD", incoterm: "FOB", destination: "Los Angeles, US", status: "QUOTED", quotedUnitPrice: 4.5, quotedLeadTimeDays: 40, validUntil: day(20), ...st(24 * 3) } satisfies QuotationRequest);

  const task = (n: number, t: Partial<Task> & Pick<Task, "title" | "ownerRole">) => push("tasks", { id: did(T.misc, 900 + n), dealId: D(1), meetingId: M(1), companyId: C(1), buyerId: B(1), dueDate: null, done: false, ...st(24 * 4), ...t } as Task);
  task(1, { title: "Ship requested samples", ownerRole: "EXPORTER", dueDate: day(2) });
  task(2, { title: "Send quotation / proforma invoice", ownerRole: "EXPORTER", dueDate: day(3) });
  task(3, { title: "Share CPNP and Certificate of Origin documents", ownerRole: "EXPORTER", dueDate: day(5) });
  task(4, { title: "Review exclusivity proposal internally", ownerRole: "BUYER", dueDate: day(7) });

  // ── Rewards ──
  const reward = (n: number, r: Partial<Reward> & Pick<Reward, "buyerId" | "meetingId" | "status">, hoursAgo: number) => push("rewards", { id: did(T.misc, 1100 + n), amount: 50, currency: "USD", ...st(hoursAgo), ...r } as Reward);
  reward(1, { buyerId: B(1), meetingId: M(1), status: "ELIGIBLE" }, 24 * 5);
  reward(2, { buyerId: B(1), meetingId: M(9), status: "PAID", paidAt: day(-8), paymentReference: "MANUAL-TRANSFER-DEMO-0001", approvedBy: did(T.profile, 100) }, 24 * 12);
  reward(3, { buyerId: B(5), meetingId: M(10), status: "APPROVED", approvedBy: did(T.profile, 100) }, 24 * 20);
  reward(4, { buyerId: B(2), meetingId: M(8), status: "VOID", note: "No-show" }, 24 * 3);

  // ── Notifications ──
  const notif = (n: number, x: Partial<Notification> & Pick<Notification, "recipientRole" | "recipientId" | "type" | "title" | "body">, hoursAgo: number, read = false) =>
    push("notifications", { id: did(T.misc, 1200 + n), read, email: { status: "SIMULATED", to: "demo@example.com" }, ...st(hoursAgo), ...x } as Notification);
  notif(1, { recipientRole: "EXPORTER", recipientId: C(1), type: "MEETING_REQUESTED", title: { ko: "신규 미팅 요청", en: "New meeting request" }, body: { ko: "Sakura Cosmetics Trading에서 미팅을 요청했습니다.", en: "Sakura Cosmetics Trading requested a meeting." }, link: `/app/meetings/${M(3)}` }, 10);
  notif(2, { recipientRole: "EXPORTER", recipientId: C(1), type: "SAMPLE_REQUESTED", title: { ko: "신규 샘플 요청", en: "New sample request" }, body: { ko: "시카 배리어 크림 샘플 20개 요청", en: "Cica Barrier Cream sample × 20" }, link: `/app/deals/${D(1)}` }, 24 * 4, true);
  notif(3, { recipientRole: "EXPORTER", recipientId: C(1), type: "RESPONSE_EXPIRED", title: { ko: "미팅 요청 응답 기한 만료", en: "Meeting request expired" }, body: { ko: "Desert Bloom Trading이 기한 내 응답하지 않았습니다. 대체 바이어를 확인하세요.", en: "Desert Bloom did not respond in time." }, link: `/app/meetings/${M(5)}` }, 24);
  notif(4, { recipientRole: "BUYER", recipientId: B(1), type: "MEETING_SCHEDULED", title: { ko: "미팅 일정 확정", en: "Meeting scheduled" }, body: { ko: "MOAGLOW와의 미팅이 확정되었습니다.", en: "Your meeting with MOAGLOW is scheduled." }, link: `/app/meetings/${M(6)}` }, 24 * 2);
  notif(5, { recipientRole: "BUYER", recipientId: B(1), type: "MEETING_RESCHEDULE", title: { ko: "일정 변경 제안", en: "New time proposed" }, body: { ko: "SEORIDAM이 다른 시간을 제안했습니다.", en: "SEORIDAM proposed a different time." }, link: `/app/meetings/${M(7)}` }, 6);
  notif(6, { recipientRole: "BUYER", recipientId: B(1), type: "REWARD_STATUS", title: { ko: "보상 지급 완료", en: "Reward paid" }, body: { ko: "미팅 참여 보상이 지급 완료 처리되었습니다.", en: "Your meeting reward was marked as paid." }, link: "/app/rewards" }, 24 * 8, true);
  notif(9, { recipientRole: "BUYER", recipientId: B(1), type: "MEETING_REQUESTED", title: { ko: "새 미팅 요청", en: "New meeting request" }, body: { ko: "IROUN이 미팅을 요청했습니다.", en: "IROUN requested a meeting." }, link: `/app/meetings/${M(13)}` }, 6);
  notif(10, { recipientRole: "BUYER", recipientId: B(1), type: "MEETING_REQUESTED", title: { ko: "새 미팅 요청", en: "New meeting request" }, body: { ko: "DANJEONG MEN이 미팅을 요청했습니다.", en: "DANJEONG MEN requested a meeting." }, link: `/app/meetings/${M(14)}` }, 14);
  notif(7, { recipientRole: "ADMIN", recipientId: "admin", type: "ADMIN_APPROVAL", title: { ko: "신규 기업 승인 요청", en: "New company awaiting approval" }, body: { ko: "그린노트", en: "Green Note" }, link: "/app/admin/approvals" }, 48);
  notif(8, { recipientRole: "ADMIN", recipientId: "admin", type: "RESPONSE_EXPIRED", title: { ko: "미응답 미팅 요청", en: "Unanswered meeting request" }, body: { ko: "Desert Bloom Trading 미응답 – 대체 연결 검토", en: "Desert Bloom did not respond" }, link: "/app/admin/meetings" }, 24);

  push("matches", { id: did(T.misc, 1300), companyId: C(1), buyerId: B(20), productId: P(1), score: 0, reasons: [{ code: "ADMIN_PICK", kind: "match", label: { ko: "운영팀 추천 연결", en: "Introduced by the TradeBridge team" } }], source: "ADMIN", note: "Derm-focused US retailer; check MoCRA status first.", status: "SUGGESTED", createdBy: did(T.profile, 100), ...st(30) });
  push("audit_logs", { id: did(T.misc, 1400), actorRole: "ADMIN", actorId: did(T.profile, 100), action: "reward.markPaid", targetType: "reward", targetId: did(T.misc, 1102), detail: "MANUAL-TRANSFER-DEMO-0001", ...st(24 * 8) });
  push("usage_logs", { id: did(T.misc, 1500), kind: "SUMMARY", actorId: did(T.profile, 1), meetingId: m1.id, units: 1, provider: "DEMO", ...st(24 * 5) });

  return data;
}

export const DEMO_PERSONAS = {
  admin: did(T.profile, 100),
  exporter: did(T.profile, 1),
  buyer: did(T.profile, 201),
};
