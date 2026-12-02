import type { Metadata, Viewport } from "next";
import { env, landingContact } from "@/config/env";
import { LandingPage } from "@/features/landing/landing-page";

const title = "해외 바이어와의 만남, 수출의 새로운 시작 | TradeBridge";
const description = "국내 화장품 브랜드를 위한 해외 바이어 매칭과 비즈니스 미팅 지원. 바이어를 추천받거나 직접 골라 미팅까지 이어갑니다. 정식 출시 준비 중 · 사전 이용 신청 접수.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  // Ad experiment page: kept out of search results so organic visits do not mix into the A/B arms.
  robots: { index: false, follow: false },
  openGraph: { title, description, type: "website", locale: "ko_KR", siteName: "TradeBridge" },
  twitter: { card: "summary", title, description },
};

export const viewport: Viewport = { themeColor: "#f7f4ee" };

export default function BuyerMeetingLanding() {
  return <LandingPage contact={landingContact()} pixelId={env.metaPixelId} />;
}
