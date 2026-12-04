"use client";

import * as React from "react";
import Image from "next/image";
import { useReducedMotion } from "motion/react";
import { AlertCircle, Bookmark, CalendarDays, Check, ChevronRight, Languages, ShieldCheck } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";

/**
 * Example screens for the brand panel, drawn in code with the app's own tokens (user directives 2026-12-04, 12-05).
 * Each shows one idea at a readable size, in the viewer's language, with fictional companies and licensed photos
 * (public/images/photos, Unsplash License, see CREDITS.md). Text is always in the viewer's language, so a buyer
 * never sees a Korean conversation they can't read.
 *
 * Every example is a carousel (user directive 2026-12-05): the first card is a short encouraging line on a
 * licensed photo, then example screens follow. Cards move to the right as they change (out to the right, in from
 * the left) every 3.2 seconds. It stops while the pointer or focus is on it and does not move at all when the
 * device asks for reduced motion. No play/pause button by request; the dots switch cards by hand.
 */
export type VisualId = "brandCard" | "brandList" | "compare" | "buyerCard" | "captions" | "agenda";

type T3 = { ko: string; en: string; ja: string };

const PHOTO = (f: string) => `/images/photos/${f}.jpg`;

function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("on-light w-full max-w-[500px] overflow-hidden rounded-[18px] bg-card text-[14px] text-foreground shadow-[0_2px_4px_rgba(0,0,0,0.06),0_32px_64px_-28px_rgba(0,0,0,0.6)] ring-1 ring-white/10", className)}>
      {children}
    </div>
  );
}

function Monogram({ letter, className }: { letter: string; className?: string }) {
  return <span className={cn("relative z-[1] grid size-11 shrink-0 place-items-center rounded-[12px] bg-primary text-[17px] font-semibold text-primary-foreground", className)} aria-hidden>{letter}</span>;
}

function Pill({ children, tone = "neutral", className }: { children: React.ReactNode; tone?: "neutral" | "success" | "warning" | "light"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[12.5px] font-medium",
      tone === "success" && "bg-success-soft text-success", tone === "warning" && "bg-warning-soft text-warning", tone === "neutral" && "bg-muted text-muted-foreground",
      tone === "light" && "bg-white/90 text-success shadow-sm backdrop-blur", className)}>
      {children}
    </span>
  );
}

function FakeButton({ children, primary }: { children: React.ReactNode; primary?: boolean }) {
  return <span className={cn("inline-flex h-9 items-center gap-1.5 rounded-[10px] px-4 text-[13.5px] font-medium", primary ? "bg-primary text-primary-foreground" : "border bg-card text-foreground")}>{children}</span>;
}

function Photo({ src, className, sizes = "440px" }: { src: string; className?: string; sizes?: string }) {
  return <div className={cn("relative overflow-hidden bg-muted", className)}><Image src={src} alt="" fill sizes={sizes} className="object-cover" /></div>;
}

/* ───────────── Carousel ───────────── */

function Rotator({ slides, caption, every = 3200 }: { slides: React.ReactNode[]; caption?: React.ReactNode; every?: number }) {
  const tx = useTx();
  const reduce = useReducedMotion();
  const [i, setI] = React.useState(0);
  const [hover, setHover] = React.useState(false);
  const n = slides.length;
  const still = hover || !!reduce;
  React.useEffect(() => {
    if (still || n < 2) return;
    const t = window.setInterval(() => setI((x) => (x + 1) % n), every);
    return () => window.clearInterval(t);
  }, [still, n, every]);
  const prev = (i - 1 + n) % n;
  return (
    <div onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocusCapture={() => setHover(true)} onBlurCapture={() => setHover(false)}>
      {/* All cards share one grid cell, so the frame keeps the height of the tallest card and nothing jumps. */}
      <div className="grid" aria-hidden>
        {slides.map((s, k) => (
          <div key={k} className="flex items-start [grid-area:1/1] *:w-full transition-[transform,opacity] duration-[600ms] ease-[var(--ease-obsidian)] motion-reduce:transition-none"
            style={{ opacity: k === i ? 1 : 0, transform: `translateX(${k === i ? 0 : k === prev ? 56 : -56}px)` }}>
            {s}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-0.5" data-testid="visual-dots">
        {slides.map((_, k) => (
          <button key={k} type="button" onClick={() => setI(k)} aria-label={tx({ ko: `예시 ${k + 1}/${n} 보기`, en: `Show example ${k + 1} of ${n}`, ja: `例 ${k + 1}/${n} を表示` })} aria-current={k === i}
            className="group grid h-7 min-w-7 place-items-center">
            <span className={cn("block h-1.5 rounded-full transition-[width,background-color] duration-300", k === i ? "w-6 bg-white" : "w-1.5 bg-white/35 group-hover:bg-white/60")} />
          </button>
        ))}
        {caption && <span className="ml-auto">{caption}</span>}
      </div>
    </div>
  );
}

/* ───────────── Opening card: one encouraging line on a photo ───────────── */

type Ad = { photo: string; title: T3; body: T3 };
const ADS: Record<VisualId, Ad> = {
  brandCard: { photo: "global-ship",
    title: { ko: "한국 브랜드,|세계 시장으로", en: "Your brand,|on the world stage", ja: "韓国ブランドを、|世界の市場へ" },
    body: { ko: "브랜드 카드가 해외 바이어에게 보내는 첫인사입니다.", en: "Your brand card is how overseas buyers first meet you.", ja: "ブランドカードが海外バイヤーへの最初のあいさつです。" } },
  compare: { photo: "hero-serums",
    title: { ko: "제품의 강점을|숫자로 보여 줍니다", en: "Let your numbers|speak for you", ja: "製品の強みを、|数字で伝える" },
    body: { ko: "좋은 제품은 분명한 조건에서 먼저 눈에 띕니다.", en: "Good products stand out on clear terms.", ja: "良い製品は、明確な条件でこそ際立ちます。" } },
  buyerCard: { photo: "global-port",
    title: { ko: "다음 수출 시장을|열어 보세요", en: "Open your next|export market", ja: "次の輸出市場を、|ひらこう" },
    body: { ko: "새 시장의 첫 미팅을 여기서 준비합니다.", en: "Your first meeting in a new market starts here.", ja: "新しい市場での最初の商談を、ここから。" } },
  captions: { photo: "global-wing",
    title: { ko: "언어가 달라도|바로 만납니다", en: "Meet across borders,|no flight needed", ja: "言葉が違っても、|すぐに会える" },
    body: { ko: "언어보다 제품 이야기에 집중합니다.", en: "Focus on the product, not the language.", ja: "言葉の壁より、製品の話に集中できます。" } },
  brandList: { photo: "global-skyline",
    title: { ko: "다음 인기 상품을|한국에서 찾습니다", en: "Find your next|bestseller in Korea", ja: "次のヒット商品を、|韓国で見つける" },
    body: { ko: "서울과 부산의 새 브랜드를 먼저 만나 보세요.", en: "Meet new brands from Seoul and Busan first.", ja: "ソウルや釜山の新しいブランドにいち早く出会えます。" } },
  agenda: { photo: "global-skyline",
    title: { ko: "세계로 가는 일정을|이어 갑니다", en: "Pick up your|global deals", ja: "世界との商談を、|続きから" },
    body: { ko: "오늘의 미팅이 다음 시장으로 이어집니다.", en: "Today's meeting could open your next market.", ja: "今日の商談が、次の市場につながります。" } },
};

function AdCard({ ad }: { ad: Ad }) {
  const tx = useTx();
  return (
    <Frame className="relative min-h-[300px] self-stretch bg-[#141518] text-white ring-white/15">
      <Photo src={PHOTO(ad.photo)} className="absolute inset-0" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.05)_20%,rgba(0,0,0,0.35)_55%,rgba(0,0,0,0.78)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 p-7">
        <p className="text-[12.5px] font-medium tracking-[0.08em] text-white/75">TRADEBRIDGE</p>
        <p className="mt-2 font-display text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-white"><Phrases text={tx(ad.title)} /></p>
        <p className="mt-2.5 text-[15px] leading-snug text-white/85">{tx(ad.body)}</p>
      </div>
    </Frame>
  );
}

/* ───────────── Brand card (what a buyer sees) ───────────── */

type Brand = { letter: string; name: string; photo: string; field: T3; city: T3; intro: T3; markets: T3; certs: string; moq: T3; products: number };
const BRANDS: Brand[] = [
  { letter: "S", name: "SEORIDAM", photo: "brand-botanical", field: { ko: "스킨케어", en: "Skincare", ja: "スキンケア" }, city: { ko: "서울", en: "Seoul", ja: "ソウル" },
    intro: { ko: "제주 식물 원료로 만든 민감 피부용 스킨케어입니다.", en: "Sensitive-skin care made with Jeju botanicals.", ja: "済州の植物原料でつくる敏感肌向けスキンケアです。" },
    markets: { ko: "일본, 베트남", en: "Japan, Vietnam", ja: "日本、ベトナム" }, certs: "CGMP, ISO 22716", moq: { ko: "500개부터", en: "From 500 units", ja: "500個から" }, products: 4 },
  { letter: "H", name: "HANUL LAB", photo: "brand-white", field: { ko: "민감 피부 케어", en: "Sensitive-skin care", ja: "敏感肌ケア" }, city: { ko: "성남", en: "Seongnam", ja: "城南" },
    intro: { ko: "시카 크림과 토너를 만드는 피부과 연구 기반 브랜드입니다.", en: "Dermatology-led cica creams and toners.", ja: "皮膚科の研究にもとづくシカクリームとトナーのブランドです。" },
    markets: { ko: "미국, 캐나다", en: "US, Canada", ja: "アメリカ、カナダ" }, certs: "CGMP, Vegan", moq: { ko: "1,000개부터", en: "From 1,000 units", ja: "1,000個から" }, products: 6 },
  { letter: "B", name: "SUNDAY BRICK", photo: "brand-stone", field: { ko: "선케어", en: "Sun care", ja: "日焼け止め" }, city: { ko: "부산", en: "Busan", ja: "釜山" },
    intro: { ko: "가볍게 바르는 데일리 선크림과 선스틱을 만듭니다.", en: "Lightweight daily sunscreens and sun sticks.", ja: "軽い使い心地のデイリー日焼け止めとサンスティック。" },
    markets: { ko: "태국, 싱가포르", en: "Thailand, Singapore", ja: "タイ、シンガポール" }, certs: "ISO 22716, FDA", moq: { ko: "2,000개부터", en: "From 2,000 units", ja: "2,000個から" }, products: 3 },
];

function BrandCardSlide({ b }: { b: Brand }) {
  const tx = useTx();
  const facts: [T3, string][] = [
    [{ ko: "주요 시장", en: "Main markets", ja: "主な市場" }, tx(b.markets)],
    [{ ko: "인증", en: "Certifications", ja: "認証" }, b.certs],
    [{ ko: "최소 주문", en: "Minimum order", ja: "最小注文" }, tx(b.moq)],
  ];
  return (
    <Frame>
      <div className="relative">
        <Photo src={PHOTO(b.photo)} className="h-[96px]" />
        <Pill tone="light" className="absolute right-4 top-4"><ShieldCheck className="size-3.5" aria-hidden />{tx({ ko: "기업 확인 완료", en: "Verified company", ja: "企業確認済み" })}</Pill>
      </div>
      <div className="px-6 pb-4">
        <Monogram letter={b.letter} className="-mt-6 size-12 rounded-[13px] text-[18px] ring-4 ring-card" />
        <div className="mt-2.5 flex items-baseline gap-2">
          <p className="font-display text-[19px] font-semibold tracking-[-0.01em]">{b.name}</p>
          <p className="text-muted-foreground">{tx(b.field)} · {tx(b.city)}</p>
        </div>
        <p className="mt-1.5 text-[15px] leading-snug">{tx(b.intro)}</p>
      </div>
      <dl className="grid grid-cols-3 border-y">
        {facts.map(([k, v], i) => (
          <div key={i} className={cn("px-5 py-3", i > 0 && "border-l")}>
            <dt className="text-[12.5px] text-muted-foreground">{tx(k)}</dt>
            <dd className="mt-1 whitespace-nowrap font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center justify-between px-6 py-3">
        <span className="text-muted-foreground">{tx({ ko: `공개 제품 ${b.products}개`, en: `${b.products} public products`, ja: `公開製品 ${b.products}件` })}</span>
        <FakeButton primary>{tx({ ko: "미팅 요청", en: "Request meeting", ja: "商談を依頼" })}</FakeButton>
      </div>
    </Frame>
  );
}

/* ───────────── Recommended buyer (what a brand sees) ───────────── */

type Buyer = { letter: string; name: string; photo: string; sub: T3; reasons: T3[]; check: T3 };
const BUYERS: Buyer[] = [
  { letter: "M", name: "Maple Glow Distribution", photo: "retail-shelves", sub: { ko: "캐나다 · 유통사 · 드럭스토어 120곳", en: "Canada · Distributor · 120 drugstores", ja: "カナダ・卸売・ドラッグストア120店" },
    reasons: [
      { ko: "찾는 제품군이 스킨케어입니다", en: "Sources skincare", ja: "スキンケアを仕入れています" },
      { ko: "희망 국가 캐나다와 일치합니다", en: "Sells in Canada, your target market", ja: "希望国のカナダで販売しています" },
      { ko: "희망 가격대 US$3~6에 맞습니다", en: "Fits your price range of US$3–6", ja: "希望価格帯 US$3〜6 に合います" },
    ], check: { ko: "확인 필요: 첫 주문 수량", en: "To confirm: first order size", ja: "要確認：初回の注文数量" } },
  { letter: "L", name: "Lumen Retail GmbH", photo: "office-lobby", sub: { ko: "독일 · 유통사 · 드럭스토어와 온라인", en: "Germany · Distributor · Drugstores and online", ja: "ドイツ・卸売・ドラッグストアとEC" },
    reasons: [
      { ko: "스킨케어와 선케어를 찾고 있습니다", en: "Sources skincare and sun care", ja: "スキンケアと日焼け止めを仕入れています" },
      { ko: "희망 국가 독일과 일치합니다", en: "Sells in Germany, your target market", ja: "希望国のドイツで販売しています" },
      { ko: "1,000개부터 주문합니다", en: "Orders from 1,000 units", ja: "1,000個から発注します" },
    ], check: { ko: "확인 필요: CPNP 등록", en: "To confirm: CPNP registration", ja: "要確認：CPNP登録" } },
  { letter: "S", name: "Saigon Glow Co.", photo: "meeting-room", sub: { ko: "베트남 · 온라인 판매 · 쇼핑몰 3곳", en: "Vietnam · Online retailer · 3 marketplaces", ja: "ベトナム・EC販売・モール3か所" },
    reasons: [
      { ko: "마스크팩을 찾고 있습니다", en: "Sources sheet masks", ja: "シートマスクを仕入れています" },
      { ko: "희망 국가 베트남과 일치합니다", en: "Sells in Vietnam, your target market", ja: "希望国のベトナムで販売しています" },
      { ko: "희망 가격대 US$2~4에 맞습니다", en: "Fits your price range of US$2–4", ja: "希望価格帯 US$2〜4 に合います" },
    ], check: { ko: "확인 필요: 베트남어 라벨", en: "To confirm: Vietnamese labels", ja: "要確認：ベトナム語ラベル" } },
];

function BuyerCardSlide({ b }: { b: Buyer }) {
  const tx = useTx();
  return (
    <Frame>
      <div className="relative">
        <Photo src={PHOTO(b.photo)} className="h-[84px]" />
        <Pill tone="light" className="absolute right-4 top-3.5"><Check className="size-3.5" aria-hidden />{tx({ ko: "추천", en: "Good fit", ja: "おすすめ" })}</Pill>
      </div>
      <div className="flex items-end gap-3.5 px-6">
        <Monogram letter={b.letter} className="-mt-6 size-12 rounded-[13px] text-[18px] ring-4 ring-card" />
        <div className="min-w-0 pt-2.5">
          <p className="truncate font-display text-[18px] font-semibold leading-tight tracking-[-0.01em]">{b.name}</p>
        </div>
      </div>
      <p className="mt-1.5 px-6 text-muted-foreground">{tx(b.sub)}</p>
      <div className="mx-6 mt-3.5 rounded-[12px] bg-muted px-5 py-3.5">
        <p className="text-[13px] font-semibold">{tx({ ko: "추천 이유", en: "Why it fits", ja: "推薦の理由" })}</p>
        <ul className="mt-2 space-y-1.5">
          {b.reasons.map((r, i) => <li key={i} className="flex items-center gap-2"><Check className="size-4 shrink-0 text-success" aria-hidden />{tx(r)}</li>)}
          <li className="flex items-center gap-2 text-warning"><AlertCircle className="size-4 shrink-0" aria-hidden />{tx(b.check)}</li>
        </ul>
      </div>
      <div className="flex items-center justify-between px-6 py-4">
        <FakeButton><Bookmark className="size-4" aria-hidden />{tx({ ko: "저장", en: "Save", ja: "保存" })}</FakeButton>
        <FakeButton primary>{tx({ ko: "미팅 요청", en: "Request meeting", ja: "商談を依頼" })}</FakeButton>
      </div>
    </Frame>
  );
}

/* ───────────── Product comparison ───────────── */

function Compare() {
  const tx = useTx();
  const rows: { name: T3; brand: string; photo: string; price: string; moq: string; cert: string; fit?: boolean }[] = [
    { name: { ko: "시카 진정 세럼", en: "Cica Calming Serum", ja: "シカ鎮静セラム" }, brand: "HANUL LAB", photo: "serum-gold", price: "US$4.20", moq: "1,000", cert: "CGMP", fit: true },
    { name: { ko: "인삼 앰플", en: "Ginseng Ampoule", ja: "高麗人参アンプル" }, brand: "SEORIDAM", photo: "serum-amber", price: "US$7.80", moq: "500", cert: "Halal", fit: true },
    { name: { ko: "하이드라 젤 크림", en: "Hydra Gel Cream", ja: "ハイドラジェルクリーム" }, brand: "SUNDAY BRICK", photo: "texture-gel", price: "US$3.30", moq: "2,000", cert: "FDA" },
  ];
  return (
    <Frame>
      <div className="flex items-center justify-between px-6 pb-3 pt-5">
        <p className="text-[16px] font-semibold">{tx({ ko: "제품 비교", en: "Compare products", ja: "製品の比較" })}</p>
        <Pill>{tx({ ko: "스킨케어 · 3개", en: "Skincare · 3", ja: "スキンケア・3件" })}</Pill>
      </div>
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-y bg-muted text-[12.5px] text-muted-foreground">
            <th scope="col" className="px-6 py-2.5 font-medium">{tx({ ko: "제품", en: "Product", ja: "製品" })}</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">{tx({ ko: "공급가", en: "Price", ja: "価格" })}</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">MOQ</th>
            <th scope="col" className="py-2.5 pl-3 pr-6 font-medium">{tx({ ko: "인증", en: "Cert.", ja: "認証" })}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.brand} className="border-b last:border-b-0">
              <td className="py-3 pl-6 pr-3">
                <div className="flex items-center gap-3">
                  <Photo src={PHOTO(r.photo)} className="size-11 shrink-0 rounded-[10px]" sizes="44px" />
                  <div className="min-w-0"><p className="font-medium leading-snug">{tx(r.name)}</p><p className="mt-0.5 text-[12.5px] text-muted-foreground">{r.brand}</p></div>
                </div>
              </td>
              <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{r.price}</td>
              <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{r.moq}</td>
              <td className="whitespace-nowrap py-3 pl-3 pr-6">{r.fit ? <Pill tone="success"><Check className="size-3.5" aria-hidden />{r.cert}</Pill> : <Pill>{r.cert}</Pill>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Frame>
  );
}

/* ───────────── Recommended brands for a buyer ───────────── */

function BrandList() {
  const tx = useTx();
  const match: Record<string, T3[]> = {
    SEORIDAM: [{ ko: "판매 국가", en: "Your countries", ja: "販売国" }, { ko: "드럭스토어", en: "Drugstores", ja: "ドラッグストア" }],
    "HANUL LAB": [{ ko: "판매 국가", en: "Your countries", ja: "販売国" }, { ko: "가격대", en: "Price range", ja: "価格帯" }],
    "SUNDAY BRICK": [{ ko: "온라인 채널", en: "Online channel", ja: "オンライン" }],
  };
  return (
    <Frame>
      <p className="px-6 pb-3 pt-5 text-[16px] font-semibold">{tx({ ko: "추천 브랜드", en: "Recommended brands", ja: "おすすめのブランド" })}</p>
      <ul className="border-t">
        {BRANDS.map((b) => (
          <li key={b.name} className="flex items-center gap-3.5 border-b px-6 py-3.5 last:border-b-0">
            <Photo src={PHOTO(b.photo)} className="size-12 shrink-0 rounded-[12px]" sizes="48px" />
            <div className="min-w-0 flex-1">
              <p className="truncate"><span className="font-semibold">{b.name}</span><span className="text-[13px] text-muted-foreground"> · {tx(b.field)}</span></p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">{match[b.name].map((m, i) => <Pill key={i} tone="success"><Check className="size-3" aria-hidden />{tx(m)}</Pill>)}</div>
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </li>
        ))}
      </ul>
    </Frame>
  );
}

/* ───────────── Interpreted captions ───────────── */

type Moment = { text: T3; flag?: { kind: "number" | "term"; value: T3 } };
const MOMENTS: Moment[] = [
  { text: { ko: "첫 주문은 1,500개로 하고 싶습니다.|단가는 3.20달러가 맞나요?", en: "Our minimum order is 1,500 units,|at US$3.20 each, FOB Busan.", ja: "最小注文数量は1,500個で、|単価はFOB釜山で3.20ドルです。" },
    flag: { kind: "number", value: { ko: "1,500 · 3.20", en: "1,500 · 3.20", ja: "1,500・3.20" } } },
  { text: { ko: "샘플은 5영업일 안에|받아 볼 수 있을까요?", en: "Samples can ship|within 5 business days.", ja: "サンプルは|5営業日以内に発送できます。" },
    flag: { kind: "number", value: { ko: "5", en: "5", ja: "5" } } },
  { text: { ko: "성분표와 CPNP 등록 서류를|미리 받아 볼 수 있을까요?", en: "This line is certified|for CGMP and ISO 22716.", ja: "この製品は|CGMPとISO 22716の認証を取得しています。" },
    flag: { kind: "term", value: { ko: "CPNP", en: "ISO 22716", ja: "ISO 22716" } } },
];

function CaptionSlide({ m }: { m: Moment }) {
  const tx = useTx();
  const from = tx({ ko: "영어 → 한국어", en: "Korean → English", ja: "韓国語 → 日本語" });
  const term = m.flag?.kind === "term";
  return (
    <Frame className="bg-[#141518] text-white ring-white/15">
      <div className="relative h-[168px]">
        <Photo src={PHOTO("meeting-table")} className="absolute inset-0" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.35)_0%,rgba(0,0,0,0.05)_45%,rgba(0,0,0,0.55)_100%)]" />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1.5 text-[12px] font-medium tabular-nums text-white backdrop-blur"><span className="size-1.5 rounded-full bg-[#e5484d]" aria-hidden />12:04</span>
        <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-[12.5px] font-medium text-white backdrop-blur"><Languages className="size-3.5" aria-hidden />{tx({ ko: "AI 통역", en: "AI interpreting", ja: "AI通訳" })} · {from}</span>
        <span className="absolute bottom-3 left-4 rounded-[8px] bg-black/55 px-2.5 py-1 text-[12.5px] text-white backdrop-blur">{tx({ ko: "Olivia · Maple Glow", en: "Jihyun · HANUL LAB", ja: "Jihyun・HANUL LAB" })}</span>
      </div>
      <div className="bg-[#0d0e10] px-5 py-4">
        <p className="text-[16px] font-medium leading-snug text-white"><Phrases text={tx(m.text)} /></p>
        {m.flag && (
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#fbf1e1] px-2.5 py-1 text-[12.5px] font-medium text-[#9a5b0b]"><AlertCircle className="size-3.5" aria-hidden />
            {term ? tx({ ko: "용어 확인: ", en: "Check term: ", ja: "用語を確認：" }) : tx({ ko: "숫자 확인: ", en: "Check numbers: ", ja: "数字を確認：" })}{tx(m.flag.value)}
          </span>
        )}
      </div>
    </Frame>
  );
}

/* ───────────── After sign-in ───────────── */

function Agenda() {
  const tx = useTx();
  const meetings: { d: string; who: string; photo: string; when: T3 }[] = [
    { d: "12/5", who: "Saigon Glow Co.", photo: "meeting-room", when: { ko: "목 오후 10:00 · 화상 미팅", en: "Thu 10:00 PM · Video meeting", ja: "木 22:00・ビデオ商談" } },
    { d: "12/6", who: "Lion City Beauty Hub", photo: "retail-shelves", when: { ko: "금 오전 10:00 · 화상 미팅", en: "Fri 10:00 AM · Video meeting", ja: "金 10:00・ビデオ商談" } },
  ];
  const todos: T3[] = [
    { ko: "견적서 보내기 · Maple Glow", en: "Send a quote · Maple Glow", ja: "見積書を送る・Maple Glow" },
    { ko: "샘플 배송 정보 입력", en: "Add sample shipping details", ja: "サンプルの発送情報を入力" },
  ];
  return (
    <Frame>
      <p className="px-6 pb-3 pt-5 text-[16px] font-semibold">{tx({ ko: "다가오는 미팅", en: "Upcoming meetings", ja: "今後の商談" })}</p>
      <ul className="border-t">
        {meetings.map((m) => (
          <li key={m.who} className="flex items-center gap-3.5 border-b px-6 py-3.5">
            <Photo src={PHOTO(m.photo)} className="size-11 shrink-0 rounded-[10px]" sizes="44px" />
            <div className="min-w-0 flex-1"><p className="font-medium">{m.who}</p><p className="mt-0.5 text-[13px] text-muted-foreground">{tx(m.when)}</p></div>
            <span className="rounded-[8px] border px-2 py-1 text-[12.5px] font-medium tabular-nums text-muted-foreground">{m.d}</span>
          </li>
        ))}
      </ul>
      <p className="px-6 pb-2 pt-4 text-[13px] font-semibold text-muted-foreground">{tx({ ko: "할 일", en: "To do", ja: "やること" })}</p>
      <ul className="px-6 pb-5">
        {todos.map((t, i) => <li key={i} className="flex items-center gap-2.5 py-1.5"><CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />{tx(t)}</li>)}
      </ul>
    </Frame>
  );
}

/** Text whose lines may break only between the phrases marked with "|" in scenes.ts. */
export function Phrases({ text }: { text: string }) {
  const parts = text.split("|");
  // Japanese has no spaces between words: phrases join directly (<wbr> still allows the break).
  const cjk = /[぀-ヿ㐀-鿿、。・]$/;
  return <>{parts.map((p, i) => <React.Fragment key={i}>{i > 0 && (cjk.test(parts[i - 1]) ? <wbr /> : " ")}<span className="inline-block">{p}</span></React.Fragment>)}</>;
}

/** One example screen. Carousels carry their own labelled controls; the drawn screens themselves are hidden from screen readers. */
export function PanelVisual({ id, caption }: { id: VisualId; caption?: boolean }) {
  const tx = useTx();
  const note = caption ? <span className="text-[12px] text-subtle-foreground">{tx({ ko: "화면 예시 · 가상 데이터", en: "Example screen · fictional data", ja: "画面例・架空のデータ" })}</span> : undefined;
  const examples: React.ReactNode[] = id === "brandCard" ? BRANDS.map((b) => <BrandCardSlide key={b.name} b={b} />)
    : id === "buyerCard" ? BUYERS.map((b) => <BuyerCardSlide key={b.name} b={b} />)
    : id === "captions" ? MOMENTS.map((m, i) => <CaptionSlide key={i} m={m} />)
    : id === "brandList" ? [<BrandList key="list" />]
    : id === "compare" ? [<Compare key="compare" />]
    : [<Agenda key="agenda" />];
  return <Rotator caption={note} slides={[<AdCard key="ad" ad={ADS[id]} />, ...examples]} />;
}
