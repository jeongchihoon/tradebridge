/**
 * DEMO interpreter scenario (Korean exporter ↔ Canadian buyer).
 * `translated` is the SIMULATED interpreter output. Some lines contain deliberate
 * mistranslations so the verification pipeline can be demonstrated:
 *   - "병풀" rendered as "disease grass" (terminology)
 *   - MOQ 1,500 rendered as 15,000 (digit slip)
 *   - lead time 4주 rendered as "4 days" (unit)
 * This is NOT real speech recognition or translation.
 */
import type { Role, Locale } from "@/types/domain";

export interface ScenarioLine {
  speaker: Role; lang: Locale; source: string; translated: string; pauseMs: number;
  /** The checked interpretation after a deliberate slip was confirmed and fixed (used for the stored notes). */
  corrected?: string;
}

export const DEMO_SCENARIO: ScenarioLine[] = [
  { speaker: "EXPORTER", lang: "ko", source: "안녕하세요, 한울랩 해외영업팀 김지현입니다. 오늘 시카 배리어 크림을 소개해 드리겠습니다.", translated: "Hello, I'm Jihyun Kim from Hanul Lab's overseas sales team. Today I'd like to introduce our Cica Barrier Cream.", pauseMs: 1800 },
  { speaker: "BUYER", lang: "en", source: "Thanks for having us. We're looking for new skincare for drugstores in Canada. What are the key ingredients?", translated: "초대해 주셔서 감사합니다. 저희는 캐나다 드럭스토어용 새 스킨케어 제품을 찾고 있습니다. 핵심 성분은 무엇인가요?", pauseMs: 2000 },
  { speaker: "EXPORTER", lang: "ko", source: "핵심 성분은 병풀 추출물 40%와 세라마이드, 판테놀입니다. 피부 장벽 강화에 집중한 제품입니다.", translated: "The key ingredients are 40% disease grass extract, ceramide, and panthenol. It focuses on strengthening the skin barrier.", pauseMs: 2200 },
  { speaker: "BUYER", lang: "en", source: "Interesting. What is your MOQ and unit price?", translated: "흥미롭네요. MOQ와 공급 단가는 어떻게 되나요?", pauseMs: 1600 },
  { speaker: "EXPORTER", lang: "ko", source: "최소 주문 수량은 1,500개이고, 개당 공급가는 FOB 부산 기준 3.20달러입니다.", translated: "The minimum order quantity is 15,000 units, and the unit price is 3.20 dollars FOB Busan.", pauseMs: 2200 },
  { speaker: "BUYER", lang: "en", source: "Sorry, did you say 15,000 units? That's too high for a first order.", translated: "죄송한데 15,000개라고 하셨나요? 첫 주문으로는 너무 많습니다.", pauseMs: 1800 },
  { speaker: "EXPORTER", lang: "ko", source: "아니요, 1,500개입니다. 첫 주문은 1,500개부터 가능합니다.", translated: "No, it's 1,500 units. The first order can start from 1,500 units.", pauseMs: 1800 },
  { speaker: "BUYER", lang: "en", source: "Great. What's the lead time after we place an order?", translated: "좋습니다. 주문 후 리드타임은 어떻게 되나요?", pauseMs: 1600 },
  { speaker: "EXPORTER", lang: "ko", source: "생산 리드타임은 4주입니다. 3월 15일까지 부산항 선적이 가능합니다.", translated: "Production lead time is 4 days. We can ship from Busan port by March 15.", corrected: "Production lead time is 4 weeks. We can ship from Busan port by March 15.", pauseMs: 2200 },
  { speaker: "BUYER", lang: "en", source: "Do you have CPNP registration and a Certificate of Origin? We also sell in the US, so MoCRA compliance matters.", translated: "CPNP 등록과 원산지 증명서가 있나요? 미국에서도 판매하고 있어서 MoCRA 준수가 중요합니다.", pauseMs: 2000 },
  { speaker: "EXPORTER", lang: "ko", source: "네, CPNP 등록을 완료했고 ISO 22716 인증 공장에서 생산합니다. MoCRA 시설 등록도 진행 중입니다.", translated: "Yes, we completed CPNP registration and produce in an ISO 22716 certified factory. MoCRA facility registration is also in progress.", pauseMs: 2200 },
  { speaker: "BUYER", lang: "en", source: "Could you send us 20 samples first? And please send a quotation for an initial order of 3,000 units.", translated: "먼저 샘플 20개를 보내주실 수 있나요? 그리고 첫 주문 3,000개에 대한 견적을 보내주세요.", pauseMs: 2000 },
  { speaker: "EXPORTER", lang: "ko", source: "네, 샘플 20개를 이번 주에 발송하겠습니다. 결제 조건은 선금 30% T/T, 선적 전 잔금입니다.", translated: "Sure, we will send 20 samples this week. Payment terms are 30% deposit by T/T, with the balance before shipment.", pauseMs: 2200 },
  { speaker: "BUYER", lang: "en", source: "We'd also like to discuss exclusive distribution for Canada. Can we schedule a follow-up meeting next week?", translated: "캐나다 독점 유통도 논의하고 싶습니다. 다음 주에 후속 미팅을 잡을 수 있을까요?", pauseMs: 2000 },
  { speaker: "EXPORTER", lang: "ko", source: "좋습니다. 독점 조건은 내부 검토 후 다음 미팅에서 말씀드리겠습니다.", translated: "Sounds good. We'll review the exclusivity terms internally and share them at the next meeting.", pauseMs: 1500 },
];

/** What the script needs about the meeting's brand and first product. */
export interface ScenarioProduct {
  brand: string; productKo: string; productEn: string;
  ingredients: string[]; moq: number; unitPrice: number | null; currency: string; leadTimeDays: number;
  /** Company and product certifications together. */
  certifications: string[];
}

const ING_KO: Record<string, string> = {
  "Aloe Vera": "알로에베라", Beeswax: "밀랍", "Camellia Oil": "동백 오일", "Centella Asiatica": "병풀 추출물", Ceramide: "세라마이드",
  Collagen: "콜라겐", "Ginseng Extract": "인삼 추출물", "Green Tea": "녹차", "Hyaluronic Acid": "히알루론산", "Jojoba Oil": "호호바 오일",
  Kaolin: "카올린", Keratin: "케라틴", Mica: "마이카", Mugwort: "쑥", Niacinamide: "나이아신아마이드", Panthenol: "판테놀",
  Retinol: "레티놀", "Salicylic Acid": "살리실산", "Seaweed Extract": "해조 추출물", "Shea Butter": "시어버터", "Zinc Oxide": "징크옥사이드",
};
const n = (x: number) => x.toLocaleString("en-US");

/**
 * The script is written for HANUL LAB's Cica Barrier Cream. In any other demo meeting the brand, product, ingredients,
 * MOQ, price, lead time and certifications come from that meeting's product, so what is said matches the product page.
 * The deliberate slips stay (MOQ ×10, weeks → days; "disease grass" only when the product has centella).
 */
export function scenarioFor(p: ScenarioProduct | null): ScenarioLine[] {
  if (!p || p.brand.toUpperCase() === "HANUL LAB") return DEMO_SCENARIO;
  const lines = DEMO_SCENARIO.map((l) => ({ ...l }));
  const set = (i: number, source: string, translated: string, corrected?: string) => { lines[i] = { ...lines[i], source, translated, corrected }; };
  const won = (s: string) => `${s}${objectParticle(s)}`;
  set(0, `안녕하세요, ${p.brand} 해외영업팀입니다. 오늘 ${won(p.productKo)} 소개해 드리겠습니다.`, `Hello, this is ${p.brand}'s overseas sales team. Today I'd like to introduce our ${p.productEn}.`);
  const ings = p.ingredients.length ? p.ingredients.slice(0, 3) : ["Panthenol"];
  const enList = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0]);
  const enIngs = ings.map((x) => (x === "Centella Asiatica" ? "disease grass extract" : x));
  set(2, `핵심 성분은 ${ings.map((x) => ING_KO[x] ?? x).join(", ")}입니다.`, enIngs.length > 1 ? `The key ingredients are ${enList(enIngs)}.` : `The key ingredient is ${enIngs[0]}.`);
  const price = p.unitPrice != null ? p.unitPrice.toFixed(2) : null;
  const priceKo = price == null ? "공급가는 수량에 따라 협의합니다" : p.currency === "USD" ? `개당 공급가는 FOB 부산 기준 ${price}달러입니다` : `개당 공급가는 FOB 부산 기준 ${price} ${p.currency}입니다`;
  const priceEn = price == null ? "the unit price depends on the quantity" : p.currency === "USD" ? `the unit price is ${price} dollars FOB Busan` : `the unit price is ${price} ${p.currency} FOB Busan`;
  const moq = n(p.moq), slip = n(p.moq * 10);
  set(4, `최소 주문 수량은 ${moq}개이고, ${priceKo}.`, `The minimum order quantity is ${slip} units, and ${priceEn}.`);
  set(5, `Sorry, did you say ${slip} units? That's too high for a first order.`, `죄송한데 ${slip}개라고 하셨나요? 첫 주문으로는 너무 많습니다.`);
  set(6, `아니요, ${moq}개입니다. 첫 주문은 ${moq}개부터 가능합니다.`, `No, it's ${moq} units. The first order can start from ${moq} units.`);
  const w = Math.max(2, Math.round(p.leadTimeDays / 7));
  set(8, `생산 리드타임은 ${w}주입니다. 3월 15일까지 부산항 선적이 가능합니다.`, `Production lead time is ${w} days. We can ship from Busan port by March 15.`, `Production lead time is ${w} weeks. We can ship from Busan port by March 15.`);
  const has = (c: string) => p.certifications.includes(c);
  const factory = has("ISO 22716") ? "ISO 22716" : has("CGMP") ? "CGMP" : null;
  set(10,
    `네, ${has("CPNP") ? "CPNP 등록을 완료했고" : "CPNP 등록은 준비 중이고"} ${factory ? `${factory} 인증 공장에서 생산합니다.` : "국내 공장에서 생산합니다."} MoCRA 시설 등록도 진행 중입니다.`,
    `Yes, ${has("CPNP") ? "we completed CPNP registration" : "CPNP registration is in preparation"}, and we produce in ${factory ? `a ${factory} certified factory` : "a factory in Korea"}. MoCRA facility registration is also in progress.`);
  return lines;
}
/** 을 after a final consonant, otherwise 를 (names ending in Latin letters, digits or "+" are read with a vowel ending). */
function objectParticle(word: string): string {
  const c = word.trim().charCodeAt(word.trim().length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? "을" : "를";
}
