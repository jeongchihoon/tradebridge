/**
 * Right-hand brand panel content.
 * TradeBridge is a global B2B technology company, not a cosmetics brand: the panel says plainly what the service does,
 * never guaranteed deals. Under the words, a row of photo cards fitting the step moves to the right (visuals.tsx).
 *
 * Writing rule (user directive 2026-12-04): one short headline and ONE sentence of body, so the panel reads like a
 * billboard in a few seconds and no line ends on a word that starts the next sentence. Plain informational words,
 * no slogans, no forced line breaks, no "당신". ko/en/ja are written separately.
 *
 * "|" marks where a line may break (between natural phrases); the panel never breaks inside a phrase,
 * so "추천 이유와 / 함께" or "Mismatched / numbers" cannot happen. It is not a forced break: short text stays on one line.
 */
import type { VisualId } from "./visuals";

type T3 = { ko: string; en: string; ja: string };

export interface Scene {
  eyebrow: T3;
  title: T3;
  body: T3;
  visual?: VisualId;
}

const WHERE = { ko: "입력한 정보가 쓰이는 곳", en: "Where this appears", ja: "入力した情報の使い道" };

export const SCENES = {
  login: {
    eyebrow: { ko: "로그인", en: "Sign in", ja: "ログイン" },
    title: { ko: "하던 일을|이어서 합니다", en: "Pick up where you left off", ja: "続きから作業できます" },
    body: { ko: "미팅 일정과 할 일이|홈에 그대로 남아 있습니다.", en: "Your meetings and to-dos|are waiting on Home.", ja: "商談の予定とやることは|ホームにそのまま残っています。" },
    visual: "login",
  },
  role: {
    eyebrow: { ko: "TradeBridge", en: "TradeBridge", ja: "TradeBridge" },
    title: { ko: "한국 브랜드와 해외 바이어의|화상 미팅", en: "Video meetings|for Korean brands and buyers", ja: "韓国ブランドと海外バイヤーの|ビデオ商談" },
    body: { ko: "상대를 직접 고르고,|통역 자막을 켠 화상 미팅으로 만납니다.", en: "Choose who to meet,|then talk on video|with interpreted captions.", ja: "相手を自分で選び、|通訳字幕つきのビデオ商談で話します。" },
    visual: "role",
  },
  accountSeller: {
    eyebrow: { ko: "한국 브랜드", en: "For Korean brands", ja: "韓国ブランド" },
    title: { ko: "조건에 맞는|해외 바이어 추천", en: "Overseas buyers|that fit your terms", ja: "条件に合う海外バイヤーを|推薦" },
    body: { ko: "희망 국가와 제품이 맞는 바이어를|추천 이유와 함께 보여 줍니다.", en: "See the buyers that fit you|and why they fit.", ja: "希望の国と製品に合うバイヤーを、|理由とともに表示します。" },
    visual: "accountSeller",
  },
  accountBuyer: {
    eyebrow: { ko: "해외 바이어", en: "For buyers", ja: "海外バイヤー" },
    title: { ko: "조건으로 찾는|한국 브랜드", en: "Find Korean brands|by your terms", ja: "条件で探す|韓国ブランド" },
    body: { ko: "판매 국가와 찾는 제품에 맞는 브랜드를|먼저 보여 줍니다.", en: "Brands that fit your market|are listed first.", ja: "販売国と探している製品に合うブランドを|先に表示します。" },
    visual: "accountBuyer",
  },
  verify: {
    eyebrow: { ko: "이메일 확인", en: "Confirm your email", ja: "メール確認" },
    title: { ko: "확인 메일을|보냈습니다", en: "We sent a confirmation email", ja: "確認メールを|送信しました" },
    body: { ko: "메일의 링크를 누르면|회사 정보 입력으로 이어집니다.", en: "Open the link to continue|to your company details.", ja: "メールのリンクを開くと、|会社情報の入力に進みます。" },
  },
  sellerCompany: {
    eyebrow: { ko: "TradeBridge", en: "TradeBridge", ja: "TradeBridge" },
    title: { ko: "세계 시장으로 가는|첫걸음", en: "Your first step|into world markets", ja: "世界の市場への|第一歩" },
    body: { ko: "회사 정보는 해외 바이어가 처음 보는|브랜드 소개가 됩니다.", en: "Your company details become|the brand page buyers see first.", ja: "会社情報は、海外バイヤーが最初に見る|ブランド紹介になります。" },
    visual: "sellerCompany",
  },
  sellerProduct: {
    eyebrow: WHERE,
    title: { ko: "단가와 최소 수량을|한눈에", en: "Price and MOQ at a glance", ja: "単価と最小数量が|ひと目で" },
    body: { ko: "바이어는 등록한 제품을|공급가, 최소 수량, 인증으로 비교합니다.", en: "Buyers compare your products|by price, MOQ and certifications.", ja: "バイヤーは登録製品を|価格・最小数量・認証で比較します。" },
    visual: "sellerProduct",
  },
  sellerMarket: {
    eyebrow: { ko: "다음 단계", en: "Next step", ja: "次のステップ" },
    title: { ko: "조건이 맞는|바이어부터 추천", en: "Best-fit buyers first", ja: "条件に合うバイヤーから|推薦" },
    body: { ko: "희망 국가와 채널이 맞는 바이어를|추천 이유와 함께 보여 줍니다.", en: "Buyers that match your markets|come first, with the reasons.", ja: "希望の国とチャネルに合うバイヤーを、|理由とともに表示します。" },
    visual: "sellerMarket",
  },
  sellerDone: {
    eyebrow: { ko: "설정 완료", en: "Setup complete", ja: "設定完了" },
    title: { ko: "기본 설정을|마쳤습니다", en: "Your setup is complete", ja: "基本設定が|完了しました" },
    body: { ko: "홈에서 추천 바이어를 보고|미팅을 요청할 수 있습니다.", en: "See recommended buyers|and request meetings from Home.", ja: "ホームで推薦バイヤーを見て、|商談を依頼できます。" },
  },
  buyerCompany: {
    eyebrow: { ko: "해외 바이어", en: "For buyers", ja: "海外バイヤー" },
    title: { ko: "한국 뷰티 브랜드와|직접 연결", en: "Connect directly|with Korean beauty brands", ja: "韓国コスメブランドと|直接つながる" },
    body: { ko: "회사 정보를 보고|조건이 맞는 브랜드가 미팅을 요청합니다.", en: "Brands that fit you|ask to meet.", ja: "会社情報を見て、|条件に合うブランドから商談依頼が届きます。" },
    visual: "buyerCompany",
  },
  buyerDistribution: {
    eyebrow: WHERE,
    title: { ko: "판매처에 맞는|한국 브랜드", en: "Korean brands|for your market", ja: "販売先に合う|韓国ブランド" },
    body: { ko: "판매 국가와 채널에 공급할 수 있는 브랜드를|먼저 추천합니다.", en: "Brands that can supply your market|are listed first.", ja: "販売国とチャネルに供給できるブランドを|先に推薦します。" },
    visual: "buyerDistribution",
  },
  buyerSourcing: {
    eyebrow: WHERE,
    title: { ko: "찾는 제품을|조건으로 비교", en: "Compare products|on your terms", ja: "探している製品を|条件で比較" },
    body: { ko: "공급가, 최소 수량, 인증을|나란히 놓고 비교합니다.", en: "See price, MOQ and certifications|side by side.", ja: "価格・最小数量・認証を|並べて比較できます。" },
    visual: "buyerSourcing",
  },
  meeting: {
    eyebrow: { ko: "화상 미팅 · AI 통역", en: "Video meeting · AI interpretation", ja: "ビデオ商談・AI通訳" },
    title: { ko: "통역 자막을 켜고|화상으로 미팅합니다", en: "Meet on video with interpreted captions", ja: "通訳字幕をオンにして|ビデオで商談します" },
    body: { ko: "통역 품질은 네트워크와|말하는 환경에 따라 달라질 수 있습니다.", en: "Interpreting quality depends|on the connection and the room.", ja: "通訳の品質は|通信状況や話す環境によって変わります。" },
  },
  buyerDone: {
    eyebrow: { ko: "설정 완료", en: "Setup complete", ja: "設定完了" },
    title: { ko: "기본 설정을|마쳤습니다", en: "Your setup is complete", ja: "基本設定が|完了しました" },
    body: { ko: "홈에서 받은 미팅 요청을|확인할 수 있습니다.", en: "Check meeting requests on Home.", ja: "ホームで商談依頼を|確認できます。" },
  },
} satisfies Record<string, Scene>;

export type SceneId = keyof typeof SCENES;
