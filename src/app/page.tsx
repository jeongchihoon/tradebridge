import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, BadgeCheck, Bookmark, CalendarClock, Globe2, Languages, MapPin, Search, ShieldCheck, Store } from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { TrackLink } from "@/components/shared/track-link";
import { Button } from "@/components/ui/button";
import { localize, type Localized } from "@/i18n/locales";

type L = (x: Localized) => string;

/**
 * Public home. Editorial layout built around licensed photography (public/images/photos, see CREDITS.md).
 * Photos are atmosphere only — never presented as a listed company's products. No metrics, logos or scores.
 */
export default async function Home() {
  const t = await getTranslations("landing");
  const ta = await getTranslations("auth");
  const locale = await getLocale();
  const l: L = (x) => localize(x, locale);
  const seller = l({ ko: "브랜드로 시작하기", en: "Start as a brand", ja: "ブランドとして始める" });
  const buyer = l({ ko: "바이어로 시작하기", en: "Start as a buyer", ja: "バイヤーとして始める" });
  const nav = [
    { href: "#brands", label: l({ ko: "브랜드를 위한 서비스", en: "For brands", ja: "ブランド向け" }) },
    { href: "#buyers", label: l({ ko: "바이어를 위한 서비스", en: "For buyers", ja: "バイヤー向け" }) },
    { href: "#how", label: l({ ko: "서비스 이용 방법", en: "How it works", ja: "ご利用の流れ" }) },
  ];
  const faqs = [1, 2, 3, 4, 5] as const;

  return (
    <div className="bg-card text-foreground">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2">{l({ ko: "본문으로 건너뛰기", en: "Skip to content", ja: "本文へスキップ" })}</a>
      <header className="sticky top-0 z-30 border-b border-border/70 bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-8 px-5 lg:px-8">
          <BrandMark />
          <nav aria-label={l({ ko: "주요 메뉴", en: "Main", ja: "メインメニュー" })} className="hidden items-center gap-1 lg:flex">
            {nav.map((n) => <a key={n.href} href={n.href} className="rounded-md px-3 py-2 text-[15px] text-muted-foreground transition-colors hover:text-foreground">{n.label}</a>)}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <LocaleSwitch className="hidden sm:inline-flex" />
            <Button variant="ghost" size="sm" asChild><Link href="/login">{ta("login")}</Link></Button>
            <Button size="sm" variant="navy" asChild><TrackLink href="/signup" event="home_cta_click" props={{ place: "header" }}>{l({ ko: "시작하기", en: "Get started", ja: "はじめる" })}</TrackLink></Button>
          </div>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="relative overflow-hidden" aria-labelledby="hero-title">
          <div className="mx-auto grid max-w-[1280px] items-center gap-12 px-5 pb-20 pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-16 lg:px-8 lg:pb-28 lg:pt-20">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-[13px] font-medium text-muted-foreground">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden />
                {l({ ko: "K-뷰티 브랜드와 해외 바이어의 B2B 매칭 플랫폼", en: "B2B matching for K-beauty brands and global buyers", ja: "KビューティーブランドとグローバルバイヤーのB2Bマッチング" })}
              </p>
              <h1 id="hero-title" className="mt-6 whitespace-pre-line text-[40px] font-bold leading-[1.12] tracking-[-0.02em] text-navy sm:text-[52px] xl:text-[60px]">
                {l({ ko: "당신의 브랜드와\n세계 시장을 연결합니다.", en: "Connecting your brand\nwith the world market.", ja: "あなたのブランドと\n世界市場をつなぎます。" })}
              </h1>
              <p className="mt-6 max-w-[34rem] text-[18px] leading-[1.65] text-muted-foreground">
                {l({ ko: "우리 브랜드에 맞는 해외 바이어를 발견하고, 원하는 파트너를 직접 선택하세요. 첫 비즈니스 미팅까지 함께합니다.", en: "Discover overseas buyers that fit your brand and choose the partners you want. We take you all the way to the first business meeting.", ja: "ブランドに合う海外バイヤーを見つけ、組みたい相手を自分で選べます。最初の商談まで伴走します。" })}
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Button size="lg" variant="navy" className="h-12 px-6 text-[16px]" asChild><TrackLink href="/signup?role=EXPORTER" event="home_cta_click" props={{ place: "hero", role: "EXPORTER" }} data-testid="home-cta-brand">{seller}<ArrowRight /></TrackLink></Button>
                <Button size="lg" variant="outline" className="h-12 px-6 text-[16px]" asChild><TrackLink href="/signup?role=BUYER" event="home_cta_click" props={{ place: "hero", role: "BUYER" }} data-testid="home-cta-buyer">{buyer}</TrackLink></Button>
              </div>
              <dl className="mt-12 grid max-w-[34rem] grid-cols-3 gap-6 border-t pt-6 text-[14px]">
                <Fact icon={BadgeCheck} term={l({ ko: "운영팀 확인 후 공개", en: "Reviewed listings", ja: "運営確認後に公開" })} />
                <Fact icon={Languages} term={l({ ko: "AI 통역 화상 미팅", en: "AI-interpreted meetings", ja: "AI通訳つき商談" })} />
                <Fact icon={Globe2} term={l({ ko: "한국어 · English · 日本語", en: "Korean · English · 日本語", ja: "韓国語・English・日本語" })} />
              </dl>
            </div>

            <div className="relative">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[28px] bg-[#e9e4dc] sm:aspect-[5/4] lg:aspect-auto lg:h-[600px]">
                <Image src="/images/photos/hero-serums.jpg" alt="" fill priority sizes="(min-width: 1024px) 640px, 100vw" className="object-cover object-[50%_60%]" />
              </div>
              <div className="absolute -bottom-8 -left-4 hidden w-[46%] overflow-hidden rounded-2xl border-[6px] border-card shadow-[0_30px_60px_-30px_rgba(16,24,40,0.45)] sm:block lg:-left-10">
                <div className="relative aspect-[4/3]"><Image src="/images/photos/retail-shelves.jpg" alt="" fill sizes="300px" className="object-cover" /></div>
              </div>
              <figure className="absolute right-4 top-6 w-[min(320px,78%)] rounded-2xl border bg-card/95 p-4 shadow-[0_24px_48px_-24px_rgba(16,24,40,0.4)] backdrop-blur sm:right-6 sm:top-8">
                <figcaption className="flex items-center justify-between text-[12px] font-medium text-subtle-foreground">
                  <span className="inline-flex items-center gap-1.5"><Languages className="size-3.5 text-primary" aria-hidden />{l({ ko: "미팅 중 AI 통역", en: "AI interpretation in a meeting", ja: "商談中のAI通訳" })}</span>
                  <span>{l({ ko: "예시", en: "Example", ja: "例" })}</span>
                </figcaption>
                <p className="mt-3 text-[15px] font-medium leading-snug">“이 세럼은 비건 인증을 받았고, 최소 주문 수량은 1,000개입니다.”</p>
                <p className="mt-2 border-l-2 border-primary pl-3 text-[14px] leading-snug text-muted-foreground">“This serum is vegan certified, and the minimum order is 1,000 units.”</p>
              </figure>
            </div>
          </div>
        </section>

        {/* For brands */}
        <section id="brands" className="scroll-mt-16 border-t bg-background" aria-labelledby="brands-title">
          <div className="mx-auto grid max-w-[1280px] gap-12 px-5 py-20 lg:grid-cols-2 lg:gap-20 lg:px-8 lg:py-28">
            <div className="relative order-2 min-h-[360px] overflow-hidden rounded-[24px] lg:order-1 lg:min-h-[560px]">
              <Image src="/images/photos/brand-stone.jpg" alt="" fill sizes="(min-width: 1024px) 600px, 100vw" className="object-cover" />
            </div>
            <div className="order-1 flex flex-col justify-center lg:order-2">
              <Kicker>{l({ ko: "브랜드 · 수출기업", en: "For brands", ja: "ブランド・輸出企業" })}</Kicker>
              <h2 id="brands-title" className="mt-3 text-[32px] font-bold leading-tight tracking-[-0.01em] text-navy lg:text-[40px]">
                {l({ ko: "우리 브랜드를 찾는\n해외 바이어를 만나세요", en: "Meet the overseas buyers\nlooking for a brand like yours", ja: "あなたのブランドを求める\n海外バイヤーと出会う" }).split("\n").map((s, i) => <span key={i} className="block">{s}</span>)}
              </h2>
              <ol className="mt-10 space-y-8">
                <Point n="01" title={l({ ko: "조건이 맞는 바이어 발견", en: "Discover buyers that fit", ja: "条件に合うバイヤーを発見" })} body={l({ ko: "진출하려는 국가, 유통 채널, 제품 카테고리를 기준으로 추천하고 왜 맞는지 근거를 함께 보여줍니다.", en: "Recommendations by target country, channel and category — each with the reasons it fits.", ja: "進出国・流通チャネル・カテゴリーをもとに推薦し、合う理由もあわせて表示します。" })} />
                <Point n="02" title={l({ ko: "원하는 상대를 직접 선택", en: "Choose partners yourself", ja: "相手を自分で選ぶ" })} body={l({ ko: "추천은 출발점일 뿐입니다. 전체 바이어를 살펴보고 마음에 드는 곳을 저장하세요.", en: "Recommendations are a starting point. Browse every partner buyer and save the ones you like.", ja: "推薦は出発点にすぎません。すべてのバイヤーを見て、気になる相手を保存できます。" })} />
                <Point n="03" title={l({ ko: "첫 비즈니스 미팅 요청", en: "Request the first meeting", ja: "最初の商談をリクエスト" })} body={l({ ko: "소개할 제품과 가능한 시간을 골라 요청하면, 상대가 수락하는 대로 일정이 확정됩니다.", en: "Pick the product to introduce and times that work; the meeting is set once they accept.", ja: "紹介する製品と候補日時を選んで依頼し、相手が承諾すると日程が確定します。" })} />
              </ol>
              <div className="mt-10"><Button size="lg" variant="navy" asChild><TrackLink href="/signup?role=EXPORTER" event="home_cta_click" props={{ place: "brands", role: "EXPORTER" }}>{seller}<ArrowRight /></TrackLink></Button></div>
            </div>
          </div>
        </section>

        {/* For buyers */}
        <section id="buyers" className="scroll-mt-16 bg-navy text-navy-foreground" aria-labelledby="buyers-title">
          <div className="mx-auto grid max-w-[1280px] gap-12 px-5 py-20 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-20 lg:px-8 lg:py-28">
            <div className="flex flex-col justify-center">
              <Kicker light>{l({ ko: "해외 바이어", en: "For buyers", ja: "海外バイヤー" })}</Kicker>
              <h2 id="buyers-title" className="mt-3 text-[32px] font-bold leading-tight tracking-[-0.01em] lg:text-[40px]">
                {l({ ko: "다음에 들여올 한국 브랜드를\n먼저 발견하세요", en: "Find the next Korean brand\nfor your shelves", ja: "次に扱う韓国ブランドを\nいち早く見つける" }).split("\n").map((s, i) => <span key={i} className="block">{s}</span>)}
              </h2>
              <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2">
                <DarkPoint icon={Search} title={l({ ko: "제품 중심 브랜드 탐색", en: "Browse by product", ja: "製品から探す" })} body={l({ ko: "제품 사진, 성분, MOQ, 인증을 한 화면에서 비교합니다.", en: "Compare product photos, ingredients, MOQ and certifications in one view.", ja: "製品写真・成分・MOQ・認証を一画面で比較。" })} />
                <DarkPoint icon={ShieldCheck} title={l({ ko: "운영팀이 확인한 브랜드", en: "Reviewed brands only", ja: "確認済みブランドのみ" })} body={l({ ko: "가입한 브랜드는 운영팀 확인을 거친 뒤에만 공개됩니다.", en: "Brands appear only after our team has reviewed them.", ja: "運営チームの確認後にのみ公開されます。" })} />
                <DarkPoint icon={Bookmark} title={l({ ko: "관심 브랜드 저장", en: "Save what you like", ja: "気になるブランドを保存" })} body={l({ ko: "마음에 드는 브랜드를 모아 두고 비교한 뒤 연락하세요.", en: "Keep a shortlist and compare before you reach out.", ja: "候補を集めて比較してから連絡できます。" })} />
                <DarkPoint icon={CalendarClock} title={l({ ko: "내 시간대로 미팅", en: "Meet in your time zone", ja: "自分のタイムゾーンで商談" })} body={l({ ko: "일정은 각자의 시간대로 표시되고, 통역은 미팅 안에서 제공됩니다.", en: "Times show in your own zone; interpretation runs inside the call.", ja: "時間は各自のタイムゾーンで表示、通訳は通話内で提供。" })} />
              </ul>
              <div className="mt-10"><Button size="lg" className="bg-white text-navy hover:bg-white/90" asChild><TrackLink href="/signup?role=BUYER" event="home_cta_click" props={{ place: "buyers", role: "BUYER" }}>{buyer}<ArrowRight /></TrackLink></Button></div>
            </div>
            <div className="grid grid-cols-5 grid-rows-[auto_auto] gap-4">
              <div className="relative col-span-3 row-span-2 min-h-[420px] overflow-hidden rounded-[24px]"><Image src="/images/photos/retail-shelves.jpg" alt="" fill sizes="(min-width: 1024px) 420px, 60vw" className="object-cover" /></div>
              <div className="relative col-span-2 min-h-[200px] overflow-hidden rounded-[24px]"><Image src="/images/photos/serum-gold.jpg" alt="" fill sizes="280px" className="object-cover" /></div>
              <div className="relative col-span-2 min-h-[200px] overflow-hidden rounded-[24px]"><Image src="/images/photos/brand-botanical.jpg" alt="" fill sizes="280px" className="object-cover" /></div>
            </div>
          </div>
        </section>

        {/* Discovery experience: anatomy of a partner profile (illustrative) */}
        <section className="border-b" aria-labelledby="discover-title">
          <div className="mx-auto max-w-[1280px] px-5 py-20 lg:px-8 lg:py-28">
            <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
              <div>
                <Kicker>{l({ ko: "파트너 탐색", en: "Partner discovery", ja: "パートナー探索" })}</Kicker>
                <h2 id="discover-title" className="mt-3 text-[32px] font-bold leading-tight tracking-[-0.01em] text-navy lg:text-[40px]">{l({ ko: "점수가 아니라\n근거로 고릅니다", en: "Choose on evidence,\nnot on a score", ja: "スコアではなく\n根拠で選ぶ" }).split("\n").map((s, i) => <span key={i} className="block">{s}</span>)}</h2>
                <p className="mt-5 text-[17px] leading-relaxed text-muted-foreground">{l({ ko: "TradeBridge는 확인되지 않은 매칭률이나 실적 숫자를 보여주지 않습니다. 상대가 실제로 등록한 정보와, 내 조건과 맞는 부분·확인이 필요한 부분을 나란히 보여줍니다.", en: "We never show unverified match rates or performance numbers. You see what the partner actually registered — what fits your conditions, and what still needs checking.", ja: "未確認のマッチ率や実績の数字は表示しません。相手が実際に登録した情報と、条件に合う点・確認が必要な点を並べて示します。" })}</p>
                <ul className="mt-8 space-y-3 text-[15px]">
                  {[l({ ko: "국가 · 유통 채널 · 취급 카테고리", en: "Country, channels and categories", ja: "国・流通チャネル・取扱カテゴリー" }), l({ ko: "운영팀 확인 상태와 미팅 가능 여부", en: "Review status and meeting availability", ja: "確認状況と商談可否" }), l({ ko: "맞는 이유와 추가 확인이 필요한 조건", en: "Why it fits — and what to confirm", ja: "合う理由と確認が必要な条件" })].map((x) => <li key={x} className="flex items-center gap-3"><span className="size-1.5 rounded-full bg-primary" aria-hidden />{x}</li>)}
                </ul>
              </div>
              <ProfileAnatomy l={l} />
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-16 bg-background" aria-labelledby="how-title">
          <div className="mx-auto max-w-[1280px] px-5 py-20 lg:px-8 lg:py-28">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <Kicker>{l({ ko: "서비스 이용 방법", en: "How it works", ja: "ご利用の流れ" })}</Kicker>
                <h2 id="how-title" className="mt-3 text-[32px] font-bold tracking-[-0.01em] text-navy lg:text-[40px]">{l({ ko: "가입부터 첫 미팅까지", en: "From sign-up to the first meeting", ja: "登録から最初の商談まで" })}</h2>
              </div>
              <p className="max-w-md text-[15px] text-muted-foreground">{l({ ko: "가입 직후 6단계 안내를 따라가면 프로필이 완성되고, 맞는 상대를 바로 살펴볼 수 있습니다.", en: "A six-step setup right after sign-up completes your profile and takes you straight to partners that fit.", ja: "登録直後の6ステップでプロフィールが完成し、合う相手をすぐに確認できます。" })}</p>
            </div>
            <ol className="mt-14 grid gap-10 border-t pt-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
              {[
                { t: l({ ko: "브랜드 프로필", en: "Build your profile", ja: "プロフィール作成" }), b: l({ ko: "회사와 대표 제품을 등록하면 상대에게 보일 프로필이 바로 만들어집니다.", en: "Add your company and lead product — the profile partners will see builds as you type.", ja: "会社と代表製品を登録すると、相手に見えるプロフィールがすぐにできあがります。" }) },
                { t: l({ ko: "조건 설정", en: "Set your conditions", ja: "条件を設定" }), b: l({ ko: "진출 국가, 바이어 유형, 유통 채널을 고르면 추천의 기준이 됩니다.", en: "Target countries, partner types and channels become the basis of your recommendations.", ja: "進出国・相手のタイプ・流通チャネルが推薦の基準になります。" }) },
                { t: l({ ko: "파트너 발견", en: "Discover partners", ja: "パートナー発見" }), b: l({ ko: "추천과 전체 목록을 오가며 상대를 살펴보고 저장합니다.", en: "Move between recommendations and the full list, and save the ones you like.", ja: "推薦と全リストを行き来して相手を確認・保存します。" }) },
                { t: l({ ko: "첫 미팅", en: "First meeting", ja: "最初の商談" }), b: l({ ko: "직접 확인한 요청만 상대에게 전달되고, AI 통역과 함께 미팅합니다.", en: "Only requests you confirm are sent; then you meet with AI interpretation.", ja: "確認した依頼だけが相手に届き、AI通訳つきで商談します。" }) },
              ].map((s, i) => (
                <li key={s.t}>
                  <span className="text-[13px] font-semibold tabular-nums text-primary">STEP {String(i + 1).padStart(2, "0")}</span>
                  <h3 className="mt-3 text-[19px] font-semibold">{s.t}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{s.b}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Meeting + interpretation */}
        <section aria-labelledby="meet-title">
          <div className="mx-auto grid max-w-[1280px] gap-12 px-5 py-20 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-20 lg:px-8 lg:py-28">
            <div className="relative min-h-[380px] overflow-hidden rounded-[24px] lg:min-h-[520px]">
              <Image src="/images/photos/meeting-table.jpg" alt="" fill sizes="(min-width: 1024px) 680px, 100vw" className="object-cover" />
              <div className="absolute inset-x-4 bottom-4 grid gap-2 sm:inset-x-6 sm:bottom-6 sm:max-w-md">
                <Bubble lang="EN" text="Could you share the lead time for 3,000 units?" />
                <Bubble lang="KO" text="3,000개 리드타임을 알려주실 수 있을까요?" translated />
              </div>
            </div>
            <div className="flex flex-col justify-center">
              <Kicker>{l({ ko: "비즈니스 미팅", en: "Business meetings", ja: "ビジネス商談" })}</Kicker>
              <h2 id="meet-title" className="mt-3 text-[32px] font-bold leading-tight tracking-[-0.01em] text-navy lg:text-[40px]">{l({ ko: "언어가 달라도\n대화는 그대로", en: "Different languages,\none conversation", ja: "言語が違っても\n会話はそのまま" }).split("\n").map((s, i) => <span key={i} className="block">{s}</span>)}</h2>
              <p className="mt-5 text-[17px] leading-relaxed text-muted-foreground">{l({ ko: "화상 미팅 안에서 상대의 말이 내 언어 자막으로 바로 나옵니다. 수량·가격 같은 숫자는 다시 확인할 수 있게 표시하고, 미팅이 끝나면 회의록이 정리됩니다.", en: "Inside the video call, what the other side says appears as captions in your language. Numbers like quantities and prices are flagged for a second check, and notes are drafted when the call ends.", ja: "ビデオ商談の中で、相手の発言が自分の言語の字幕で表示されます。数量・価格などの数字は再確認できるよう表示し、終了後は議事録をまとめます。" })}</p>
              <p className="mt-6 text-[14px] text-subtle-foreground">{l({ ko: "TradeBridge는 상대 연결과 미팅 진행까지 돕습니다. 가격 협상·계약·발주는 양측이 직접 결정합니다.", en: "TradeBridge connects you and runs the meeting. Pricing, contracts and orders are decided by both sides directly.", ja: "TradeBridgeは相手との接続と商談の進行までを支援します。価格交渉・契約・発注は双方が直接決めます。" })}</p>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-16 border-t bg-background" aria-labelledby="faq-title">
          <div className="mx-auto grid max-w-[1280px] gap-10 px-5 py-20 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-20 lg:px-8 lg:py-24">
            <h2 id="faq-title" className="text-[32px] font-bold tracking-[-0.01em] text-navy">{t("faqTitle")}</h2>
            <div className="divide-y border-y">
              {faqs.map((n) => (
                <details key={n} className="group py-5 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 text-[17px] font-medium">
                    {t(`q${n}`)}<span className="text-2xl font-light text-muted-foreground transition-transform group-open:rotate-45" aria-hidden>+</span>
                  </summary>
                  <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{t(`a${n}`)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="px-5 py-16 lg:px-8 lg:py-20" aria-labelledby="cta-title">
          <div className="relative mx-auto grid max-w-[1280px] overflow-hidden rounded-[28px] bg-navy text-navy-foreground lg:grid-cols-2">
            <div className="relative z-10 p-8 sm:p-12 lg:p-16">
              <h2 id="cta-title" className="text-[30px] font-bold leading-tight tracking-[-0.01em] lg:text-[40px]">{l({ ko: "첫 해외 미팅,\n오늘 준비를 시작하세요", en: "Start preparing your\nfirst global meeting today", ja: "最初の海外商談の準備を\n今日から始めましょう" }).split("\n").map((s, i) => <span key={i} className="block">{s}</span>)}</h2>
              <p className="mt-4 max-w-md text-[16px] text-white/75">{l({ ko: "가입은 이름과 이메일이면 충분합니다. 나머지는 단계별로 안내해 드립니다.", en: "All you need to sign up is your name and email. We'll guide you through the rest.", ja: "登録は名前とメールだけ。残りは順番にご案内します。" })}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button size="lg" className="bg-white text-navy hover:bg-white/90" asChild><TrackLink href="/signup?role=EXPORTER" event="home_cta_click" props={{ place: "footer_cta", role: "EXPORTER" }}>{seller}</TrackLink></Button>
                <Button size="lg" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white" asChild><TrackLink href="/signup?role=BUYER" event="home_cta_click" props={{ place: "footer_cta", role: "BUYER" }}>{buyer}</TrackLink></Button>
              </div>
            </div>
            <div className="relative min-h-[240px] lg:min-h-0"><Image src="/images/photos/brand-botanical.jpg" alt="" fill sizes="(min-width: 1024px) 640px, 100vw" className="object-cover" /></div>
          </div>
        </section>
      </main>

      <footer className="border-t bg-card">
        <div className="mx-auto grid max-w-[1280px] gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8">
          <div className="space-y-3">
            <BrandMark />
            <p className="max-w-xs text-[14px] leading-relaxed text-muted-foreground">{l({ ko: "한국 화장품 브랜드와 해외 바이어가 서로를 발견하고 첫 비즈니스 미팅을 하는 곳", en: "Where Korean beauty brands and global buyers find each other and hold their first business meeting.", ja: "韓国コスメブランドと海外バイヤーが出会い、最初の商談を行う場所" })}</p>
          </div>
          <FooterCol title={l({ ko: "서비스", en: "Product", ja: "サービス" })} links={nav.map((n) => ({ href: n.href, label: n.label }))} />
          <FooterCol title={l({ ko: "계정", en: "Account", ja: "アカウント" })} links={[{ href: "/login", label: ta("login") }, { href: "/signup?role=EXPORTER", label: seller }, { href: "/signup?role=BUYER", label: buyer }]} />
          <div className="space-y-3 text-[14px]">
            <p className="font-semibold">{l({ ko: "언어", en: "Language", ja: "言語" })}</p>
            <LocaleSwitch />
          </div>
        </div>
        <div className="border-t">
          <div className="mx-auto flex max-w-[1280px] flex-col gap-1 px-5 py-6 text-[13px] text-subtle-foreground md:flex-row md:justify-between lg:px-8">
            <p>© TradeBridge</p>
            <p>{l({ ko: "결제·송금·전자계약·통관 서비스는 제공하지 않습니다. 사진은 분위기 연출용이며 입점 기업의 제품이 아닙니다.", en: "We don't provide payments, transfers, e-contracts or customs. Photos are illustrative and not products of listed companies.", ja: "決済・送金・電子契約・通関は提供していません。写真はイメージで、掲載企業の製品ではありません。" })}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Kicker({ children, light }: { children: React.ReactNode; light?: boolean }) {
  return <p className={`text-[13px] font-semibold uppercase tracking-[0.08em] ${light ? "text-[#a9c0ef]" : "text-primary"}`}>{children}</p>;
}

function Fact({ icon: Icon, term }: { icon: React.ComponentType<{ className?: string }>; term: string }) {
  return <div><Icon className="size-5 text-navy" aria-hidden /><dt className="mt-2 font-medium leading-snug text-foreground">{term}</dt></div>;
}

function Point({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <li className="grid grid-cols-[44px_1fr] gap-4">
      <span className="pt-0.5 text-[14px] font-semibold tabular-nums text-primary">{n}</span>
      <div><p className="text-[18px] font-semibold">{title}</p><p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{body}</p></div>
    </li>
  );
}

function DarkPoint({ icon: Icon, title, body }: { icon: React.ComponentType<{ className?: string }>; title: string; body: string }) {
  return (
    <li>
      <Icon className="size-5 text-[#a9c0ef]" aria-hidden />
      <p className="mt-3 text-[17px] font-semibold">{title}</p>
      <p className="mt-1.5 text-[15px] leading-relaxed text-white/70">{body}</p>
    </li>
  );
}

function Bubble({ lang, text, translated }: { lang: string; text: string; translated?: boolean }) {
  return (
    <div className={`flex items-start gap-3 rounded-xl px-4 py-3 text-[14px] shadow-lg backdrop-blur ${translated ? "bg-navy/90 text-white" : "bg-card/95 text-foreground"}`}>
      <span className={`mt-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold ${translated ? "bg-white/15" : "bg-muted text-muted-foreground"}`}>{lang}</span>
      <span>{text}</span>
    </div>
  );
}

function FooterCol({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div className="space-y-3 text-[14px]">
      <p className="font-semibold">{title}</p>
      <ul className="space-y-2">{links.map((x) => <li key={x.href}><Link className="text-muted-foreground hover:text-foreground" href={x.href}>{x.label}</Link></li>)}</ul>
    </div>
  );
}

/** An annotated example of a partner profile, so visitors see what they'll judge partners on. Clearly marked as an example. */
function ProfileAnatomy({ l }: { l: L }) {
  return (
    <div aria-hidden className="relative">
      <div className="overflow-hidden rounded-[24px] border bg-card shadow-[0_40px_80px_-40px_rgba(16,24,40,0.35)]">
        <div className="relative h-36 bg-[#efe9e1]"><Image src="/images/photos/texture-gel.jpg" alt="" fill sizes="700px" className="object-cover opacity-90" /></div>
        <div className="px-6 pb-6 sm:px-8 sm:pb-8">
          <div className="-mt-9 flex items-end justify-between gap-4">
            <span className="flex size-[72px] items-center justify-center rounded-2xl border-4 border-card bg-navy text-[22px] font-bold text-white">N</span>
            <span className="mb-1 rounded-full bg-muted px-3 py-1 text-[12px] font-medium text-muted-foreground">{l({ ko: "화면 예시", en: "Example screen", ja: "画面例" })}</span>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <p className="text-[22px] font-semibold">{l({ ko: "예시 유통사", en: "Example Distributor", ja: "流通会社の例" })}</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[12px] font-medium text-success"><BadgeCheck className="size-3.5" />{l({ ko: "운영팀 확인", en: "Reviewed", ja: "確認済み" })}</span>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted-foreground"><span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{l({ ko: "싱가포르", en: "Singapore", ja: "シンガポール" })}</span><span className="inline-flex items-center gap-1"><Store className="size-3.5" />{l({ ko: "수입·도매", en: "Importer / wholesaler", ja: "輸入・卸" })}</span></p>
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wide text-subtle-foreground">{l({ ko: "유통 채널", en: "Channels", ja: "流通チャネル" })}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{[l({ ko: "화장품 전문점", en: "Beauty specialty", ja: "化粧品専門店" }), l({ ko: "온라인 커머스", en: "E-commerce", ja: "EC" })].map((c) => <span key={c} className="rounded-md border px-2 py-1 text-[13px]">{c}</span>)}</div>
            </div>
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wide text-subtle-foreground">{l({ ko: "찾는 제품", en: "Looking for", ja: "探している製品" })}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{[l({ ko: "스킨케어", en: "Skincare", ja: "スキンケア" }), l({ ko: "선케어", en: "Sun care", ja: "サンケア" })].map((c) => <span key={c} className="rounded-md border px-2 py-1 text-[13px]">{c}</span>)}</div>
            </div>
          </div>
          <div className="mt-6 rounded-xl bg-background p-4">
            <p className="text-[13px] font-semibold">{l({ ko: "추천 근거", en: "Why it's recommended", ja: "推薦の根拠" })}</p>
            <ul className="mt-2 space-y-1.5 text-[14px]">
              <li className="flex gap-2"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-success" />{l({ ko: "등록한 스킨케어 제품과 바이어가 찾는 카테고리가 같습니다.", en: "Your skincare product matches the category they're sourcing.", ja: "登録したスキンケア製品と、バイヤーが探すカテゴリーが一致します。" })}</li>
              <li className="flex gap-2"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-success" />{l({ ko: "희망 진출 국가와 주요 유통 시장이 같습니다.", en: "Your target country is one of their main markets.", ja: "希望進出国と主要流通市場が一致します。" })}</li>
              <li className="flex gap-2"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-warning" />{l({ ko: "구매 규모와 MOQ 조건은 추가 확인이 필요합니다.", en: "Order volume and MOQ still need to be confirmed.", ja: "購入規模とMOQは追加確認が必要です。" })}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
