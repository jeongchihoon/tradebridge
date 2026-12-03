/**
 * Right-hand brand panel content, one message per screen (user directive 2026-12-03 "Premium Global Business Experience").
 * TradeBridge is a global B2B technology company, not a cosmetics brand: the panel speaks about finding, choosing and
 * meeting business partners — never about guaranteed deals. Shots are real TradeBridge screens captured from the DEMO
 * build (scripts/guides/product-shots.spec.ts) and are always labelled as demo screens with sample data.
 *
 * Copy was chosen from at least three candidates per screen (WORK_LOG 2026-12-03). ko/en/ja are written separately.
 */
type T3 = { ko: string; en: string; ja: string };

/** Real screen captures in public/images/product/<id>-<ko|en>.jpg (Japanese screens show the English capture). */
export type ShotId = "discover-buyers" | "discover-brands" | "marketplace" | "meeting-room" | "workspace";

export interface Scene {
  eyebrow: T3;
  title: T3;
  body: T3;
  shot?: ShotId;
}

export const SCENES = {
  login: {
    eyebrow: { ko: "로그인", en: "Sign in", ja: "ログイン" },
    title: { ko: "새로운 시장과의 대화를,\n이어서 진행하세요.", en: "Pick up the conversation\nwith new markets.", ja: "新しい市場との対話を、\n続きから。" },
    body: { ko: "저장한 파트너와 미팅 일정, 회의록이 그대로 있습니다.", en: "Your saved partners, meetings and notes are where you left them.", ja: "保存したパートナー、商談の予定、議事録はそのまま残っています。" },
  },
  role: {
    eyebrow: { ko: "TradeBridge", en: "TradeBridge", ja: "TradeBridge" },
    title: { ko: "좋은 비즈니스는\n맞는 상대를 만나는 데서\n시작됩니다.", en: "Good business starts\nwith meeting\nthe right partner.", ja: "良いビジネスは、\nふさわしい相手との\n出会いから。" },
    body: { ko: "국내 수출기업과 해외 바이어가 서로를 찾고, 직접 고르고, 통역과 함께 만나는 곳입니다.", en: "Where Korean exporters and overseas buyers find each other, choose for themselves and meet — with interpretation.", ja: "韓国の輸出企業と海外バイヤーが互いを見つけ、自ら選び、通訳つきで商談する場所です。" },
    shot: "meeting-room",
  },
  accountSeller: {
    eyebrow: { ko: "국내 브랜드 · 수출기업", en: "For Korean brands", ja: "韓国ブランド・輸出企業" },
    title: { ko: "몇 단계면,\n조건에 맞는 바이어가 보입니다.", en: "A few steps, and the buyers\nthat fit come into view.", ja: "数ステップで、\n条件に合うバイヤーが見えてきます。" },
    body: { ko: "회사와 제품, 원하는 시장을 알려 주시면 협력 바이어 가운데 맞는 곳을 근거와 함께 보여 드립니다.", en: "Tell us about your company, product and target markets — we show the partner buyers that fit, with the reasons.", ja: "会社・製品・進出したい市場を入力すると、提携バイヤーの中から合う相手を根拠とともに表示します。" },
    shot: "discover-buyers",
  },
  accountBuyer: {
    eyebrow: { ko: "해외 바이어", en: "For buyers", ja: "海外バイヤー" },
    title: { ko: "다음 공급 파트너를,\n조건으로 찾으세요.", en: "Find your next supplier\nby what you need.", ja: "次の仕入れ先を、\n条件から探す。" },
    body: { ko: "카테고리, 가격대, 인증으로 한국 브랜드의 실제 등록 제품을 비교하고 직접 미팅을 요청하세요.", en: "Compare real listed products from Korean brands by category, price and certification, then request a meeting yourself.", ja: "カテゴリー・価格帯・認証で韓国ブランドの登録製品を比較し、自分で商談を依頼できます。" },
    shot: "discover-brands",
  },
  verify: {
    eyebrow: { ko: "이메일 확인", en: "Confirm your email", ja: "メール確認" },
    title: { ko: "확인 메일 한 통이면\n준비가 끝납니다.", en: "One confirmation email,\nand you're ready.", ja: "確認メールを開けば、\n準備は完了です。" },
    body: { ko: "링크를 누르면 로그인하고 바로 회사 정보 입력을 이어서 할 수 있습니다.", en: "Open the link, sign in and continue straight to your company details.", ja: "リンクを開いてログインすると、会社情報の入力をそのまま続けられます。" },
  },
  sellerCompany: {
    eyebrow: { ko: "기업 프로필", en: "Company profile", ja: "企業プロフィール" },
    title: { ko: "해외 바이어가\n가장 먼저 보는 것은\n회사입니다.", en: "The first thing\nbuyers look at\nis your company.", ja: "海外バイヤーが\nまず見るのは、\n会社です。" },
    body: { ko: "정확한 기본 정보는 미팅을 수락할지 판단하는 첫 번째 근거가 됩니다.", en: "Accurate basics are the first thing a buyer relies on when deciding to meet.", ja: "正確な基本情報は、商談を受けるかどうかを判断する最初の根拠になります。" },
  },
  sellerProduct: {
    eyebrow: { ko: "제품 정보", en: "Product", ja: "製品情報" },
    title: { ko: "해외 바이어는\n이 화면에서 제품을 만납니다.", en: "This is where buyers\nmeet your product.", ja: "海外バイヤーは、\nこの画面で製品に出会います。" },
    body: { ko: "사진과 기본 거래 조건이 정확할수록 비교 목록에서 먼저 이해됩니다.", en: "Clear photos and accurate basic terms make your product easy to understand in a comparison list.", ja: "写真と基本取引条件が正確なほど、比較リストで伝わりやすくなります。" },
    shot: "marketplace",
  },
  sellerMarket: {
    eyebrow: { ko: "해외 진출 조건", en: "Target markets", ja: "進出条件" },
    title: { ko: "조건이 분명하면,\n추천의 근거도 분명해집니다.", en: "Clear conditions,\nclear reasons.", ja: "条件が明確なら、\n推薦の根拠も明確に。" },
    body: { ko: "꼭 필요한 조건과 맞으면 좋은 조건을 나눠 주시면, 바이어마다 맞는 점과 확인할 점을 따로 보여 드립니다.", en: "Separate must-haves from nice-to-haves and each buyer shows what fits and what still needs checking.", ja: "必須条件と希望条件を分けると、バイヤーごとに合う点と確認が必要な点を分けて表示します。" },
    shot: "discover-buyers",
  },
  sellerDone: {
    eyebrow: { ko: "워크스페이스", en: "Workspace", ja: "ワークスペース" },
    title: { ko: "준비는 끝났습니다.\n이제 시장을 만날 차례입니다.", en: "You're set up.\nNow, meet the market.", ja: "準備は整いました。\n次は市場と出会う番です。" },
    body: { ko: "워크스페이스에서 바이어를 찾고, 미팅을 요청하고, 통역과 함께 대화하세요.", en: "Find buyers, request meetings and talk with interpretation — all from your workspace.", ja: "ワークスペースでバイヤーを探し、商談を依頼し、通訳つきで話しましょう。" },
  },
  buyerCompany: {
    eyebrow: { ko: "회사 프로필", en: "Company profile", ja: "会社プロフィール" },
    title: { ko: "신뢰는\n정확한 회사 정보에서\n시작됩니다.", en: "Trust starts\nwith accurate\ncompany details.", ja: "信頼は、\n正確な会社情報から\n始まります。" },
    body: { ko: "한국 브랜드는 미팅을 수락하기 전에 이 정보를 확인합니다.", en: "Korean brands check these details before they accept a meeting.", ja: "韓国ブランドは商談を受ける前にこの情報を確認します。" },
  },
  buyerDistribution: {
    eyebrow: { ko: "유통 역량", en: "Distribution", ja: "流通力" },
    title: { ko: "어디서 판매하는지가\n맞는 브랜드를 정합니다.", en: "Where you sell\ndecides which brands fit.", ja: "どこで売るかが、\n合うブランドを決めます。" },
    body: { ko: "판매 국가와 채널을 기준으로, 그 시장에 공급할 수 있는 브랜드를 먼저 보여 드립니다.", en: "We start with brands that can supply the countries and channels you sell in.", ja: "販売国とチャネルをもとに、その市場に供給できるブランドから表示します。" },
  },
  buyerSourcing: {
    eyebrow: { ko: "소싱 조건", en: "Sourcing", ja: "仕入れ条件" },
    title: { ko: "찾는 제품을\n조건으로 알려 주세요.", en: "Describe what you're sourcing,\nin your terms.", ja: "探している製品を、\n条件で教えてください。" },
    body: { ko: "카테고리, 가격대, 인증, 주문 수량에 맞는 브랜드와 실제 등록 제품을 근거와 함께 추천합니다.", en: "We recommend brands and real listed products that match your category, price, certification and order size — with the reasons.", ja: "カテゴリー・価格帯・認証・注文数量に合うブランドと登録製品を、根拠とともに推薦します。" },
    shot: "discover-brands",
  },
  meeting: {
    eyebrow: { ko: "화상 미팅 · AI 통역", en: "Video meeting · AI interpretation", ja: "ビデオ商談・AI通訳" },
    title: { ko: "서로의 말을 보며\n대화할 수 있습니다.", en: "See each other's words\nas you talk.", ja: "互いの言葉を見ながら\n話せます。" },
    body: { ko: "미팅이 확정되면 회의실에서 통역 자막과 음성을 켤 수 있습니다. 실제 대화 품질은 네트워크와 발화 환경에 따라 달라집니다.", en: "Once a meeting is confirmed, you can turn on interpreted captions and audio in the room. Quality depends on the connection and speaking environment.", ja: "商談が確定すると、会議室で通訳字幕と音声を利用できます。品質は通信や会話環境に左右されます。" },
    shot: "meeting-room",
  },
  buyerDone: {
    eyebrow: { ko: "워크스페이스", en: "Workspace", ja: "ワークスペース" },
    title: { ko: "새로운 공급 파트너,\n이제 찾아볼 차례입니다.", en: "New suppliers.\nTime to look.", ja: "新しい仕入れ先を、\n探しに行きましょう。" },
    body: { ko: "저장한 브랜드를 비교하고, 원하는 시간에 통역과 함께 미팅하세요.", en: "Compare saved brands and meet when it suits you, with interpretation.", ja: "保存したブランドを比較し、都合のよい時間に通訳つきで商談できます。" },
  },
} satisfies Record<string, Scene>;

export type SceneId = keyof typeof SCENES;
