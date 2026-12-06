/**
 * Copy for /buyer-meeting. One page for both ads: "recommended buyers" (ad A) and "buyers you choose" (ad B)
 * are always presented together and with equal weight, so neither arm sees a page tilted toward the other.
 *
 * Rules (user, 2026-12-02): no testimonials, results, buyer lists, logos, contract cases or success rates.
 * State plainly that the service is pre-launch and what "meeting guaranteed" does and does not cover.
 */

export const LP_HERO = {
  eyebrow: "K-뷰티 수출 · 해외 바이어 매칭과 비즈니스 미팅",
  title: ["해외 바이어와의 만남,", "수출의 새로운 시작."],
  lead: "우리 브랜드에 맞는 해외 바이어를 추천받거나, 원하는 바이어를 직접 골라 미팅을 요청하세요. 미팅이 열리기까지 주선과 일정 조율, 통역을 함께합니다.",
  paths: [
    { key: "match", label: "추천 매칭", body: "브랜드·제품·희망 국가에 맞는 바이어를 제안합니다." },
    { key: "choose", label: "직접 선택", body: "바이어 정보를 살펴보고 원하는 곳에 미팅을 요청합니다." },
  ],
  cta: "사전 이용 신청",
  secondary: "서비스 살펴보기",
  notice: "정식 출시를 준비하고 있습니다. 사전 신청 기업에 출시 일정과 이용 조건을 먼저 안내합니다.",
};

/**
 * First-screen title per ad (user decision 2026-12-07): a visitor from an ad sees that ad's own words first,
 * so the page visibly continues what they clicked. Everything below the title is the same for both ads.
 * Visits without an ad (direct, other campaigns) keep LP_HERO.title.
 */
export const LP_HERO_AD_TITLES = {
  ad_a: ["우리 브랜드에 맞는 해외 바이어,", "미팅까지 보장."],
  ad_b: ["우리 브랜드가 직접 고른 해외 바이어,", "미팅까지 보장."],
} as const;

export const LP_TRUST = ["화장품 수출기업 전용", "추천 매칭과 직접 선택", "주선 · 일정 조율 · 통역 지원"];

export const LP_VALUES = [
  {
    n: "01",
    title: "맞는 바이어를 찾습니다",
    body: "제품 카테고리, 희망 국가, 유통 채널을 기준으로 바이어를 추천합니다. 바이어 정보를 직접 살펴보고 원하는 곳을 고를 수도 있습니다.",
  },
  {
    n: "02",
    title: "미팅이 열리도록 움직입니다",
    body: "미팅 요청 전달부터 바이어 응답 확인, 시차를 고려한 일정 조율까지 맡아 첫 미팅이 실제로 열리게 합니다.",
  },
  {
    n: "03",
    title: "언어 부담 없이 상담합니다",
    body: "화상 미팅에서 통역을 지원합니다. 해외영업 전담 인력이 없어도 바이어와 바로 이야기할 수 있습니다.",
  },
];

export const LP_FEATURES = [
  { key: "explore", title: "해외 바이어 탐색", body: "국가·유통 채널·관심 카테고리별로 바이어 정보를 찾아봅니다." },
  { key: "match", title: "바이어 매칭", body: "브랜드와 제품 정보를 바탕으로 맞는 바이어를 추천합니다." },
  { key: "arrange", title: "비즈니스 미팅 주선", body: "미팅 요청을 바이어에게 전달하고 수락까지 이어갑니다." },
  { key: "schedule", title: "일정 조율", body: "양측 시간대를 맞춰 미팅 일정을 확정하고 미리 알려 드립니다." },
  { key: "interpret", title: "통역 지원", body: "한국어와 바이어 언어 사이의 통역을 미팅 중에 지원합니다." },
] as const;

export const LP_STEPS = [
  { title: "사전 이용 신청", body: "기업명과 연락처, 희망 국가만 남겨 주세요. 30초면 충분합니다." },
  { title: "출시 안내와 기업 정보 등록", body: "출시 일정과 이용 조건을 먼저 안내하고, 브랜드·제품 정보를 등록합니다." },
  { title: "바이어 추천 또는 직접 선택", body: "추천받은 바이어를 검토하거나 바이어 정보를 보고 직접 골라 미팅을 요청합니다." },
  { title: "비즈니스 미팅", body: "일정 조율과 통역을 지원받아 바이어와 화상으로 상담합니다." },
];

/**
 * "미팅 보장" scope. The concrete terms (countries, number of meetings, period, what happens if no meeting
 * takes place) are NOT decided yet: the page says so instead of inventing them. Update here when they are final.
 */
export const LP_GUARANTEE = {
  title: "‘미팅 보장’의 범위를 먼저 말씀드립니다",
  covered: [
    "정식 출시 후 기업·제품 정보 등록과 검토를 마친 화장품 수출기업에 적용됩니다.",
    "바이어 미팅이 실제로 열리도록 바이어 연결, 미팅 요청 전달, 일정 조율, 통역을 지원합니다.",
    "대상 국가와 미팅 횟수·기간, 미팅이 열리지 않았을 때의 조치는 정식 출시 전에 이용 조건으로 확정해 안내합니다.",
  ],
  notCovered: [
    "구매 주문, 수출 계약 체결, 매출 발생은 보장하지 않습니다.",
    "특정 바이어와의 미팅은 약속하지 않습니다. 직접 고른 바이어도 미팅 수락 여부는 바이어가 결정합니다.",
    "가격·수량 등 거래 조건은 기업과 바이어가 직접 협의합니다.",
  ],
  footnote: "사전 신청은 무료이며, 신청만으로 이용 의무나 비용이 생기지 않습니다.",
};

export const LP_APPLY = {
  title: "사전 이용 신청",
  lead: "출시 일정과 이용 조건을 가장 먼저 받아보세요.",
  benefits: ["정식 출시 일정 우선 안내", "이용 조건과 미팅 보장 세부 기준 사전 안내", "신청은 무료, 이용 의무 없음"],
  /** Shown under the form: what happens after submitting, so the short form does not look like a dead end. */
  next: "담당자와 수출 현황은 연락드릴 때 여쭙겠습니다.",
  time: "입력 시간 약 30초",
};

export const LP_FAQ = [
  { q: "지금 바로 이용할 수 있나요?", a: "정식 출시를 준비하고 있습니다. 사전 신청 기업에 출시 일정과 이용 방법을 먼저 안내합니다." },
  { q: "비용이 드나요?", a: "사전 신청은 무료입니다. 정식 이용 요금과 조건은 출시 전에 안내하며, 신청만으로 이용 의무나 비용이 생기지 않습니다." },
  { q: "바이어를 직접 고를 수도 있나요?", a: "네. 추천받은 바이어를 검토할 수도 있고, 바이어 정보를 직접 살펴보고 원하는 바이어에게 미팅을 요청할 수도 있습니다." },
  { q: "계약이나 매출도 보장되나요?", a: "아닙니다. 바이어와의 비즈니스 미팅까지 지원하며, 구매나 계약 체결은 보장하지 않습니다." },
  { q: "아직 수출 경험이 없어도 신청할 수 있나요?", a: "네. 수출을 준비하거나 검토하고 있는 화장품 기업도 신청할 수 있습니다." },
];

/**
 * Processors named in the privacy policy. Supabase project region confirmed 2026-12-02 in the dashboard:
 * Southeast Asia (Singapore, ap-southeast-1) — an overseas transfer, disclosed in the policy (PIPA §28-8).
 */
export const LP_PROCESSORS = [
  { name: "Supabase Inc.", task: "신청 정보 데이터베이스 보관", location: "싱가포르" },
  { name: "Vercel Inc.", task: "웹사이트 호스팅과 신청 접수 처리", location: "대한민국(서울 리전)" },
];

/** Overseas transfer notice (PIPA §28-8 ②). */
export const LP_OVERSEAS = {
  recipient: "Supabase Inc. (privacy@supabase.com)",
  country: "싱가포르 (Amazon Web Services 아시아 태평양 리전)",
  when: "신청서를 제출하는 즉시 네트워크로 전송",
  items: "신청 양식의 모든 항목과 익명 방문 기록",
  purpose: "신청 정보의 데이터베이스 보관",
  retention: "신청일로부터 1년(삭제 요청 시 즉시 파기)",
  refuse: "국외 이전을 원하지 않으시면 신청하지 않으시면 됩니다. 이 경우 사전 이용 신청이 불가합니다.",
};
