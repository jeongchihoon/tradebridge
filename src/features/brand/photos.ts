/**
 * Photo stacks for the brand panel and the home page (user directives 2026-12-04, 12-05).
 *
 * - Every screen has its own photos: 3 to 5, deliberately not the same number everywhere. The first sign-up screen
 *   and the exporter's company step mix a sense of going global with what TradeBridge does; buyer steps speak to what
 *   buyers need (no "dream" lines there); the home page promotes the platform.
 * - Motion (user's choice "겹쳐 쌓이기"): one large 3:2 photo starts at the far left; every 3.2 s the next photo comes
 *   over it one step further right (1/4, 2/4, … of the way for five photos), so the earlier ones stay visible as
 *   edges. After the last one reaches the right edge the stack starts again. Stops while the pointer or focus is on
 *   it; with reduced motion nothing moves (the dots still switch photos).
 * - No photo is used twice anywhere on the site. Photos are 3:2 (the ChatGPT 1536×1024 size), shown at 3:2, so they
 *   are never cropped, and never filtered (no black & white, no blue tint).
 * - Each slot has an id ("role-1"). The final photos are made by the user with ChatGPT from docs/PHOTO_BRIEF.md and
 *   saved as public/images/brand/<slot>.jpg; until a slot's photo arrives it shows a licensed Unsplash photo from
 *   public/images/photos. tests/brand-cards.test.ts checks ids, files, credits and duplicates.
 * - Copy names only features that exist; no guaranteed deals, numbers or customers.
 * - "|" marks where a title may break. Each phrase must fit one line (about 12 Korean or Japanese characters,
 *   25 Latin characters); the test checks it.
 */

type T3 = { ko: string; en: string; ja: string };
/** `photo` is "photos/<unsplash>" until the slot's own photo arrives, then "brand/<slot>". */
export type Card = { slot: string; photo: string; kicker: T3; title: T3 };

export const photoSrc = (photo: string) => `/images/${photo}.jpg`;

export const CARD_SETS = {
  /** Home page hero: what the platform does. */
  home: [
    { slot: "home-1", photo: "photos/promo-video-call", kicker: { ko: "AI 통역 화상 미팅", en: "AI-interpreted video meetings", ja: "AI通訳ビデオ商談" },
      title: { ko: "통역 자막과 음성으로|바로 상담", en: "Interpreted captions|and voice, live", ja: "通訳字幕と音声で、|すぐ商談" } },
    { slot: "home-2", photo: "photos/promo-singapore", kicker: { ko: "조건 맞춤 추천", en: "Matched on your terms", ja: "条件で推薦" },
      title: { ko: "국가·채널·제품이 맞는|상대를 추천", en: "Partners matched on|country, channel, product", ja: "国・チャネル・製品が合う|相手を推薦" } },
    { slot: "home-3", photo: "photos/promo-seoul-dusk", kicker: { ko: "회사 확인", en: "Company checks", ja: "会社確認" },
      title: { ko: "회사 확인을 거친|브랜드와 바이어", en: "Brands and buyers,|checked companies", ja: "会社確認を経た|ブランドとバイヤー" } },
    { slot: "home-4", photo: "photos/promo-handshake", kicker: { ko: "회의록", en: "Meeting notes", ja: "議事録" },
      title: { ko: "합의한 조건을|회의록으로 남깁니다", en: "Agreed terms,|kept in the notes", ja: "合意した条件を、|議事録に残します" } },
    { slot: "home-5", photo: "photos/global-port", kicker: { ko: "미팅 이후", en: "After the meeting", ja: "商談のあと" },
      title: { ko: "견적·샘플·주문까지|한곳에서 관리", en: "Quotes, samples, orders|in one place", ja: "見積・サンプル・注文を、|ひとつの場所で" } },
  ],
  /** Sign-in: returning users, the work that waits for them. */
  login: [
    { slot: "login-1", photo: "photos/login-laptop-coffee", kicker: { ko: "오늘의 일정", en: "Today", ja: "今日の予定" },
      title: { ko: "미팅 일정과 할 일을|홈에서 바로", en: "Meetings and to-dos,|right on Home", ja: "商談の予定と|やることを、|ホームですぐに" } },
    { slot: "login-2", photo: "photos/login-video", kicker: { ko: "AI 통역 화상 미팅", en: "AI-interpreted meetings", ja: "AI通訳ビデオ商談" },
      title: { ko: "통역 자막을 켜고|바로 미팅", en: "Turn on captions|and start talking", ja: "通訳字幕をつけて、|すぐ商談" } },
    { slot: "login-3", photo: "photos/login-window-city", kicker: { ko: "회의록", en: "Meeting notes", ja: "議事録" },
      title: { ko: "미팅이 끝나면|회의록이 정리됩니다", en: "Notes are ready|when the meeting ends", ja: "商談が終わると、|議事録がまとまります" } },
  ],
  /** First sign-up screen (both roles): going global, blended with what TradeBridge does. */
  role: [
    { slot: "role-1", photo: "photos/role-plane-window", kicker: { ko: "TradeBridge", en: "TradeBridge", ja: "TradeBridge" },
      title: { ko: "비행기 대신|화상 미팅으로 세계와", en: "Meet the world|without the flight", ja: "飛行機に乗らずに、|世界と商談" } },
    { slot: "role-2", photo: "photos/role-han-river", kicker: { ko: "한국에서 세계로", en: "From Korea to the world", ja: "韓国から世界へ" },
      title: { ko: "한국 브랜드와|해외 바이어가|만나는 곳", en: "Where Korean brands|meet global buyers", ja: "韓国ブランドと|海外バイヤーが|出会う場所" } },
    { slot: "role-3", photo: "photos/role-ocean", kicker: { ko: "AI 통역", en: "AI interpretation", ja: "AI通訳" },
      title: { ko: "언어의 벽 너머|새 거래처를", en: "New partners beyond|the language barrier", ja: "言葉の壁の向こうに、|新しい取引先" } },
    { slot: "role-4", photo: "photos/global-wing", kicker: { ko: "국경을 넘는 거래", en: "Trade across borders", ja: "国境を越える取引" },
      title: { ko: "첫 미팅부터 견적까지|한 화면에서", en: "From first meeting|to quote, on one screen", ja: "最初の商談から|見積まで、|ひとつの画面で" } },
    { slot: "role-5", photo: "photos/login-desk-window", kicker: { ko: "다음 시장", en: "Your next market", ja: "次の市場" },
      title: { ko: "오늘 시작한 대화가|내일의 수출로", en: "Today's conversation,|tomorrow's exports", ja: "今日の会話が、|明日の輸出へ" } },
  ],
  /** Exporter account: going global, and how we help. */
  accountSeller: [
    { slot: "account-seller-1", photo: "photos/seller-sea-gold", kicker: { ko: "수출의 시작", en: "Start exporting", ja: "輸出の第一歩" },
      title: { ko: "우리 브랜드의|다음 무대,|세계 시장", en: "Your brand's|next stage:|the world", ja: "ブランドの次の舞台は、|世界の市場" } },
    { slot: "account-seller-2", photo: "photos/seller-namsan", kicker: { ko: "바이어 추천", en: "Buyer recommendations", ja: "バイヤー推薦" },
      title: { ko: "희망 국가의 바이어를|먼저 만나 보세요", en: "Meet buyers in|the markets you want", ja: "希望する国の|バイヤーと、|まず出会う" } },
    { slot: "account-seller-3", photo: "photos/seller-ship-sun", kicker: { ko: "AI 통역", en: "AI interpretation", ja: "AI通訳" },
      title: { ko: "서울에서|해외 바이어와 미팅", en: "Meet overseas buyers|from Seoul", ja: "ソウルから、|海外バイヤーと商談" } },
    { slot: "account-seller-4", photo: "photos/serum-gold", kicker: { ko: "미팅 이후", en: "After the meeting", ja: "商談のあと" },
      title: { ko: "견적·샘플·주문까지|이어서 관리", en: "Carry on with quotes,|samples and orders", ja: "見積・サンプル・|注文まで、|続けて管理" } },
  ],
  /** Exporter's first company step: full of going global, mixed with our promise. */
  sellerCompany: [
    { slot: "seller-company-1", photo: "photos/global-ship", kicker: { ko: "TradeBridge", en: "TradeBridge", ja: "TradeBridge" },
      title: { ko: "한국 브랜드,|세계 시장으로", en: "Korean brands,|to the world", ja: "韓国ブランドを、|世界の市場へ" } },
    { slot: "seller-company-2", photo: "photos/company-cargo-dusk", kicker: { ko: "브랜드 소개", en: "Your brand page", ja: "ブランド紹介" },
      title: { ko: "회사 정보가|바이어에게 보내는|첫인사", en: "Your company details|are your first hello", ja: "会社情報が、|バイヤーへの|最初のあいさつ" } },
    { slot: "seller-company-3", photo: "photos/company-seoul-night", kicker: { ko: "회사 확인", en: "Company check", ja: "会社確認" },
      title: { ko: "확인된 회사로|신뢰를 먼저", en: "A checked company|earns trust first", ja: "確認済みの会社として、|まず信頼を" } },
    { slot: "seller-company-4", photo: "photos/buyer-seoul-mountains", kicker: { ko: "AI 통역", en: "AI interpretation", ja: "AI通訳" },
      title: { ko: "통역이 붙는 미팅으로|해외 첫 상담을", en: "Your first overseas talk,|with interpretation", ja: "通訳つきの商談で、|海外との最初の相談を" } },
    { slot: "seller-company-5", photo: "photos/company-takeoff", kicker: { ko: "다음 시장", en: "Your next market", ja: "次の市場" },
      title: { ko: "오늘 입력한 정보로|내일의 시장을", en: "Today's details,|tomorrow's markets", ja: "今日の入力が、|明日の市場へ" } },
  ],
  /** Exporter product step: textures and ingredients, what buyers look at. */
  sellerProduct: [
    { slot: "seller-product-1", photo: "photos/hero-serums", kicker: { ko: "대표 제품", en: "Lead product", ja: "代表製品" },
      title: { ko: "좋은 제품은|분명한 조건에서|돋보입니다", en: "Good products stand out|on clear terms", ja: "良い製品は、|明確な条件で際立つ" } },
    { slot: "seller-product-2", photo: "photos/product-serum-plates", kicker: { ko: "제형과 특징", en: "Texture and features", ja: "テクスチャーと特徴" },
      title: { ko: "제품의 강점을|한눈에 보이게", en: "Show your strengths|at a glance", ja: "製品の強みを、|ひと目で" } },
    { slot: "seller-product-3", photo: "photos/product-droppers", kicker: { ko: "성분·인증", en: "Ingredients and certifications", ja: "成分・認証" },
      title: { ko: "성분과 인증 정보로|신뢰를 더합니다", en: "Ingredients and|certifications|build trust", ja: "成分と認証で、|信頼を高める" } },
    { slot: "seller-product-4", photo: "photos/product-cream", kicker: { ko: "단가·최소 수량", en: "Price and MOQ", ja: "単価・最小数量" },
      title: { ko: "단가와 최소 수량을|바이어가 바로 비교", en: "Buyers compare|price and MOQ at once", ja: "単価と最小数量を、|バイヤーがすぐ比較" } },
  ],
  /** Exporter market step: the markets themselves. */
  sellerMarket: [
    { slot: "seller-market-1", photo: "photos/market-tokyo", kicker: { ko: "일본", en: "Japan", ja: "日本" },
      title: { ko: "희망 국가의 바이어를|먼저 추천", en: "Buyers in your markets|come first", ja: "希望する国の|バイヤーを、|先に推薦" } },
    { slot: "seller-market-2", photo: "photos/market-la", kicker: { ko: "미국", en: "United States", ja: "アメリカ" },
      title: { ko: "판매 채널이 맞는|바이어부터", en: "Starting with buyers|on matching channels", ja: "販売チャネルが合う|バイヤーから" } },
    { slot: "seller-market-3", photo: "photos/market-dubai", kicker: { ko: "중동", en: "Middle East", ja: "中東" },
      title: { ko: "할랄 등|필요한 인증도|함께 확인", en: "Certifications|such as Halal,|checked too", ja: "ハラールなど|必要な認証も、|あわせて確認" } },
    { slot: "seller-market-4", photo: "photos/market-paris", kicker: { ko: "유럽", en: "Europe", ja: "ヨーロッパ" },
      title: { ko: "추천 이유를 보고|미팅을 요청", en: "See why they fit,|then request a meeting", ja: "推薦理由を見て、|商談を依頼" } },
    { slot: "seller-market-5", photo: "photos/market-hcmc", kicker: { ko: "동남아시아", en: "Southeast Asia", ja: "東南アジア" },
      title: { ko: "전 세계|195개국에서|희망 시장을 선택", en: "Choose target markets|from 195 countries", ja: "世界195か国から、|希望市場を選択" } },
  ],
  /** Buyer account: what buyers get, no "dream" lines. */
  accountBuyer: [
    { slot: "account-buyer-1", photo: "photos/buyer-cream-marble", kicker: { ko: "조건 검색", en: "Search by terms", ja: "条件で検索" },
      title: { ko: "제품 종류와 단가로|브랜드 찾기", en: "Find brands by|category and price", ja: "製品の種類と単価で、|ブランドを探す" } },
    { slot: "account-buyer-2", photo: "photos/buyer-serum-leaves", kicker: { ko: "회사 확인", en: "Company check", ja: "会社確認" },
      title: { ko: "브랜드마다|회사 확인 상태 표시", en: "See each brand's|company check", ja: "ブランドごとに、|会社確認の状況を表示" } },
    { slot: "account-buyer-3", photo: "photos/buyer-handshake", kicker: { ko: "AI 통역 미팅", en: "AI-interpreted meetings", ja: "AI通訳商談" },
      title: { ko: "통역 자막으로|바로 상담", en: "Talk right away with|interpreted captions", ja: "通訳字幕で、|すぐ商談" } },
  ],
  /** Buyer company step. */
  buyerCompany: [
    { slot: "buyer-company-1", photo: "photos/bcompany-seoul-aerial", kicker: { ko: "한국 소싱", en: "Sourcing from Korea", ja: "韓国からの仕入れ" },
      title: { ko: "한국 뷰티 소싱을|한곳에서", en: "Korean beauty sourcing|in one place", ja: "韓国コスメの仕入れを、|ひとつの場所で" } },
    { slot: "buyer-company-2", photo: "photos/bcompany-team", kicker: { ko: "회사 소개", en: "Company profile", ja: "会社紹介" },
      title: { ko: "회사 정보를 보고|브랜드가|미팅을 요청합니다", en: "Brands see your profile|and ask to meet", ja: "会社情報を見て、|ブランドから|商談依頼が届きます" } },
    { slot: "buyer-company-3", photo: "photos/bcompany-office-view", kicker: { ko: "미팅 요청", en: "Meeting requests", ja: "商談依頼" },
      title: { ko: "원하는 요청만|골라서 수락", en: "Accept only|the requests you want", ja: "受けたい依頼だけを、|選んで承諾" } },
    { slot: "buyer-company-4", photo: "photos/bcompany-sydney", kicker: { ko: "세계 어디서나", en: "From anywhere", ja: "世界のどこからでも" },
      title: { ko: "어느 나라에서든|화상으로 미팅", en: "Meet on video|from any country", ja: "どの国からでも、|ビデオで商談" } },
  ],
  /** Buyer sales-channel step: the channels. */
  buyerDistribution: [
    { slot: "buyer-channel-1", photo: "photos/channel-store", kicker: { ko: "오프라인 매장", en: "Retail stores", ja: "実店舗" },
      title: { ko: "매장에 맞는|브랜드를 추천", en: "Brands that fit|your stores", ja: "店舗に合う|ブランドを推薦" } },
    { slot: "buyer-channel-2", photo: "photos/channel-parcel", kicker: { ko: "온라인 판매", en: "Online", ja: "オンライン販売" },
      title: { ko: "온라인 판매처에|공급할 수 있는|브랜드", en: "Brands that supply|online sellers", ja: "オンライン販売先に|供給できるブランド" } },
    { slot: "buyer-channel-3", photo: "photos/channel-warehouse", kicker: { ko: "도매·유통", en: "Wholesale", ja: "卸・流通" },
      title: { ko: "유통 규모에 맞는|최소 주문 수량", en: "MOQs that fit|your volume", ja: "流通規模に合う|最小注文数量" } },
    { slot: "buyer-channel-4", photo: "photos/channel-spa", kicker: { ko: "살롱·스파", en: "Salons and spas", ja: "サロン・スパ" },
      title: { ko: "전문 채널용|제품도 찾습니다", en: "Find products|for professional use", ja: "業務用チャネル向けの|製品も探せます" } },
    { slot: "buyer-channel-5", photo: "photos/channel-boutique", kicker: { ko: "편집숍·백화점", en: "Boutiques and department stores", ja: "セレクトショップ・百貨店" },
      title: { ko: "판매 국가와 채널을|함께 보고 추천", en: "Matched on country|and channel together", ja: "販売国とチャネルを、|あわせて推薦" } },
  ],
  /** Buyer sourcing step: the products. */
  buyerSourcing: [
    { slot: "buyer-sourcing-1", photo: "photos/sourcing-gels", kicker: { ko: "스킨케어", en: "Skincare", ja: "スキンケア" },
      title: { ko: "찾는 제품에 맞는|브랜드만 추천", en: "Only brands that make|what you need", ja: "探している製品に合う|ブランドだけを推薦" } },
    { slot: "buyer-sourcing-2", photo: "photos/sourcing-aloe", kicker: { ko: "성분·인증", en: "Ingredients and certifications", ja: "成分・認証" },
      title: { ko: "필요한 인증이 있는|제품만", en: "Only products with|the certifications|you need", ja: "必要な認証がある|製品だけ" } },
    { slot: "buyer-sourcing-3", photo: "photos/sourcing-powders", kicker: { ko: "메이크업", en: "Makeup", ja: "メイクアップ" },
      title: { ko: "목록에 없는 제품은|기타로 입력", en: "Not on the list?|Add it under Other", ja: "一覧にない製品は、|その他に入力" } },
  ],
} satisfies Record<string, Card[]>;

export type VisualId = keyof typeof CARD_SETS;

/** Single photos in the home page sections. `ratio` is the shape the photo is made in and shown at (never cropped). */
export const HOME_PHOTOS = {
  brands: { slot: "home-brands", photo: "photos/brand-stone", ratio: "1:1" },
  buyers: { slot: "home-buyers", photo: "photos/retail-shelves", ratio: "3:2" },
  meeting: { slot: "home-meeting", photo: "photos/meeting-table", ratio: "3:2" },
} as const;
