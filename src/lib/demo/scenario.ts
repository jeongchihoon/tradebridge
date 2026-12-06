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

/**
 * The script is written for HANUL LAB's Cica Barrier Cream. In any other demo meeting the brand, speaker and product
 * names are swapped for that meeting's, so the room never plays another brand's introduction.
 */
export function scenarioFor(names: { brandKo: string; brandEn: string; productKo: string; productEn: string } | null): ScenarioLine[] {
  if (!names || names.brandEn.toUpperCase() === "HANUL LAB") return DEMO_SCENARIO;
  const swap = (t: string) => t
    .replace("한울랩 해외영업팀 김지현입니다", `${names.brandKo} 해외영업팀입니다`)
    .replace("I'm Jihyun Kim from Hanul Lab's overseas sales team", `this is ${names.brandEn}'s overseas sales team`)
    .replace(/시카 배리어 크림을/g, `${names.productKo}${objectParticle(names.productKo)}`)
    .replace(/시카 배리어 크림/g, names.productKo)
    .replace(/Cica Barrier Cream/g, names.productEn);
  return DEMO_SCENARIO.map((l) => ({ ...l, source: swap(l.source), translated: swap(l.translated), corrected: l.corrected && swap(l.corrected) }));
}

/** 을 after a final consonant, otherwise 를 (names ending in Latin letters, digits or "+" are read with a vowel ending). */
function objectParticle(word: string): string {
  const c = word.trim().charCodeAt(word.trim().length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? "을" : "를";
}
