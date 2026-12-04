"use client";

import * as React from "react";
import Image from "next/image";
import { useReducedMotion } from "motion/react";
import { CalendarDays } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";

/**
 * Picture cards for the brand panel and the home page (user directives 2026-12-04, 12-05, 12-06).
 *
 * - Every step has its own set of cards: a licensed photo that fits the step and one short line about TradeBridge.
 *   The first sign-up screens and the exporter's company step mix a sense of going global with what we do;
 *   buyer steps speak to what buyers need (no "dream" lines there); the home page promotes the platform.
 * - No photo is used twice anywhere on the site (also not in the home page sections). Photos: public/images/photos,
 *   Unsplash License, listed in CREDITS.md. tests/brand-cards.test.ts checks this.
 * - The cards sit side by side and the row moves one card to the right every 3.2 seconds: a new card comes in from
 *   the left, the right-most one leaves. It stops while the pointer or focus is on it and does not move at all when
 *   the device asks for reduced motion. No play/pause button by request; the dots switch cards by hand.
 * - Copy names only features that exist; no guaranteed deals, numbers or customers.
 * - "|" marks where a title may break. Each phrase must fit one card line (about 11 Korean or Japanese characters,
 *   24 Latin characters); the test checks it.
 */

type T3 = { ko: string; en: string; ja: string };
export type Card = { photo: string; kicker: T3; title: T3 };

const PHOTO = (f: string) => `/images/photos/${f}.jpg`;

export const CARD_SETS = {
  /** Home page hero: what the platform does. */
  home: [
    { photo: "promo-video-call", kicker: { ko: "AI 통역 화상 미팅", en: "AI-interpreted video meetings", ja: "AI通訳ビデオ商談" },
      title: { ko: "말이 달라도|바로 이어지는 미팅", en: "Different languages,|one conversation", ja: "言葉が違っても、|そのまま商談" } },
    { photo: "promo-seoul-dusk", kicker: { ko: "한국 브랜드", en: "Korean brands", ja: "韓国ブランド" },
      title: { ko: "서울의 브랜드를|세계 바이어 앞으로", en: "Seoul's brands,|in front of|global buyers", ja: "ソウルのブランドを、|世界のバイヤーへ" } },
    { photo: "promo-singapore", kicker: { ko: "조건 맞춤 추천", en: "Matched on your terms", ja: "条件で推薦" },
      title: { ko: "조건이 맞는 상대를|이유와 함께 추천", en: "The right partners,|with the reasons", ja: "条件に合う相手を、|理由とともに" } },
    { photo: "promo-handshake", kicker: { ko: "미팅 이후까지", en: "After the meeting", ja: "商談のあとも" },
      title: { ko: "회의록과 견적·샘플을|한곳에서", en: "Notes, quotes, samples|in one place", ja: "議事録・見積・|サンプルを、|ひとつの場所で" } },
  ],
  /** Sign-in: returning users, the work that waits for them. */
  login: [
    { photo: "login-laptop-coffee", kicker: { ko: "오늘의 일정", en: "Today", ja: "今日の予定" },
      title: { ko: "미팅 일정과 할 일을|홈에서 바로", en: "Meetings and to-dos,|right on Home", ja: "商談の予定と|やることを、|ホームですぐに" } },
    { photo: "login-video", kicker: { ko: "AI 통역 화상 미팅", en: "AI-interpreted meetings", ja: "AI通訳ビデオ商談" },
      title: { ko: "통역 자막을 켜고|바로 미팅", en: "Turn on captions|and start talking", ja: "通訳字幕をつけて、|すぐ商談" } },
    { photo: "login-window-city", kicker: { ko: "회의록", en: "Meeting notes", ja: "議事録" },
      title: { ko: "미팅이 끝나면|회의록이 정리됩니다", en: "Notes are ready|when the meeting ends", ja: "商談が終わると、|議事録がまとまります" } },
    { photo: "login-desk-window", kicker: { ko: "견적·샘플", en: "Quotes and samples", ja: "見積・サンプル" },
      title: { ko: "진행 중인 거래를|이어서 관리", en: "Pick up|your open deals", ja: "進行中の取引を、|続けて管理" } },
  ],
  /** First sign-up screen (both roles): going global, blended with what TradeBridge does. */
  role: [
    { photo: "role-plane-window", kicker: { ko: "TradeBridge", en: "TradeBridge", ja: "TradeBridge" },
      title: { ko: "비행기 대신|화상 미팅으로 세계와", en: "Meet the world|without the flight", ja: "飛行機に乗らずに、|世界と商談" } },
    { photo: "role-han-river", kicker: { ko: "한국에서 세계로", en: "From Korea to the world", ja: "韓国から世界へ" },
      title: { ko: "한국 브랜드와|해외 바이어가|만나는 곳", en: "Where Korean brands|meet global buyers", ja: "韓国ブランドと|海外バイヤーが|出会う場所" } },
    { photo: "role-ocean", kicker: { ko: "AI 통역", en: "AI interpretation", ja: "AI通訳" },
      title: { ko: "언어의 벽 너머|새 거래처를", en: "New partners beyond|the language barrier", ja: "言葉の壁の向こうに、|新しい取引先" } },
    { photo: "global-port", kicker: { ko: "국경을 넘는 거래", en: "Trade across borders", ja: "国境を越える取引" },
      title: { ko: "첫 미팅부터 견적까지|한 화면에서", en: "From first meeting|to quote, on one screen", ja: "最初の商談から|見積まで、|ひとつの画面で" } },
  ],
  /** Exporter account: going global, and how we help. */
  accountSeller: [
    { photo: "global-wing", kicker: { ko: "수출의 시작", en: "Start exporting", ja: "輸出の第一歩" },
      title: { ko: "우리 브랜드의|다음 무대,|세계 시장", en: "Your brand's|next stage:|the world", ja: "ブランドの次の舞台は、|世界の市場" } },
    { photo: "seller-sea-gold", kicker: { ko: "바이어 추천", en: "Buyer recommendations", ja: "バイヤー推薦" },
      title: { ko: "희망 국가의 바이어를|먼저 만나 보세요", en: "Meet buyers in|the markets you want", ja: "希望する国の|バイヤーと、|まず出会う" } },
    { photo: "seller-namsan", kicker: { ko: "AI 통역", en: "AI interpretation", ja: "AI通訳" },
      title: { ko: "서울에서|해외 바이어와 미팅", en: "Meet overseas buyers|from Seoul", ja: "ソウルから、|海外バイヤーと商談" } },
    { photo: "seller-ship-sun", kicker: { ko: "미팅 이후", en: "After the meeting", ja: "商談のあと" },
      title: { ko: "견적·샘플·주문까지|이어서 관리", en: "Carry on with quotes,|samples and orders", ja: "見積・サンプル・|注文まで、|続けて管理" } },
  ],
  /** Exporter's first company step: full of going global, mixed with our promise. */
  sellerCompany: [
    { photo: "global-ship", kicker: { ko: "TradeBridge", en: "TradeBridge", ja: "TradeBridge" },
      title: { ko: "한국 브랜드,|세계 시장으로", en: "Korean brands,|to the world", ja: "韓国ブランドを、|世界の市場へ" } },
    { photo: "company-cargo-dusk", kicker: { ko: "브랜드 소개", en: "Your brand page", ja: "ブランド紹介" },
      title: { ko: "회사 정보가|바이어에게 보내는|첫인사", en: "Your company details|are your first hello", ja: "会社情報が、|バイヤーへの|最初のあいさつ" } },
    { photo: "company-seoul-night", kicker: { ko: "회사 확인", en: "Company check", ja: "会社確認" },
      title: { ko: "확인된 회사로|신뢰를 먼저", en: "A checked company|earns trust first", ja: "確認済みの会社として、|まず信頼を" } },
    { photo: "company-takeoff", kicker: { ko: "다음 시장", en: "Your next market", ja: "次の市場" },
      title: { ko: "오늘 입력한 정보로|내일의 시장을", en: "Today's details,|tomorrow's markets", ja: "今日の入力が、|明日の市場へ" } },
  ],
  /** Exporter product step: product photography, what buyers look at. */
  sellerProduct: [
    { photo: "hero-serums", kicker: { ko: "대표 제품", en: "Lead product", ja: "代表製品" },
      title: { ko: "좋은 제품은|분명한 조건에서|돋보입니다", en: "Good products stand out|on clear terms", ja: "良い製品は、|明確な条件で際立つ" } },
    { photo: "product-serum-plates", kicker: { ko: "제형과 특징", en: "Texture and features", ja: "テクスチャーと特徴" },
      title: { ko: "제품의 강점을|한눈에 보이게", en: "Show your strengths|at a glance", ja: "製品の強みを、|ひと目で" } },
    { photo: "product-droppers", kicker: { ko: "성분·인증", en: "Ingredients and certifications", ja: "成分・認証" },
      title: { ko: "성분과 인증 정보로|신뢰를 더합니다", en: "Ingredients and|certifications|build trust", ja: "成分と認証で、|信頼を高める" } },
    { photo: "product-cream", kicker: { ko: "단가·최소 수량", en: "Price and MOQ", ja: "単価・最小数量" },
      title: { ko: "단가와 최소 수량을|바이어가 바로 비교", en: "Buyers compare|price and MOQ at once", ja: "単価と最小数量を、|バイヤーがすぐ比較" } },
  ],
  /** Exporter market step: the markets themselves. */
  sellerMarket: [
    { photo: "market-tokyo", kicker: { ko: "일본", en: "Japan", ja: "日本" },
      title: { ko: "희망 국가의 바이어를|먼저 추천", en: "Buyers in your markets|come first", ja: "希望する国の|バイヤーを、|先に推薦" } },
    { photo: "market-la", kicker: { ko: "미국", en: "United States", ja: "アメリカ" },
      title: { ko: "판매 채널이 맞는|바이어부터", en: "Starting with buyers|on matching channels", ja: "販売チャネルが合う|バイヤーから" } },
    { photo: "market-dubai", kicker: { ko: "중동", en: "Middle East", ja: "中東" },
      title: { ko: "할랄 등|필요한 인증도|함께 확인", en: "Certifications|such as Halal,|checked too", ja: "ハラールなど|必要な認証も、|あわせて確認" } },
    { photo: "market-paris", kicker: { ko: "유럽", en: "Europe", ja: "ヨーロッパ" },
      title: { ko: "추천 이유를 보고|미팅을 요청", en: "See why they fit,|then request a meeting", ja: "推薦理由を見て、|商談を依頼" } },
    { photo: "market-hcmc", kicker: { ko: "동남아시아", en: "Southeast Asia", ja: "東南アジア" },
      title: { ko: "전 세계|195개국에서|희망 시장을 선택", en: "Choose target markets|from 195 countries", ja: "世界195か国から、|希望市場を選択" } },
  ],
  /** Buyer account: what buyers get, no "dream" lines. */
  accountBuyer: [
    { photo: "buyer-seoul-mountains", kicker: { ko: "한국 브랜드", en: "Korean brands", ja: "韓国ブランド" },
      title: { ko: "한국 화장품 브랜드를|직접 만납니다", en: "Meet Korean beauty|brands directly", ja: "韓国コスメブランドと、|直接つながる" } },
    { photo: "buyer-cream-marble", kicker: { ko: "조건 검색", en: "Search by terms", ja: "条件で検索" },
      title: { ko: "제품 종류와 단가로|브랜드 찾기", en: "Find brands by|category and price", ja: "製品の種類と単価で、|ブランドを探す" } },
    { photo: "buyer-serum-leaves", kicker: { ko: "회사 확인", en: "Company check", ja: "会社確認" },
      title: { ko: "브랜드마다|회사 확인 상태 표시", en: "See each brand's|company check", ja: "ブランドごとに、|会社確認の状況を表示" } },
    { photo: "buyer-handshake", kicker: { ko: "AI 통역 미팅", en: "AI-interpreted meetings", ja: "AI通訳商談" },
      title: { ko: "통역 자막으로|바로 상담", en: "Talk right away with|interpreted captions", ja: "通訳字幕で、|すぐ商談" } },
  ],
  /** Buyer company step. */
  buyerCompany: [
    { photo: "bcompany-seoul-aerial", kicker: { ko: "한국 소싱", en: "Sourcing from Korea", ja: "韓国からの仕入れ" },
      title: { ko: "한국 뷰티 소싱을|한곳에서", en: "Korean beauty sourcing|in one place", ja: "韓国コスメの仕入れを、|ひとつの場所で" } },
    { photo: "bcompany-team", kicker: { ko: "회사 소개", en: "Company profile", ja: "会社紹介" },
      title: { ko: "회사 정보를 보고|브랜드가|미팅을 요청합니다", en: "Brands see your profile|and ask to meet", ja: "会社情報を見て、|ブランドから|商談依頼が届きます" } },
    { photo: "bcompany-office-view", kicker: { ko: "미팅 요청", en: "Meeting requests", ja: "商談依頼" },
      title: { ko: "원하는 요청만|골라서 수락", en: "Accept only|the requests you want", ja: "受けたい依頼だけを、|選んで承諾" } },
    { photo: "bcompany-sydney", kicker: { ko: "세계 어디서나", en: "From anywhere", ja: "世界のどこからでも" },
      title: { ko: "어느 나라에서든|화상으로 미팅", en: "Meet on video|from any country", ja: "どの国からでも、|ビデオで商談" } },
  ],
  /** Buyer sales-channel step: the channels. */
  buyerDistribution: [
    { photo: "channel-store", kicker: { ko: "오프라인 매장", en: "Retail stores", ja: "実店舗" },
      title: { ko: "매장에 맞는|브랜드를 추천", en: "Brands that fit|your stores", ja: "店舗に合う|ブランドを推薦" } },
    { photo: "channel-parcel", kicker: { ko: "온라인 판매", en: "Online", ja: "オンライン販売" },
      title: { ko: "온라인 판매처에|공급할 수 있는|브랜드", en: "Brands that supply|online sellers", ja: "オンライン販売先に|供給できるブランド" } },
    { photo: "channel-warehouse", kicker: { ko: "도매·유통", en: "Wholesale", ja: "卸・流通" },
      title: { ko: "유통 규모에 맞는|최소 주문 수량", en: "MOQs that fit|your volume", ja: "流通規模に合う|最小注文数量" } },
    { photo: "channel-spa", kicker: { ko: "살롱·스파", en: "Salons and spas", ja: "サロン・スパ" },
      title: { ko: "전문 채널용|제품도 찾습니다", en: "Find products|for professional use", ja: "業務用チャネル向けの|製品も探せます" } },
    { photo: "channel-boutique", kicker: { ko: "편집숍·백화점", en: "Boutiques and department stores", ja: "セレクトショップ・百貨店" },
      title: { ko: "판매 국가와 채널을|함께 보고 추천", en: "Matched on country|and channel together", ja: "販売国とチャネルを、|あわせて推薦" } },
  ],
  /** Buyer sourcing step: the products. */
  buyerSourcing: [
    { photo: "sourcing-gels", kicker: { ko: "스킨케어", en: "Skincare", ja: "スキンケア" },
      title: { ko: "찾는 제품에 맞는|브랜드만 추천", en: "Only brands that make|what you need", ja: "探している製品に合う|ブランドだけを推薦" } },
    { photo: "sourcing-cream", kicker: { ko: "단가", en: "Unit price", ja: "単価" },
      title: { ko: "희망 단가 안에서|비교", en: "Compare within|your price range", ja: "希望単価の範囲で、|比較" } },
    { photo: "sourcing-aloe", kicker: { ko: "성분·인증", en: "Ingredients and certifications", ja: "成分・認証" },
      title: { ko: "필요한 인증이 있는|제품만", en: "Only products with|the certifications|you need", ja: "必要な認証がある|製品だけ" } },
    { photo: "sourcing-powders", kicker: { ko: "메이크업", en: "Makeup", ja: "メイクアップ" },
      title: { ko: "목록에 없는 제품은|기타로 입력", en: "Not on the list?|Add it under Other", ja: "一覧にない製品は、|その他に入力" } },
    { photo: "sourcing-leaves", kicker: { ko: "샘플", en: "Samples", ja: "サンプル" },
      title: { ko: "샘플 가능 여부를|미리 확인", en: "Check sample|availability up front", ja: "サンプルの可否を、|事前に確認" } },
  ],
} satisfies Record<string, Card[]>;

export type VisualId = keyof typeof CARD_SETS;

/* ───────────── Card ───────────── */

function PhotoCard({ card, priority }: { card: Card; priority?: boolean }) {
  const tx = useTx();
  return (
    <div className="relative h-full w-full overflow-hidden rounded-[18px] bg-[#141518] text-white shadow-[0_2px_4px_rgba(0,0,0,0.08),0_28px_56px_-28px_rgba(0,0,0,0.7)] ring-1 ring-white/12">
      <Image src={PHOTO(card.photo)} alt="" fill sizes="320px" priority={priority} className="object-cover" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0)_30%,rgba(0,0,0,0.38)_58%,rgba(0,0,0,0.82)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 px-5 pb-6">
        <p className="text-[13px] font-medium text-white/80">{tx(card.kicker)}</p>
        <p className="mt-1.5 font-display text-[21px] font-semibold leading-[1.3] tracking-[-0.02em] text-white"><Phrases text={tx(card.title)} /></p>
      </div>
    </div>
  );
}

/* ───────────── Moving row ───────────── */

/** Card size inside the 440px design width (the panel's Fit scales the whole row). */
const CARD_W = 290, GAP = 16, STEP = CARD_W + GAP, CARD_H = 330;

/**
 * Cards side by side; every `every` ms the whole row moves one card to the right.
 * Card k sits in slot (t - k) mod n: slot 0 is the left (main) card, slot 1 peeks on the right, higher slots have
 * left on the right, and the last slot waits just off the left edge to come in next. Moving from "left on the right"
 * to "waiting on the left" happens off-screen without a transition, so no card ever flies across the row.
 */
function CardTrack({ cards, every = 3200, width = 440 }: { cards: Card[]; every?: number; width?: number }) {
  const tx = useTx();
  const reduce = useReducedMotion();
  const [t, setT] = React.useState(0);
  const [hold, setHold] = React.useState(false);
  const n = cards.length;
  const still = hold || !!reduce;
  React.useEffect(() => {
    if (still || n < 3) return;
    const id = window.setInterval(() => setT((x) => x + 1), every);
    return () => window.clearInterval(id);
  }, [still, n, every]);
  const current = ((t % n) + n) % n;
  const slotOf = (k: number) => (((t - k) % n) + n) % n;
  const xOf = (slot: number) => (slot === n - 1 ? -STEP : slot * STEP);

  return (
    <div onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocusCapture={() => setHold(true)} onBlurCapture={() => setHold(false)}>
      {/* Clipped only on the left: the peeking card runs on to the edge of the dark panel, which clips it there. */}
      <div className="relative" style={{ width, height: CARD_H, clipPath: "inset(-40px -100vw -40px 0)" }} aria-hidden data-testid="card-track">
        {cards.map((c, k) => {
          const slot = slotOf(k);
          return (
            <div key={c.photo} data-slot={slot}
              className={cn("absolute left-0 top-0", slot !== n - 1 && "transition-[transform,opacity] duration-[700ms] ease-[var(--ease-obsidian)] motion-reduce:transition-none")}
              style={{ width: CARD_W, height: CARD_H, transform: `translateX(${xOf(slot)}px)`, opacity: slot <= 1 ? 1 : 0 }}>
              <PhotoCard card={c} priority={k < 2} />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-center" data-testid="visual-dots">
        {cards.map((c, k) => (
          <button key={c.photo} type="button" onClick={() => setT(k)} aria-current={k === current}
            aria-label={tx({ ko: `카드 ${k + 1}/${n}: ${plain(tx(c.title))}`, en: `Card ${k + 1} of ${n}: ${plain(tx(c.title))}`, ja: `カード ${k + 1}/${n}：${plain(tx(c.title))}` })}
            className="group grid h-9 min-w-9 place-items-center">
            <span className={cn("block h-1.5 rounded-full transition-[width,background-color] duration-300", k === current ? "w-6 bg-white" : "w-1.5 bg-white/35 group-hover:bg-white/60")} />
          </button>
        ))}
      </div>
    </div>
  );
}

const plain = (s: string) => s.replace(/\|/g, " ").replace(/\s+/g, " ").trim();

/* ───────────── Example screen (home page call-to-action only) ───────────── */

/** A static example of the home screen after sign-in: fictional companies, no photos. */
export function AgendaExample() {
  const tx = useTx();
  const meetings: { d: string; who: string; when: T3 }[] = [
    { d: "12/5", who: "Saigon Glow Co.", when: { ko: "목 오후 10:00 · 화상 미팅", en: "Thu 10:00 PM · Video meeting", ja: "木 22:00・ビデオ商談" } },
    { d: "12/6", who: "Lion City Beauty Hub", when: { ko: "금 오전 10:00 · 화상 미팅", en: "Fri 10:00 AM · Video meeting", ja: "金 10:00・ビデオ商談" } },
  ];
  const todos: T3[] = [
    { ko: "견적서 보내기 · Maple Glow", en: "Send a quote · Maple Glow", ja: "見積書を送る・Maple Glow" },
    { ko: "샘플 배송 정보 입력", en: "Add sample shipping details", ja: "サンプルの発送情報を入力" },
  ];
  return (
    <div className="on-light w-full max-w-[500px] overflow-hidden rounded-[18px] bg-card text-[14px] text-foreground shadow-[0_2px_4px_rgba(0,0,0,0.06),0_32px_64px_-28px_rgba(0,0,0,0.6)] ring-1 ring-white/10">
      <p className="px-6 pb-3 pt-5 text-[16px] font-semibold">{tx({ ko: "다가오는 미팅", en: "Upcoming meetings", ja: "今後の商談" })}</p>
      <ul className="border-t">
        {meetings.map((m) => (
          <li key={m.who} className="flex items-center gap-3.5 border-b px-6 py-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-primary text-[17px] font-semibold text-primary-foreground" aria-hidden>{m.who[0]}</span>
            <div className="min-w-0 flex-1"><p className="font-medium">{m.who}</p><p className="mt-0.5 text-[13px] text-muted-foreground">{tx(m.when)}</p></div>
            <span className="rounded-[8px] border px-2 py-1 text-[12.5px] font-medium tabular-nums text-muted-foreground">{m.d}</span>
          </li>
        ))}
      </ul>
      <p className="px-6 pb-2 pt-4 text-[13px] font-semibold text-muted-foreground">{tx({ ko: "할 일", en: "To do", ja: "やること" })}</p>
      <ul className="px-6 pb-5">
        {todos.map((t, i) => <li key={i} className="flex items-center gap-2.5 py-1.5"><CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />{tx(t)}</li>)}
      </ul>
      <p className="border-t px-6 py-2.5 text-[12px] text-subtle-foreground">{tx({ ko: "화면 예시 · 가상 데이터", en: "Example screen · fictional data", ja: "画面例・架空のデータ" })}</p>
    </div>
  );
}

/** Text whose lines may break only between the phrases marked with "|". */
export function Phrases({ text }: { text: string }) {
  const parts = text.split("|");
  // Japanese has no spaces between words: phrases join directly (<wbr> still allows the break).
  const cjk = /[぀-ヿ㐀-鿿、。・]$/;
  return <>{parts.map((p, i) => <React.Fragment key={i}>{i > 0 && (cjk.test(parts[i - 1]) ? <wbr /> : " ")}<span className="inline-block">{p}</span></React.Fragment>)}</>;
}

/** Home page hero: the platform cards, scaled down to fit narrow screens (the row is laid out at 440px). */
export function HomeCards() {
  const box = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState(1);
  React.useLayoutEffect(() => {
    const b = box.current;
    if (!b) return;
    const update = () => setScale(Math.min(1, b.clientWidth / 440));
    const ro = new ResizeObserver(update);
    ro.observe(b);
    update();
    return () => ro.disconnect();
  }, []);
  return (
    // The 440px row is positioned absolutely so it never widens the page on phones; only its scaled size takes space.
    <div ref={box} className="relative mx-auto w-full max-w-[440px]" style={{ height: (CARD_H + 40) * scale }}>
      <div className="absolute left-0 top-0 w-[440px] origin-top-left" style={{ transform: `scale(${scale})` }}><CardTrack cards={CARD_SETS.home} /></div>
    </div>
  );
}

/** The moving card row for one step (or the home page). The pictures are decorative; the dots carry the text for screen readers. */
export function PanelVisual({ id, width }: { id: VisualId; width?: number }) {
  return <CardTrack cards={CARD_SETS[id]} width={width} />;
}
