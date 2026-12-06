/**
 * DEMO only: fixed translations of the seeded request and chat messages, so the trial shows each side the other
 * side's words in its own language (buyers never read Korean, brands never read untranslated English).
 * Anything a visitor types in the trial is not in this list and stays untranslated. No real translation runs here.
 */
import type { RequestLanguage } from "@/config/request-languages";

type T = Partial<Record<RequestLanguage, string>>;

export const DEMO_TRANSLATIONS: Record<string, T> = {
  // Brand requests (written in Korean)
  "캐나다 드럭스토어 입점을 위한 시카 배리어 크림 상담을 요청드립니다.": { en: "We'd like to discuss our Cica Barrier Cream for Canadian drugstores.", ja: "カナダのドラッグストア向けに、シカバリアクリームのご相談をお願いします。" },
  "미국 아마존 채널용 나이아신아마이드 세럼 소개 미팅을 요청드립니다.": { en: "We'd like to introduce our Niacinamide 10 Serum for your Amazon US channel.", ja: "米国Amazonチャネル向けに、ナイアシンアミド10セラムをご紹介したいです。" },
  "베트남 리테일 채널 상담": { en: "Discussion on retail channels in Vietnam", ja: "ベトナムの小売チャネルについてのご相談" },
  "UAE 백화점 채널 상담 요청": { en: "Request to discuss UAE department store channels", ja: "UAEの百貨店チャネルについてのご相談" },
  "쿠션 제품 캐나다 진출 상담": { en: "Discussion on bringing our cushion to Canada", ja: "クッション製品のカナダ進出についてのご相談" },
  "시트마스크 대량 공급 상담": { en: "Discussion on bulk sheet mask supply", ja: "シートマスクの大量供給についてのご相談" },
  "선케어 캐나다 상담": { en: "Sun care discussion for Canada", ja: "カナダ向けサンケアのご相談" },
  "중동 백화점 한방 라인 상담": { en: "Herbal skincare line for Middle East department stores", ja: "中東の百貨店向け韓方ラインのご相談" },
  "영국 클린뷰티 채널 상담": { en: "Clean beauty channel discussion for the UK", ja: "英国クリーンビューティーチャネルのご相談" },
  "비건 인증 약산성 클렌징 밤을 캐나다 드럭스토어에 소개하고 싶습니다. 샘플 발송도 가능합니다.": { en: "We'd like to introduce our vegan-certified, low-pH Melting Cleansing Balm to Canadian drugstores. We can send samples.", ja: "ヴィーガン認証の弱酸性メルティングクレンジングバームを、カナダのドラッグストアにご紹介したいです。サンプルの発送も可能です。" },
  "캐나다 드럭스토어 남성 스킨케어 매대용 올인원 플루이드 상담을 요청드립니다.": { en: "We'd like to discuss our All-in-one Fluid for the men's skincare shelf in Canadian drugstores.", ja: "カナダのドラッグストアのメンズスキンケア棚向けに、オールインワンフルイドのご相談をお願いします。" },
  // Buyer requests (written in English)
  "We'd like to discuss the Ceramide Hydra Toner for Japanese drugstores.": { ko: "일본 드럭스토어용 세라마이드 수분 토너를 논의하고 싶습니다." },
  "Interested in your ginseng essence for premium doors.": { ko: "프리미엄 매장용 인삼 에센스에 관심이 있습니다." },
  "Cushion + tint bundle for TikTok Shop": { ko: "틱톡샵용 쿠션과 틴트 묶음 상품" },
  // Chat
  "제품 카탈로그 PDF 공유드립니다.": { en: "Here is our product catalog PDF.", ja: "製品カタログのPDFを共有します。" },
  "Thanks! Received.": { ko: "감사합니다! 잘 받았습니다." },
};

export function demoTranslate(text: string, language: RequestLanguage): string | null {
  return DEMO_TRANSLATIONS[text.trim()]?.[language] ?? null;
}
