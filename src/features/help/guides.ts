/**
 * Step-by-step usage guides. Single source for: page help buttons, the help center,
 * the dashboard "getting started" checklist and the AI helper (DEMO rules + LIVE grounding).
 * Pure data + pure functions (no React) so it can be unit-tested and sent to the model.
 */
import type { Role } from "@/types/domain";
import { localize } from "@/i18n/locales";

export type L = { ko: string; en: string };
export interface GuideStep { title: L; body: L; href?: string; action?: L }
export interface Guide {
  id: string;
  roles: Role[];
  title: L;
  summary: L;
  /** Path prefixes this guide explains (most specific wins). */
  paths: string[];
  keywords: string[];
  steps: GuideStep[];
  tips?: L[];
}

const both: Role[] = ["EXPORTER", "BUYER"];

export const GUIDES: Guide[] = [
  {
    id: "signup", roles: both, paths: ["/signup"],
    title: { ko: "계정 만들기", en: "Create an account" },
    summary: { ko: "회사 유형을 고르고 업무용 이메일을 확인합니다.", en: "Choose your company type and confirm your work email." },
    keywords: ["회원가입", "이메일 확인", "가입", "signup", "verify"],
    steps: [
      { title: { ko: "회사 유형 선택", en: "Choose a company type" }, body: { ko: "'브랜드 · 수출기업입니다' 또는 '해외 바이어입니다'를 누릅니다. 바꾸려면 '유형 다시 선택'을 누르세요.", en: "Choose Brand / Seller or Buyer. Use Change type if you need to switch." } },
      { title: { ko: "계정 정보 입력", en: "Enter account details" }, body: { ko: "이름·업무용 이메일·비밀번호를 적고 필수 동의를 확인한 뒤 '가입하고 확인 메일 받기'를 누릅니다.", en: "Enter your name, work email and password, review required consent, then press Create account." } },
      { title: { ko: "이메일 확인", en: "Confirm your email" }, body: { ko: "받은 메일의 링크를 눌러 가입을 마칩니다. 없으면 '확인 메일 다시 보내기'를 누르세요.", en: "Open the email link to finish. Use Send the email again if it did not arrive." } },
    ],
  },
  {
    id: "password-reset", roles: both, paths: ["/reset-password"],
    title: { ko: "비밀번호 다시 설정하기", en: "Reset your password" },
    summary: { ko: "로그인 화면에서 새 링크를 받아 비밀번호를 바꿉니다.", en: "Request a link from sign-in and choose a new password." },
    keywords: ["비밀번호", "재설정", "로그인", "password", "reset"],
    steps: [
      { title: { ko: "재설정 링크 받기", en: "Request a reset link" }, body: { ko: "로그인의 '비밀번호를 잊으셨나요?'를 누르고 이메일을 입력합니다.", en: "Press Forgot your password? on the sign-in page and enter your email." } },
      { title: { ko: "새 비밀번호 저장", en: "Save a new password" }, body: { ko: "메일의 링크를 연 뒤 새 비밀번호를 두 번 입력하고 '비밀번호 변경'을 누릅니다.", en: "Open the email link, enter the new password twice and press Change password." } },
    ],
  },
  {
    id: "local-test-login", roles: both, paths: ["/login"],
    title: { ko: "기업과 바이어로 실제 연결 시험하기", en: "Testing both sides of a live meeting" },
    summary: { ko: "임시 계정으로 로그인해 일반 사용자처럼 쓰거나, 두 역할이 같은 테스트 회의 방에 바로 들어갑니다.", en: "Sign in with a test account to use the service normally, or put both roles straight into the same test meeting room." },
    keywords: ["로그인", "임시", "테스트", "login", "test"],
    steps: [
      { title: { ko: "기업으로 로그인", en: "Sign in as the exporter" }, body: { ko: "로그인 화면의 '실제 연결 테스트'에서 수출기업 임시 아이디를 고르고 안내받은 비밀번호를 입력한 뒤 '임시 계정으로 로그인'을 누릅니다.", en: "Under Live connection test, select the exporter account, enter the temporary password you received, and press Sign in with test account." } },
      { title: { ko: "바이어로 로그인", en: "Sign in as the buyer" }, body: { ko: "Chrome 시크릿 창에서 같은 주소를 열고 바이어 임시 아이디로 로그인합니다.", en: "Open the same address in a private Chrome window and sign in with the buyer test account." } },
      { title: { ko: "갈 곳 고르기", en: "Choose where to go" }, body: { ko: "'로그인 후 갈 곳'에서 '홈'을 고르면 일반 사용자처럼 서비스를 씁니다. '테스트 회의 방'을 고르면 기업과 바이어가 같은 회의 방으로 바로 들어갑니다.", en: "Under 'After sign-in', choose Home to use the service like a normal user, or Test meeting room to put the company and the buyer straight into the same room." } },
    ],
  },
  {
    id: "onboarding", roles: both, paths: ["/app/onboarding"],
    title: { ko: "첫 프로필 만들기", en: "Setting up your profile" },
    summary: { ko: "수출기업은 여섯 단계, 바이어는 세 단계(회사·판매처·찾는 제품)로 시작합니다.", en: "Brands set up in six steps and buyers in three: company, where you sell, and what you source." },
    keywords: ["가입", "프로필", "회사", "첫 로그인", "sign up", "setup", "onboarding", "profile"],
    steps: [
      { title: { ko: "회사 정보", en: "Company details" }, body: { ko: "회사명과 담당자 연락처를 확인합니다. 필수 항목을 적고 '저장하고 제품 등록' 또는 다음 버튼을 누르세요.", en: "Confirm company and contact details, complete required fields, then press the save and continue button." } },
      { title: { ko: "제품 또는 유통 정보", en: "Product or distribution" }, body: { ko: "수출기업은 제품을 입력하고 '저장하고 추가'로 여러 개를 등록할 수 있습니다. 등록을 마치면 '다음 단계로'를 누르세요. 바이어는 판매 국가·채널을 입력합니다.", en: "Brands can add several products with 'Save and add another', then press 'Continue'. Buyers enter their countries and channels." } },
      { title: { ko: "원하는 상대 조건", en: "Partner criteria" }, body: { ko: "찾는 국가·제품·조건을 고른 뒤 저장 버튼을 누릅니다. 아직 모르는 항목은 그대로 두세요. 바이어는 맨 아래 '브랜드의 미팅 요청 받기'(기본 켜짐)를 정한 뒤 '저장하고 시작하기'를 누르면 홈으로 이동합니다. 이 스위치는 나중에 미팅 화면 오른쪽 위에서 바꿀 수 있습니다.", en: "Choose the countries, products and conditions you need, then save. Leave unknown optional items blank. Buyers set Take meeting requests from brands at the bottom (on by default), then press Save and get started to go to Home. The same switch is at the top right of Meetings later." } },
      { title: { ko: "상대 살펴보기", en: "Browse partners" }, body: { ko: "(수출기업) 탐색 목록에서 실제 등록된 바이어를 살펴보고 필요하면 '저장'을 누르세요. 바이어는 나중에 '브랜드 탐색' 메뉴에서 언제든 찾을 수 있습니다.", en: "(Brands) Browse listed buyers and press Save on those you want to revisit. Buyers can browse brands any time from Discover brands." } },
      { title: { ko: "미팅 준비", en: "Prepare a meeting" }, body: { ko: "'미팅 요청'은 내용을 마지막으로 확인한 뒤에만 보냅니다. 지금 보내지 않으려면 '나중에 하기'를 누르세요.", en: "A meeting request is sent only after your final review. Press Skip for now if you are not ready." } },
      { title: { ko: "준비 확인", en: "Review setup" }, body: { ko: "공개 상태와 요청 여부를 확인하고 '내 워크스페이스 시작하기'를 누르세요. 중간에 나가려면 '저장 후 나가기'를 누릅니다.", en: "Check profile status and requests, then press Open my workspace. Use Save and exit if you need to leave sooner." } },
    ],
  },
  {
    id: "exporter-start", roles: ["EXPORTER"], paths: ["/app/dashboard"],
    title: { ko: "처음 시작하기: 전체 순서", en: "Getting started" },
    summary: { ko: "홈의 '할 일' 목록에서 버튼만 누르면 됩니다. 왼쪽 메뉴는 '거래'(바이어 탐색·저장한 바이어·매칭 관리·메시지·미팅)와 '관리'(제품 관리·기업 프로필·바이어 조건)로 나뉘어 있어요.", en: "Just press the buttons in Home's to-do list. The left menu has two groups: Deals (Discover buyers, Saved buyers, Match management, Messages, Meetings) and Manage (Products, Company profile, Buyer criteria)." },
    keywords: ["처음", "시작", "순서", "무엇부터", "뭐부터", "어떻게", "사용법", "start", "begin", "first", "how"],
    steps: [
      { title: { ko: "회사 정보 입력", en: "Enter company info" }, body: { ko: "바이어가 가장 먼저 보는 정보입니다. 회사 소개, 생산 가능 수량, 인증, 수출하고 싶은 국가를 적습니다.", en: "This is what buyers see first: description, capacity, certifications and target countries." }, href: "/app/company", action: { ko: "회사 정보 열기", en: "Open company info" } },
      { title: { ko: "제품 등록", en: "Add a product" }, body: { ko: "제품명, 사진, 최소 주문 수량(MOQ), 공급 단가를 입력합니다. 1개만 등록해도 바이어 추천이 시작됩니다.", en: "Name, photo, minimum order quantity (MOQ) and unit price. One product is enough to start recommendations." }, href: "/app/products/new", action: { ko: "제품 등록하기", en: "Add product" } },
      { title: { ko: "바이어 탐색", en: "Discover buyers" }, body: { ko: "'AI 추천' 탭에 우리 제품과 잘 맞는 바이어가 점수 순으로 나옵니다. '저장'을 누르면 '저장한 바이어'에 모입니다. 점수 옆의 이유(국가·가격·제품군 일치)를 확인하세요.", en: "Buyers are ranked by fit. Check the reasons next to the score (country, price, category)." }, href: "/app/buyers", action: { ko: "바이어 탐색", en: "Discover buyers" } },
      { title: { ko: "미팅 요청", en: "Request a meeting" }, body: { ko: "바이어 화면에서 '미팅 요청'을 누르고 가능한 시간을 2~3개 고릅니다. 시간은 바이어 현지 시간으로 자동 변환됩니다.", en: "Press Request meeting on a buyer and pick 2–3 times. Times are converted to the buyer's time zone automatically." } },
      { title: { ko: "화상회의 + AI 통역", en: "Video meeting + AI interpreting" }, body: { ko: "바이어가 시간을 수락하면 '미팅'에 표시됩니다. 시간이 되면 '화상회의 입장'을 누르세요. 한국어로 말하면 바이어에게 영어로 통역됩니다.", en: "Once accepted, it appears under Meetings. Press Join video meeting at the time. Speak Korean; the buyer hears English." }, href: "/app/meetings", action: { ko: "미팅 보기", en: "View meetings" } },
    ],
  },
  {
    id: "company", roles: ["EXPORTER"], paths: ["/app/company"],
    title: { ko: "회사 정보 입력하기", en: "Filling in company info" },
    summary: { ko: "바이어가 회사를 판단하는 첫 화면입니다. 빈칸이 적을수록 추천 점수와 응답률이 올라갑니다.", en: "Buyers look here first. A complete profile gets better matches and more replies." },
    keywords: ["회사", "기업", "프로필", "소개", "인증", "주소", "소재지", "자동", "카탈로그", "pdf", "company", "profile", "certification", "autofill", "catalog"],
    steps: [
      { title: { ko: "자료로 자동 입력(추천)", en: "Fill from documents (recommended)" }, body: { ko: "화면 위 '자료로 자동 입력'을 눌러 카탈로그·회사소개서 PDF나 홈페이지 주소를 넣으면 AI가 채울 수 있는 칸을 찾아 줍니다. 근거 문장을 보고 맞는 항목만 고른 뒤 '저장'을 누르세요. 자료에 없는 내용은 채우지 않습니다.", en: "Press 'Fill from documents' and add a catalog PDF, deck or website. AI suggests values with the sentence it found them in. Tick the right ones, then Save. Nothing is filled in that the source doesn't say." } },
      { title: { ko: "기본 정보", en: "Basics" }, body: { ko: "회사명(한글·영문), 브랜드명, 소재지, 설립 연도를 입력합니다. 영문명은 바이어 화면에 그대로 보입니다.", en: "Company name (Korean and English), brand, location, founding year. The English name is shown to buyers." } },
      { title: { ko: "수출 정보", en: "Export details" }, body: { ko: "이미 수출 중인 국가와 앞으로 수출하고 싶은 국가, 원하는 판매 채널(온라인·드럭스토어 등)을 고릅니다. 바이어 추천에 직접 쓰입니다.", en: "Countries you export to now, target countries and sales channels. These drive buyer recommendations." } },
      { title: { ko: "인증·생산 능력", en: "Certifications & capacity" }, body: { ko: "CGMP, ISO 22716, CPNP, FDA 등 보유 인증과 월 생산 가능 수량을 적습니다. 인증은 쉼표(,)로 여러 개 입력할 수 있습니다.", en: "Add certifications (CGMP, ISO 22716, CPNP, FDA…) and monthly capacity. Separate multiple with commas." } },
      { title: { ko: "매칭 추가 정보(선택)", en: "Extra matching details (optional)" }, body: { ko: "회사 유형, MOQ 협의 여부, 샘플, 이미 독점 계약이 있는 나라, 나라별 제품 등록 상태를 고릅니다. 모르면 '미정'으로 두세요. 추천에서 빠지지 않고 '확인 필요'로만 표시됩니다.", en: "Business type, MOQ negotiation, samples, countries under existing exclusivity, registration per country. Leave 'not decided' if unsure. You are never excluded for it." } },
      { title: { ko: "공개 범위", en: "Who can see what" }, body: { ko: "공급 가격·판매 실적·증빙 자료를 '모든 회원', '미팅 상대에게만', '공개 안 함' 중에서 고릅니다.", en: "Choose who sees prices, track record and evidence: all members, meeting counterparts only, or nobody." } },
      { title: { ko: "저장", en: "Save" }, body: { ko: "화면 위 '저장'을 누르면 바로 반영됩니다. 언제든 다시 고칠 수 있습니다.", en: "Press Save at the top. You can edit any time." } },
    ],
  },
  {
    id: "product", roles: ["EXPORTER"], paths: ["/app/products"],
    title: { ko: "제품 등록하기", en: "Adding a product" },
    summary: { ko: "제품 1개당 한 번 등록합니다. 최소 주문 수량(MOQ)과 공급 단가는 바이어 추천에 꼭 필요합니다.", en: "Register each product once. MOQ and unit price are required for matching." },
    keywords: ["제품", "상품", "등록", "사진", "이미지", "moq", "최소", "주문", "단가", "가격", "product", "price", "photo"],
    steps: [
      { title: { ko: "'제품 등록' 누르기", en: "Press Add product" }, body: { ko: "제품 화면 오른쪽 위의 '제품 등록' 버튼을 누릅니다.", en: "Press Add product at the top right of Products." }, href: "/app/products/new", action: { ko: "제품 등록하기", en: "Add product" } },
      { title: { ko: "이름·설명", en: "Name & description" }, body: { ko: "한글 제품명과 영문 제품명을 모두 적습니다. 바이어는 영문명을 봅니다.", en: "Enter both Korean and English names; buyers see the English one." } },
      { title: { ko: "MOQ·단가", en: "MOQ & price" }, body: { ko: "MOQ는 일반 주문의 최소 개수입니다. 공급 단가는 개당 가격(USD 권장)입니다.", en: "MOQ is the minimum for regular orders. Unit price is per piece (USD recommended)." } },
      { title: { ko: "샘플과 시험 주문 구분", en: "Separate samples and trial orders" }, body: { ko: "'샘플 제공 가능'을 고른 뒤 '소량 시험 주문'에서 가능·수량 협의·불가를 따로 선택하세요. 가능하면 '시험 주문 최소 수량'을 적을 수 있습니다.", en: "Set Samples available separately from Small trial orders. Choose Available, Quantity negotiable or Unavailable. If available, enter a Trial minimum if known." } },
      { title: { ko: "사진·서류", en: "Photos & documents" }, body: { ko: "제품 사진과 성분표·인증서를 올립니다. 사진은 JPG·PNG, 서류는 PDF를 권장합니다.", en: "Upload product photos, ingredient lists and certificates. Use JPG or PNG for photos and PDF for documents." } },
      { title: { ko: "공개 여부", en: "Visibility" }, body: { ko: "'공개'를 켜야 바이어 제품 목록에 보입니다. 준비 중이면 꺼 두세요.", en: "Turn on Public to show it to buyers. Leave it off while preparing." } },
    ],
  },
  {
    id: "buyers", roles: ["EXPORTER"], paths: ["/app/buyers"],
    title: { ko: "바이어 탐색과 점수 읽는 법", en: "Finding buyers and reading scores" },
    summary: { ko: "점수는 우리 제품과 바이어 조건이 얼마나 맞는지를 100점 만점으로 보여줍니다. 60점 이상부터 미팅 요청을 권장합니다.", en: "The score (out of 100) shows how well the buyer fits your products. We suggest requesting meetings from 60 up." },
    keywords: ["바이어", "점수", "추천", "매칭", "필터", "국가", "buyer", "score", "match", "filter"],
    steps: [
      { title: { ko: "목록 보기", en: "Browse the list" }, body: { ko: "잘 맞는 바이어가 위에 나옵니다. 국가·바이어 유형·채널로 좁혀 볼 수 있습니다.", en: "Best fits are on top. Narrow by country, buyer type or channel." }, href: "/app/buyers", action: { ko: "바이어 탐색", en: "Discover buyers" } },
      { title: { ko: "점수 이유 확인", en: "Check the reasons" }, body: { ko: "초록색은 맞는 조건, 주황색은 일부만 맞는 조건, 회색은 정보가 부족한 조건입니다. '정보 충족도'가 낮으면 점수가 덜 정확할 수 있습니다.", en: "Green = matches, orange = partial, grey = not enough information. Low data coverage means the score is less certain." } },
      { title: { ko: "바이어 상세", en: "Buyer details" }, body: { ko: "바이어를 누르면 원하는 가격대, 최소 주문량, 필수 인증이 나옵니다. 필수 인증이 없으면 미팅 요청이 어려울 수 있습니다.", en: "Open a buyer to see price range, order size and required certifications." } },
    ],
  },
  {
    id: "request", roles: ["EXPORTER"], paths: ["/app/meetings"],
    title: { ko: "미팅 요청하고 일정 잡기", en: "Requesting and scheduling a meeting" },
    summary: { ko: "가능한 시간을 여러 개 보내면 바이어가 하나를 고릅니다. 바이어는 정해진 기한 안에 답해야 하며, 답이 없으면 비슷한 다른 바이어를 추천해 드립니다.", en: "Offer several times and the buyer picks one. If they don't reply by the deadline, we suggest similar buyers." },
    keywords: ["미팅", "요청", "일정", "시간", "수락", "거절", "변경", "취소", "기한", "meeting", "request", "schedule", "time", "cancel"],
    steps: [
      { title: { ko: "미팅·사전 채팅 신청", en: "Request meeting and pre-chat" }, body: { ko: "바이어 상세에서 '미팅 요청'을 누르고 제품·시간·메시지를 적은 뒤 '미팅·사전 채팅 신청'을 누릅니다. 데모는 모의 결제로 열리고, 운영에서는 결제 확인 후 상대에게 전달됩니다.", en: "On a buyer, press Request meeting, enter products, times and a message, then press Request meeting and pre-chat. The request is sent once payment is confirmed; in the trial, payment is simulated." } },
      { title: { ko: "미팅 전 번역 채팅", en: "Translated chat before the meeting" }, body: { ko: "요청이 전달되면 상세의 '메시지'에서 '답장 쓰기'와 '보내기'로 인사와 조건을 나눌 수 있습니다. 상대 언어 번역과 원문을 확인하세요.", en: "After the request is released, use Write a reply and Send under Messages to introduce yourself and discuss terms. Check the translation and original." }, href: "/app/messages", action: { ko: "메시지 열기", en: "Open messages" } },
      { title: { ko: "원문과 번역 확인", en: "Check the original and translation" }, body: { ko: "상세의 '요청 내용'에서 원문과 상대방이 읽을 번역을 확인합니다. 바이어 국가에 맞는 언어가 기본으로 선택되며 '번역 언어'에서 바꿀 수 있습니다. '번역 다시 시도'로 실패한 번역을 다시 불러옵니다.", en: "Under Request, check the original and the translation. The default follows the buyer's country. Choose Translation language to change it, or Retry translation if it fails." } },
      { title: { ko: "답 기다리기", en: "Wait for the reply" }, body: { ko: "바이어가 시간을 고르면 알림이 옵니다. 다른 시간을 제안하면 '미팅'에서 수락하거나 다시 제안할 수 있습니다.", en: "You get a notification when the buyer picks a time. If they suggest another time, accept or counter under Meetings." }, href: "/app/meetings", action: { ko: "미팅 보기", en: "View meetings" } },
      { title: { ko: "일정 확정", en: "Confirm" }, body: { ko: "시간이 정해지면 '일정 확정'을 누릅니다. 확정된 미팅은 '예정 미팅'에 나옵니다.", en: "Press Confirm once a time is agreed. It then shows under Upcoming meetings." } },
      { title: { ko: "처리 동의", en: "Consent" }, body: { ko: "미팅 상세에서 음성 통역·자막 저장·AI 회의록 동의를 켭니다. 양쪽 모두 동의해야 AI 통역이 켜집니다.", en: "On the meeting page, turn on consent for interpreting, transcript storage and AI minutes. Both sides must consent." } },
    ],
  },
  {
    id: "respond", roles: ["BUYER"], paths: ["/app/meetings"],
    title: { ko: "Answering a meeting request", en: "Answering a meeting request" },
    summary: { ko: "Pick one of the proposed times, suggest another time, or decline. Please answer before the deadline.", en: "Pick one of the proposed times, suggest another time, or decline. Please answer before the deadline." },
    keywords: ["request", "accept", "decline", "time", "reschedule", "deadline", "pause", "taking requests", "미팅", "수락", "거절", "요청 받기"],
    steps: [
      { title: { ko: "Open the request", en: "Open the request" }, body: { ko: "Requests waiting for you are on Home and under Meetings.", en: "Requests waiting for you are on Home and under Meetings." }, href: "/app/meetings", action: { ko: "Meetings", en: "Meetings" } },
      { title: { ko: "Choose a time", en: "Choose a time" }, body: { ko: "Times are shown in your time zone. Press Accept next to the one that works.", en: "Times are shown in your time zone. Press Accept next to the one that works." } },
      { title: { ko: "Or propose / decline", en: "Or propose / decline" }, body: { ko: "None fit? Propose new times. Not interested? Decline with a short reason so the brand can improve.", en: "None fit? Propose new times. Not interested? Decline with a short reason so the brand can improve." } },
      { title: { ko: "Consent", en: "Consent" }, body: { ko: "Turn on consent for interpreting, transcript storage and AI minutes on the meeting page.", en: "Turn on consent for interpreting, transcript storage and AI minutes on the meeting page." } },
      { title: { ko: "Pause new requests", en: "Pause new requests" }, body: { ko: "Not taking meetings for now? Turn off Taking meeting requests at the top right of Meetings. Brands cannot send new requests; meetings already set up go ahead. Turn it on again any time.", en: "Not taking meetings for now? Turn off Taking meeting requests at the top right of Meetings. Brands cannot send new requests; meetings already set up go ahead. Turn it on again any time." }, href: "/app/meetings", action: { ko: "Meetings", en: "Meetings" } },
    ],
  },
  {
    id: "meeting-room", roles: both, paths: ["/app/meetings/"],
    title: { ko: "화상회의와 AI 통역 사용법", en: "Using the video meeting and AI interpreting" },
    summary: { ko: "회의 시간에 '화상회의 입장'을 누르고, 마이크·카메라를 확인한 뒤 'AI 통역'을 켭니다. 이어폰을 착용하면 상대방 목소리가 울리는 것을 줄일 수 있습니다.", en: "Press Join video meeting, check your microphone and camera, then turn on the AI interpreter. Wear headphones to reduce echo." },
    keywords: ["화상", "회의", "통역", "번역", "자막", "마이크", "카메라", "소리", "음성", "이어폰", "안들려", "안 들려", "video", "interpret", "translate", "caption", "mic", "camera", "audio", "sound"],
    steps: [
      { title: { ko: "입장 전 확인", en: "Before joining" }, body: { ko: "브라우저가 마이크·카메라 권한을 물으면 '허용'을 누릅니다. 양쪽에서 필요한 항목을 켜고 '동의 저장'을 누른 뒤 '미팅 입장'을 누릅니다.", en: "Allow microphone and camera access. Each person selects the consent options, presses Save consent, then presses Join meeting." } },
      { title: { ko: "통역 방식과 들을 언어 선택", en: "Choose the mode and listening language" }, body: { ko: "'통역 방식'의 '화장품 전문 통역'은 용어 정확도를 우선하며 문장이 끝난 뒤 번역합니다. '내가 들을 언어'에서 한국어 또는 영어를 고릅니다. 빠른 반응이 필요하면 통역을 끈 상태에서 '빠른 실시간 통역'으로 바꿀 수 있습니다.", en: "Cosmetics specialist favors accurate terms and translates after each sentence. Choose Korean or English under Language I hear. For faster replies, turn interpreting off and choose Fast realtime." } },
      { title: { ko: "AI 통역 켜기", en: "Turn on interpreting" }, body: { ko: "상대방도 마이크를 연결하면 'AI 통역 OFF'를 눌러 켭니다. 상대가 말하면 '통역 중'이 표시되며, 번역된 음성과 자막이 나옵니다.", en: "Once the other person connects their microphone, press AI interpreter OFF to turn it on. Interpreting appears when they speak and you receive translated audio and captions." } },
      { title: { ko: "원음·통역 소리 조절", en: "Original vs. interpreted volume" }, body: { ko: "화면 아래 두 개의 볼륨으로 상대방 원래 목소리와 통역 목소리 크기를 따로 조절합니다.", en: "Two sliders control the original voice and the interpreted voice separately." } },
      { title: { ko: "숫자·용어 확인 표시", en: "Number & term warnings" }, body: { ko: "가격·수량·날짜가 통역 과정에서 바뀐 것 같으면 자막에 주황색 '확인 필요'가 뜹니다. 그 자리에서 숫자를 다시 말해 확인하세요.", en: "If a price, quantity or date may have changed in translation, an orange 'check' flag appears. Confirm the number aloud." } },
      { title: { ko: "끝내기", en: "Ending" }, body: { ko: "양쪽에서 마지막 자막이 표시됐는지 확인하고 '종료'를 누릅니다. 미팅 상세에서 회의록을 만들 수 있습니다.", en: "Check that the last captions are visible on both sides, then press End. You can generate minutes on the meeting page." } },
    ],
    tips: [
      { ko: "같은 공간에서 두 기기를 쓰면 소리가 울립니다. 이어폰을 쓰세요.", en: "Two devices in one room cause echo. Use headphones." },
      { ko: "통역이 끊겨도 화상회의는 계속됩니다. 'AI 통역'을 다시 눌러 보세요.", en: "If interpreting drops, the call continues. Press AI interpreting again." },
    ],
  },
  {
    id: "after-meeting", roles: both, paths: ["/app/meetings/"],
    title: { ko: "회의록 확인과 승인", en: "Reviewing and approving the minutes" },
    summary: { ko: "회의가 끝나면 AI가 회의록과 거래조건 후보를 만듭니다. 양쪽이 모두 '승인'해야 확정됩니다. AI가 만든 숫자는 반드시 확인하세요.", en: "After the meeting AI drafts minutes and candidate trade terms. Both sides must approve. Always check AI numbers." },
    keywords: ["회의록", "요약", "승인", "거래조건", "minutes", "summary", "approve", "terms"],
    steps: [
      { title: { ko: "회의록 만들기", en: "Generate minutes" }, body: { ko: "미팅 상세의 '회의록' 탭에서 'AI 회의록 생성'을 누릅니다.", en: "On the meeting page, open Minutes and press Generate." } },
      { title: { ko: "내용 확인·수정", en: "Check & edit" }, body: { ko: "각 항목 옆 출처를 누르면 실제 발언을 볼 수 있습니다. 틀린 내용은 직접 고칩니다. 고치면 상대방 승인이 다시 필요합니다.", en: "Click a source to see what was actually said. Editing resets the other side's approval." } },
      { title: { ko: "승인", en: "Approve" }, body: { ko: "'승인'을 누르고 상대방 승인을 기다립니다. 거래조건 후보(MOQ·단가 등)도 양쪽이 확인해야 확정됩니다.", en: "Press Approve and wait for the other side. Candidate terms (MOQ, price…) also need both confirmations." } },
    ],
  },
  {
    id: "assistant-followups", roles: ["EXPORTER"], paths: ["/app/dashboard", "/app/meetings/"],
    title: { ko: "미팅 후 AI 비서", en: "Post-meeting assistant" },
    summary: { ko: "미팅이 끝나고 회의록이 만들어지면 AI 비서가 대화 내용을 보고 다음 할 일을 준비합니다. 바이어에게 나가는 일은 '네, 보내 주세요'를 누르셔야만 보내고, 직접 하셔야 하는 일(샘플 발송 등)은 할 일로 넣어 알려 드려요.", en: "After the notes are made, the assistant reads the meeting and prepares next steps. Nothing reaches the buyer until you press 'Yes, send'; things only you can do (like shipping samples) become to-dos." },
    keywords: ["AI 비서", "비서", "에이전트", "제안", "자동", "인증서 보내기", "견적 보내기", "후속", "assistant", "agent", "suggestion", "follow-up"],
    steps: [
      { title: { ko: "홈에서 확인", en: "Check Home" }, body: { ko: "홈의 'AI 비서가 준비한 일'에 카드가 나타납니다. 카드마다 왜 제안하는지(미팅에서 나온 말)가 함께 적혀 있습니다.", en: "Cards appear under 'Your assistant prepared' on Home, each with the words from the meeting that triggered it." }, href: "/app/dashboard", action: { ko: "홈 열기", en: "Open Home" } },
      { title: { ko: "보내기 · 수정 · 괜찮아요", en: "Send · Edit · No thanks" }, body: { ko: "'네, 보내 주세요'를 누르면 바이어에게 바로 보냅니다. 글이나 단가를 고치려면 '수정'을, 필요 없으면 '괜찮아요'를 누르세요.", en: "Press 'Yes, send' to send it. Use 'Edit' to change the text or price, or 'No thanks' to skip." } },
      { title: { ko: "자료가 없을 때", en: "When a file is missing" }, body: { ko: "바이어가 요청한 인증서가 등록되어 있지 않으면 '파일을 올려 주세요' 할 일로 알려 드립니다. 제품 화면의 서류에 올린 뒤 미팅 화면에서 '다시 살펴보기'를 누르면 보낼 준비를 해 드립니다.", en: "If a requested certificate isn't uploaded, you get an 'Upload the file' to-do. Upload it to the product's documents, then press 'Look again' on the meeting page." } },
      { title: { ko: "하지 않는 일", en: "What it never does" }, body: { ko: "주문 확정이나 거래조건 합의는 하지 않습니다. 실물 샘플 발송, 계약 서명처럼 사람이 해야 하는 일은 체크리스트로만 알려 드려요.", en: "It never confirms orders or agrees terms. Physical steps like shipping samples or signing are reminders with a checklist." } },
    ],
  },
  {
    id: "deals", roles: both, paths: ["/app/deals"],
    title: { ko: "견적·샘플·거래 진행하기", en: "Quotes, samples and deal progress" },
    summary: { ko: "미팅이 끝나면 거래가 자동으로 만들어집니다. 견적 요청 → 견적 전달 → 샘플 → 조건 협의 → 주문 확정 순서로 진행됩니다.", en: "A deal is created after the meeting: quote request → quote → sample → negotiation → order confirmed." },
    keywords: ["거래", "견적", "샘플", "주문", "계약", "단계", "deal", "quote", "sample", "order", "contract"],
    steps: [
      { title: { ko: "거래 목록", en: "Deal list" }, body: { ko: "'거래 진행'에서 바이어별 현재 단계를 한눈에 봅니다. 카드를 끌어 단계를 옮기거나 카드 안에서 단계를 고를 수 있습니다.", en: "Deals shows each partner's current stage. Drag a card or choose the stage inside it." }, href: "/app/deals", action: { ko: "거래 진행 보기", en: "View deals" } },
      { title: { ko: "견적", en: "Quotes" }, body: { ko: "바이어가 견적을 요청하면 알림이 옵니다. 거래 상세에서 단가·수량·유효기간을 적어 '견적 전달'을 누릅니다.", en: "When a buyer requests a quote, open the deal, enter price, quantity and validity, then Send quote." } },
      { title: { ko: "샘플", en: "Samples" }, body: { ko: "샘플 요청에 배송지가 함께 옵니다. 발송 후 운송장 번호를 입력하세요.", en: "Sample requests include the address. Enter the tracking number after shipping." } },
      { title: { ko: "주문 확정", en: "Order confirmed" }, body: { ko: "주문 확정은 양쪽이 모두 '확인'을 눌러야 기록됩니다. 실제 결제·송금은 이 서비스에서 일어나지 않습니다.", en: "An order is marked confirmed only when both sides confirm it. No payment is made in this service." } },
    ],
  },
  {
    id: "buyer-start", roles: ["BUYER"], paths: ["/app/dashboard"],
    title: { ko: "Getting started as a buyer", en: "Getting started as a buyer" },
    summary: { ko: "Complete your sourcing profile, browse Korean brands, and answer meeting requests. Meetings are interpreted live between English and Korean.", en: "Complete your sourcing profile, browse Korean brands, and answer meeting requests. Meetings are interpreted live between English and Korean." },
    keywords: ["start", "begin", "first", "how", "처음", "시작"],
    steps: [
      { title: { ko: "Sourcing profile", en: "Sourcing profile" }, body: { ko: "Tell brands what you look for: categories, price range, order size and must-have certifications.", en: "Tell brands what you look for: categories, price range, order size and must-have certifications." }, href: "/app/profile", action: { ko: "Open profile", en: "Open profile" } },
      { title: { ko: "Browse products", en: "Browse products" }, body: { ko: "Filter by category, price and certification. Save products with the heart icon.", en: "Filter by category, price and certification. Save products with the heart icon." }, href: "/app/marketplace", action: { ko: "Browse", en: "Browse" } },
      { title: { ko: "Answer requests", en: "Answer requests" }, body: { ko: "Brands send meeting requests with proposed times. Accept one, propose another, or decline.", en: "Brands send meeting requests with proposed times. Accept one, propose another, or decline." }, href: "/app/meetings", action: { ko: "Meetings", en: "Meetings" } },
      { title: { ko: "Join the meeting", en: "Join the meeting" }, body: { ko: "At the scheduled time press Join video meeting and turn on AI interpreting.", en: "At the scheduled time press Join video meeting and turn on AI interpreting." } },
    ],
  },
  {
    id: "demand", roles: ["BUYER"], paths: ["/app/profile"],
    title: { ko: "Listing what you are sourcing now", en: "Listing what you are sourcing now" },
    summary: { ko: "Your company profile stays the same; current needs change. Add each need separately so brands are matched to it.", en: "Your company profile stays the same; current needs change. Add each need separately so brands are matched to it." },
    keywords: ["demand", "need", "sourcing", "looking", "quantity", "timing", "수요"],
    steps: [
      { title: { ko: "Add need", en: "Add need" }, body: { ko: "On your profile, press Add need under 'Current sourcing needs'. A one-line summary is enough; leave unknown fields empty.", en: "On your profile, press Add need under 'Current sourcing needs'. A one-line summary is enough; leave unknown fields empty." }, href: "/app/profile", action: { ko: "Open profile", en: "Open profile" } },
      { title: { ko: "구매 목적과 수량", en: "Purchase purpose and quantity" }, body: { ko: "'수요 추가'에서 샘플·소량 시험 주문·일반 주문 중 하나를 고르세요. 시험 주문은 희망 수량과, 반드시 지켜야 할 때만 '시험 주문 절대 상한'을 따로 적습니다.", en: "Under Add need, choose Sample, Small trial order or Regular order. For trial orders, enter a preferred quantity and an Absolute trial order limit only if you cannot exceed it." } },
      { title: { ko: "Keep it current", en: "Keep it current" }, body: { ko: "Press 'Still looking' at least every 3 months, or Close when done. Old needs are marked 're-confirm' for brands.", en: "Press 'Still looking' at least every 3 months, or Close when done. Old needs are marked 're-confirm' for brands." } },
    ],
  },
  {
    id: "company-check", roles: both, paths: ["/app/company", "/app/profile", "/app/meetings"],
    title: { ko: "회사·담당자 확인", en: "Company and contact check" },
    summary: { ko: "미팅을 신청하려면 회사가 실제로 있는지와 담당자가 그 회사 소속인지를 확인합니다. 대부분 몇 분 안에 끝납니다.", en: "Before you request a meeting we check that the company exists and that you work there. It usually takes a few minutes." },
    keywords: ["사업자", "사업자등록번호", "회사 확인", "담당자", "회사 메일", "코드", "business number", "company check", "work email", "code"],
    steps: [
      { title: { ko: "사업체 확인", en: "Business check" }, body: { ko: "사업자등록번호·대표자 이름·개업일을 넣으면 국세청 정보와 자동으로 대조합니다. 해외 회사는 등록번호(EU VAT, LEI 등)를 넣습니다.", en: "Enter your company registration number (EU VAT, LEI or your country's number). We check it against the official registry where one is available." }, href: "/app/company" },
      { title: { ko: "담당자 확인", en: "Contact check" }, body: { ko: "회사 홈페이지와 같은 주소의 회사 메일로 6자리 코드를 받아 입력합니다. 회사 메일이 없으면 재직 증명 자료를 올리면 운영팀이 확인합니다.", en: "Get a 6-digit code at your work email on the same domain as your company website. No work email? Upload a proof of employment and our team will review it." } },
      { title: { ko: "확인 중에도 신청 가능", en: "Request while in review" }, body: { ko: "두 항목이 '확인 중' 이상이면 미팅을 신청할 수 있습니다. 번호와 메일 주소는 본인과 운영팀만 봅니다.", en: "You can request a meeting once both items are at least in review. Only you and our team see the number and email." } },
    ],
  },
  {
    id: "verification", roles: both, paths: ["/app/company", "/app/profile"],
    title: { ko: "확인 상태와 자료 제출", en: "Verification and submitting evidence" },
    summary: { ko: "회사가 실제로 있는지, 실제로 유통하는지를 항목별로 표시합니다. 필요한 경우에만 자료를 요청합니다.", en: "Shows, item by item, whether the business exists and actually distributes. We ask for evidence only when needed." },
    keywords: ["검증", "인증", "확인", "증빙", "자료", "verify", "verification", "evidence", "proof"],
    steps: [
      { title: { ko: "상태 읽는 법", en: "Reading the status" }, body: { ko: "'기업 직접 입력'은 회사가 적은 내용, '증빙자료 제출'은 자료를 낸 상태, '검증 완료'는 운영팀이 출처를 확인한 상태입니다. 매출·신용도는 확인 대상이 아닙니다.", en: "'Self-reported' = you entered it, 'Evidence submitted' = file/link provided, 'Verified' = our team checked the source. Revenue and credit are not verified." } },
      { title: { ko: "자료 제출", en: "Submit evidence" }, body: { ko: "항목 옆 '자료 제출'을 눌러 링크나 파일을 올립니다. 자료는 기본적으로 운영팀만 봅니다.", en: "Press Submit next to an item to add a link or file. By default only our team sees it." } },
    ],
  },
  {
    id: "buyer-profile", roles: ["BUYER"], paths: ["/app/profile"],
    title: { ko: "Your sourcing profile", en: "Your sourcing profile" },
    summary: { ko: "Brands are recommended to you based on this profile. The more complete it is, the better the matches.", en: "Brands are recommended to you based on this profile. The more complete it is, the better the matches." },
    keywords: ["profile", "sourcing", "price", "moq", "certification", "category"],
    steps: [
      { title: { ko: "Company", en: "Company" }, body: { ko: "Company name, country, buyer type and sales channels.", en: "Company name, country, buyer type and sales channels." } },
      { title: { ko: "What you source", en: "What you source" }, body: { ko: "Categories, target price range per unit and typical order quantity.", en: "Categories, target price range per unit and typical order quantity." } },
      { title: { ko: "Must-haves", en: "Must-haves" }, body: { ko: "Certifications or ingredients that are required. Products without them are flagged.", en: "Certifications or ingredients that are required. Products without them are flagged." } },
    ],
  },
  {
    id: "browse", roles: ["BUYER"], paths: ["/app/marketplace", "/app/favorites"],
    title: { ko: "Browsing products", en: "Browsing products" },
    summary: { ko: "Use filters to find products, save favorites, and request a quote, sample or meeting from the product page.", en: "Use filters to find products, save favorites, and request a quote, sample or meeting from the product page." },
    keywords: ["product", "browse", "filter", "favorite", "favourite", "save", "quote", "sample"],
    steps: [
      { title: { ko: "구매 목적 필터", en: "Purchase purpose filter" }, body: { ko: "제품 탐색의 '구매 목적'에서 샘플·소량 시험 주문·일반 주문을 고르세요. 소량 시험 주문에서 '수량 협의' 또는 미정 제품은 희망 수량만으로 숨기지 않습니다.", en: "Use Purchase purpose in product discovery to choose Sample, Small trial order or Regular order. Negotiable or undecided trial supply stays visible when you enter a preferred quantity." }, href: "/app/marketplace", action: { ko: "제품 탐색", en: "Browse products" } },
      { title: { ko: "Save", en: "Save" }, body: { ko: "Press the heart to keep a product in Saved.", en: "Press the heart to keep a product in Saved." } },
      { title: { ko: "Act", en: "Act" }, body: { ko: "On a product page: request a meeting, a quote or a sample.", en: "On a product page: request a meeting, a quote or a sample." } },
    ],
  },
  {
    id: "rewards", roles: ["BUYER"], paths: ["/app/rewards"],
    title: { ko: "Meeting rewards", en: "Meeting rewards" },
    summary: { ko: "Partner buyers receive a reward for attending meetings. Our team confirms it after checking attendance.", en: "Partner buyers receive a reward for attending meetings. Our team confirms it after checking attendance." },
    keywords: ["reward", "payment", "paid", "보상"],
    steps: [
      { title: { ko: "Attend", en: "Attend" }, body: { ko: "Join the scheduled meeting.", en: "Join the scheduled meeting." } },
      { title: { ko: "Verification", en: "Verification" }, body: { ko: "The team confirms attendance and approves the reward.", en: "The team confirms attendance and approves the reward." } },
      { title: { ko: "Payment record", en: "Payment record" }, body: { ko: "The status changes to Paid with a reference number.", en: "The status changes to Paid with a reference number." }, href: "/app/rewards", action: { ko: "Rewards", en: "Rewards" } },
    ],
  },
  {
    id: "notifications", roles: both, paths: ["/app/notifications"],
    title: { ko: "알림 확인하기", en: "Notifications" },
    summary: { ko: "미팅 요청·수락·견적·샘플 같은 중요한 일은 오른쪽 위 종 모양 아이콘에 숫자로 표시되고, 이메일로도 옵니다.", en: "Important events show as a number on the bell icon at the top right and are also emailed." },
    keywords: ["알림", "이메일", "메일", "종", "notification", "email", "bell"],
    steps: [
      { title: { ko: "종 아이콘", en: "Bell icon" }, body: { ko: "빨간 숫자는 읽지 않은 알림 수입니다. 누르면 알림 목록이 열립니다.", en: "The red number is unread notifications. Click to open the list." }, href: "/app/notifications", action: { ko: "알림 보기", en: "Open notifications" } },
      { title: { ko: "바로 이동", en: "Jump to it" }, body: { ko: "알림을 누르면 해당 미팅이나 거래 화면으로 바로 이동합니다.", en: "Click a notification to open the related meeting or deal." } },
    ],
  },
];

export const pick = (l: L, locale: string) => localize(l, locale);
export const guidesFor = (role: Role) => GUIDES.filter((g) => g.roles.includes(role) || role === "ADMIN");
export const guideById = (id: string) => GUIDES.find((g) => g.id === id);

/** Guides that explain the current page, most specific path first. */
export function guidesForPath(path: string, role: Role): Guide[] {
  const scored = guidesFor(role)
    .map((g) => ({ g, len: Math.max(0, ...g.paths.filter((p) => path === p || path.startsWith(p.endsWith("/") ? p : p + "/") || path.startsWith(p)).map((p) => p.length)) }))
    .filter((x) => x.len > 0);
  // Meeting room pages: put the room guide first.
  if (/\/app\/meetings\/[^/]+\/room/.test(path)) scored.forEach((x) => { if (x.g.id === "meeting-room") x.len += 100; });
  return scored.sort((a, b) => b.len - a.len).map((x) => x.g);
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ");
/** Keyword retrieval used by the DEMO helper and to ground the LIVE model. */
export function searchGuides(question: string, role: Role, path = ""): Guide[] {
  const q = norm(question);
  const words = q.split(/\s+/).filter((w) => w.length >= 2);
  const onPage = new Set(guidesForPath(path, role).map((g) => g.id));
  const scored = guidesFor(role).map((g) => {
    let s = 0;
    for (const k of g.keywords) if (q.includes(k.toLowerCase())) s += 3;
    const hay = norm([g.title.ko, g.title.en, g.summary.ko, g.summary.en, ...g.steps.flatMap((st) => [st.title.ko, st.title.en])].join(" "));
    for (const w of words) if (hay.includes(w)) s += 1;
    if (onPage.has(g.id)) s += 0.5;
    return { g, s };
  });
  return scored.filter((x) => x.s >= 1).sort((a, b) => b.s - a.s).map((x) => x.g);
}

/** Plain-text rendering of guides (for the LIVE model prompt). */
export function guidesAsText(guides: Guide[], locale: string): string {
  return guides.map((g) => [
    `## ${pick(g.title, locale)} [${g.id}]`,
    pick(g.summary, locale),
    ...g.steps.map((s, i) => `${i + 1}. ${pick(s.title, locale)}: ${pick(s.body, locale)}${s.href ? ` (page: ${s.href})` : ""}`),
    ...(g.tips ?? []).map((t) => `- Tip: ${pick(t, locale)}`),
  ].join("\n")).join("\n\n");
}
