/**
 * Right-hand brand panel content.
 * TradeBridge is a global B2B technology company, not a cosmetics brand: the panel says plainly what the service does —
 * never guaranteed deals. Shots are real TradeBridge screens captured from the DEMO build
 * (scripts/guides/product-shots.spec.ts) and are always labelled as demo screens with sample data.
 *
 * Writing rule (user directive 2026-12-04): plain informational sentences, as a Korean business app would write them.
 * No slogans or aphorisms, no forced line breaks, no "당신". ko/en/ja are written separately.
 */
type T3 = { ko: string; en: string; ja: string };

/** Real screen captures in public/images/product/<id>-<ko|en>.jpg (Japanese screens show the English capture). */
export type ShotId = "discover-buyers" | "discover-brands" | "marketplace" | "meeting-room" | "workspace";

export interface Scene {
  eyebrow: T3;
  title: T3;
  body: T3;
  shot?: ShotId;
  /** Setup screens: show what happens after setup with real screens instead of a statement. */
  reel?: ReelId;
}

export interface Reel { title: T3; steps: { shot: ShotId; label: T3; body: T3 }[] }

const MEETING_STEP = {
  shot: "meeting-room" as const,
  label: { ko: "통역 화상 미팅", en: "Interpreted video meeting", ja: "通訳つきビデオ商談" },
  body: { ko: "미팅이 확정되면 통역 자막을 켜고 화상으로 이야기합니다.", en: "Once a meeting is confirmed, talk on video with interpreted captions.", ja: "商談が確定したら、通訳字幕をオンにしてビデオで話します。" },
};

export const REELS = {
  seller: {
    title: { ko: "가입 후 이용 방법", en: "After setup", ja: "設定後の使い方" },
    steps: [
      { shot: "discover-buyers", label: { ko: "바이어 추천", en: "Buyer recommendations", ja: "バイヤー推薦" }, body: { ko: "희망 국가, 유통 채널, 제품 조건이 맞는 바이어를 추천 근거와 함께 보여 줍니다.", en: "Buyers that match your target countries, channels and products, with the reasons.", ja: "希望の国・チャネル・製品条件に合うバイヤーを、推薦の根拠とともに表示します。" } },
      MEETING_STEP,
      { shot: "workspace", label: { ko: "거래 관리", en: "Deal follow-up", ja: "取引の管理" }, body: { ko: "미팅 후 견적, 샘플 발송, 주문 확인을 홈에서 이어서 처리합니다.", en: "After the meeting, handle quotes, samples and order confirmation from Home.", ja: "商談後の見積・サンプル発送・注文確認をホームで続けて進めます。" } },
    ],
  },
  buyer: {
    title: { ko: "가입 후 이용 방법", en: "After setup", ja: "設定後の使い方" },
    steps: [
      { shot: "discover-brands", label: { ko: "브랜드 추천", en: "Brand recommendations", ja: "ブランド推薦" }, body: { ko: "찾는 제품과 판매 국가에 맞는 한국 브랜드를 추천 근거와 함께 보여 줍니다.", en: "Korean brands that fit what you source and where you sell, with the reasons.", ja: "探している製品と販売国に合う韓国ブランドを、根拠とともに表示します。" } },
      { shot: "marketplace", label: { ko: "제품 비교", en: "Compare products", ja: "製品の比較" }, body: { ko: "등록된 제품의 단가, 최소 주문 수량, 인증을 나란히 비교합니다.", en: "Compare unit price, minimum order and certifications of listed products.", ja: "登録製品の単価・最小注文数・認証を並べて比較します。" } },
      MEETING_STEP,
    ],
  },
} satisfies Record<string, Reel>;
export type ReelId = keyof typeof REELS;

const SETUP = { eyebrow: { ko: "", en: "", ja: "" }, title: { ko: "", en: "", ja: "" }, body: { ko: "", en: "", ja: "" } };

export const SCENES = {
  login: {
    eyebrow: { ko: "로그인", en: "Sign in", ja: "ログイン" },
    title: { ko: "로그인하면 하던 일을 이어서 합니다", en: "Sign in to continue where you left off", ja: "ログインすると、続きから作業できます" },
    body: { ko: "저장한 파트너, 미팅 일정, 회의록을 그대로 볼 수 있습니다.", en: "Your saved partners, meetings and notes are where you left them.", ja: "保存したパートナー、商談の予定、議事録はそのまま残っています。" },
    shot: "workspace",
  },
  role: {
    eyebrow: { ko: "TradeBridge", en: "TradeBridge", ja: "TradeBridge" },
    title: { ko: "국내 수출기업과 해외 바이어를 위한 B2B 미팅 서비스", en: "B2B meetings between Korean exporters and overseas buyers", ja: "韓国の輸出企業と海外バイヤーのためのB2B商談サービス" },
    body: { ko: "서로의 조건을 보고 상대를 직접 고른 뒤, 통역 자막을 켠 화상 미팅으로 만납니다.", en: "Review each other's terms, choose for yourself, then meet on video with interpreted captions.", ja: "互いの条件を見て相手を選び、通訳字幕つきのビデオ商談で話します。" },
    shot: "meeting-room",
  },
  accountSeller: {
    eyebrow: { ko: "국내 브랜드 · 수출기업", en: "For Korean brands", ja: "韓国ブランド・輸出企業" },
    title: { ko: "조건에 맞는 해외 바이어 추천", en: "Overseas buyers that fit your terms", ja: "条件に合う海外バイヤーの推薦" },
    body: { ko: "회사와 제품, 희망 시장을 입력하면 협력 바이어 가운데 맞는 곳을 추천 근거와 함께 보여 드립니다.", en: "Enter your company, products and target markets and we show the partner buyers that fit, with the reasons.", ja: "会社・製品・進出したい市場を入力すると、提携バイヤーの中から合う相手を根拠とともに表示します。" },
    shot: "discover-buyers",
  },
  accountBuyer: {
    eyebrow: { ko: "해외 바이어", en: "For buyers", ja: "海外バイヤー" },
    title: { ko: "조건으로 찾는 한국 브랜드", en: "Find Korean brands by your terms", ja: "条件で探す韓国ブランド" },
    body: { ko: "카테고리, 가격대, 인증으로 한국 브랜드의 등록 제품을 비교하고 미팅을 요청할 수 있습니다.", en: "Compare listed products from Korean brands by category, price and certification, then request a meeting.", ja: "カテゴリー・価格帯・認証で韓国ブランドの登録製品を比較し、商談を依頼できます。" },
    shot: "discover-brands",
  },
  verify: {
    eyebrow: { ko: "이메일 확인", en: "Confirm your email", ja: "メール確認" },
    title: { ko: "확인 메일을 보냈습니다", en: "We sent a confirmation email", ja: "確認メールを送信しました" },
    body: { ko: "메일의 링크를 누르면 로그인되고 회사 정보 입력으로 이어집니다.", en: "Open the link to sign in and continue to your company details.", ja: "リンクを開くとログインし、会社情報の入力に進みます。" },
  },
  sellerCompany: { ...SETUP, reel: "seller" },
  sellerProduct: { ...SETUP, reel: "seller" },
  sellerMarket: { ...SETUP, reel: "seller" },
  sellerDone: {
    eyebrow: { ko: "설정 완료", en: "Setup complete", ja: "設定完了" },
    title: { ko: "기본 설정을 마쳤습니다", en: "Your setup is complete", ja: "基本設定が完了しました" },
    body: { ko: "홈에서 추천 바이어를 보고 미팅을 요청할 수 있습니다.", en: "See recommended buyers and request meetings from Home.", ja: "ホームで推薦バイヤーを見て、商談を依頼できます。" },
  },
  buyerCompany: { ...SETUP, reel: "buyer" },
  buyerDistribution: { ...SETUP, reel: "buyer" },
  buyerSourcing: { ...SETUP, reel: "buyer" },
  meeting: {
    eyebrow: { ko: "화상 미팅 · AI 통역", en: "Video meeting · AI interpretation", ja: "ビデオ商談・AI通訳" },
    title: { ko: "통역 자막을 켜고 화상으로 미팅합니다", en: "Meet on video with interpreted captions", ja: "通訳字幕をオンにしてビデオで商談します" },
    body: { ko: "미팅이 확정되면 회의실에서 통역 자막과 음성을 켤 수 있습니다. 통역 품질은 네트워크와 말하는 환경에 따라 달라집니다.", en: "Once a meeting is confirmed, you can turn on interpreted captions and audio in the room. Quality depends on the connection and speaking environment.", ja: "商談が確定すると、会議室で通訳字幕と音声を利用できます。品質は通信や会話環境に左右されます。" },
    shot: "meeting-room",
  },
  buyerDone: {
    eyebrow: { ko: "설정 완료", en: "Setup complete", ja: "設定完了" },
    title: { ko: "기본 설정을 마쳤습니다", en: "Your setup is complete", ja: "基本設定が完了しました" },
    body: { ko: "홈에서 받은 미팅 요청을 확인하고, 필요하면 브랜드를 직접 찾아볼 수 있습니다.", en: "Check meeting requests on Home, and browse brands whenever you like.", ja: "ホームで商談依頼を確認し、必要ならブランドを探せます。" },
  },
} satisfies Record<string, Scene>;

export type SceneId = keyof typeof SCENES;
