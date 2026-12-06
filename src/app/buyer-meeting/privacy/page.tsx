import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { env, landingContact } from "@/config/env";
import { LP_PRIVACY_VERSION } from "@/config/landing";
import { LP_OVERSEAS, LP_PROCESSORS } from "@/features/landing/content";
import { lpSerif } from "@/features/landing/fonts";
import { Wordmark } from "@/features/landing/landing-page";
import { PixelConsentReset } from "@/features/landing/meta-pixel";

export const metadata: Metadata = {
  title: { absolute: "개인정보처리방침 | TradeBridge 사전 이용 신청" },
  robots: { index: false, follow: false },
};

export default function LandingPrivacy() {
  const c = landingContact();
  const operator = c.operator || "TradeBridge";
  const pixel = !!env.metaPixelId;
  return (
    <div lang="ko" className={`lp ${lpSerif.variable} min-h-dvh bg-lp-ivory text-lp-ink`}>
      <header className="border-b border-lp-line bg-lp-ivory">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
          <Wordmark />
          <Link href="/buyer-meeting" className="inline-flex items-center gap-1.5 text-[15px] font-medium text-lp-navy hover:underline"><ArrowLeft className="size-4" aria-hidden />돌아가기</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-14 text-[16px] leading-[1.8] [&_h2]:mt-12 [&_h2]:text-[20px] [&_h2]:font-semibold [&_h2]:text-lp-navy [&_li]:mt-1.5 [&_p]:mt-3 [&_p]:text-lp-ink/90 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="font-lp-serif text-[32px] font-semibold leading-tight text-lp-navy">개인정보처리방침</h1>
        <p className="!mt-3 text-[14px] text-lp-mute">사전 이용 신청 페이지 · 시행일 {LP_PRIVACY_VERSION}</p>
        <p>{operator}(이하 “운영자”)는 해외 바이어 매칭·비즈니스 미팅 지원 서비스의 사전 이용 신청을 받으면서 아래와 같이 개인정보를 처리합니다.</p>

        <h2>1. 수집하는 항목과 방법</h2>
        <ul>
          <li>신청 양식(필수): 기업명, 연락처(휴대폰 번호 또는 이메일 중 하나), 희망 수출 국가, 동의 일시</li>
          <li>상담 연락 시(선택): 담당자 이름, 담당 직책, 현재 화장품 수출 여부 — 신청하신 분이 말씀해 주신 경우에만 기록합니다.</li>
          <li>방문 기록(자동): 광고 구분을 위한 유입 경로 값(UTM), 이 브라우저에 저장되는 무작위 방문 식별값, 기기 유형(모바일·태블릿·데스크톱), 직전 방문 사이트의 도메인, 페이지 내 버튼 클릭과 신청 진행 여부, 페이지의 어느 부분까지 보았는지와 머문 시간(10·30·60초 단위)</li>
        </ul>
        <p>방문 기록에는 이름·연락처가 포함되지 않습니다. IP 주소는 과도한 요청을 막는 데 잠시 사용할 뿐 저장하지 않습니다.</p>

        <h2>2. 이용 목적</h2>
        <ul>
          <li>서비스 출시 일정과 이용 조건 안내</li>
          <li>사전 이용 신청 확인과 상담 연락</li>
          <li>광고·안내 문구별 관심도 분석 등 서비스 수요 분석(통계 형태로만 이용)</li>
        </ul>

        <h2>3. 보유 기간과 파기</h2>
        <p>신청 정보는 신청일로부터 1년간 보관한 뒤 자동으로 삭제합니다. 그 전이라도 삭제를 요청하시면 지체 없이 파기합니다. 이름·연락처가 없는 방문 기록은 최대 13개월 보관 후 삭제합니다.</p>

        <h2>4. 동의를 거부할 권리</h2>
        <p>개인정보 수집·이용에 동의하지 않으실 수 있습니다. 이 경우 사전 이용 신청을 하실 수 없으며, 페이지 열람에는 제한이 없습니다.</p>

        <h2>5. 제3자 제공</h2>
        <p>신청 정보를 제3자에게 제공하지 않습니다. 바이어에게도 전달하지 않습니다.</p>

        <h2>6. 처리 위탁</h2>
        <ul>
          {LP_PROCESSORS.map((p) => <li key={p.name}>{p.name} — {p.task} ({p.location})</li>)}
        </ul>
        <p id="overseas"><strong className="font-semibold">국외 이전:</strong> 신청 정보는 아래와 같이 국외에 보관됩니다.</p>
        <ul>
          <li>이전받는 자: {LP_OVERSEAS.recipient}</li>
          <li>이전 국가: {LP_OVERSEAS.country}</li>
          <li>이전 일시와 방법: {LP_OVERSEAS.when}</li>
          <li>이전 항목: {LP_OVERSEAS.items}</li>
          <li>이용 목적: {LP_OVERSEAS.purpose}</li>
          <li>보유 기간: {LP_OVERSEAS.retention}</li>
          <li>거부 방법: {LP_OVERSEAS.refuse}</li>
        </ul>

        <h2 id="pixel">7. 광고 성과 측정 도구(Meta 픽셀)</h2>
        {pixel ? (
          <>
            <p>동의하신 경우에만 Meta Platforms, Inc.의 Meta 픽셀을 불러옵니다. 페이지 방문과 신청 완료 여부가 브라우저 정보·쿠키와 함께 Meta에 전송되어 광고 성과 측정에 쓰입니다. 신청 양식에 입력한 이름·이메일 등은 전송하지 않습니다. 동의하지 않아도 모든 기능을 이용할 수 있으며, 아래에서 언제든 철회할 수 있습니다.</p>
            <PixelConsentReset />
          </>
        ) : (
          <p>현재 이 페이지는 Meta 픽셀 등 외부 광고 측정 도구를 사용하지 않습니다. 사용하게 되면 이용 전에 동의를 받습니다.</p>
        )}

        <h2>8. 정보주체의 권리</h2>
        <p>신청하신 분은 언제든 자신의 개인정보 열람, 정정, 삭제, 처리 정지를 요청할 수 있습니다. 아래 문의처로 연락 주시면 지체 없이 조치합니다.</p>

        <h2>9. 개인정보 보호책임자와 문의처</h2>
        <ul>
          <li>개인정보 보호책임자: {c.privacyOfficer || "지정 후 기재"}</li>
          <li>문의: {c.email ? <a className="text-lp-gold-ink underline underline-offset-4" href={`mailto:${c.email}`}>{c.email}</a> : "준비 중"}</li>
        </ul>
        <p className="text-[14px] text-lp-mute">개인정보 침해에 대한 상담은 개인정보침해신고센터(국번 없이 118), 개인정보분쟁조정위원회(1833-6972)에도 문의하실 수 있습니다.</p>
      </main>
    </div>
  );
}
