import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, BadgeCheck, CalendarClock, ClipboardList, Compass, FileText, Globe2, Languages, MessagesSquare, PackageSearch, Search, Sparkles, UserRoundCheck } from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { TrackLink } from "@/components/shared/track-link";
import { Button } from "@/components/ui/button";
import { brand } from "@/config/brand";
import { localize, type Localized } from "@/i18n/locales";

type L = (x: Localized) => string;

export default async function Home() {
  const t = await getTranslations("landing");
  const ta = await getTranslations("auth");
  const locale = await getLocale();
  const l: L = (x) => localize(x, locale);
  const seller = l({ ko: "브랜드로 시작하기", en: "Start as a brand", ja: "ブランドとして始める" });
  const buyer = l({ ko: "바이어로 시작하기", en: "Start as a buyer", ja: "バイヤーとして始める" });
  const nav = [
    { href: "#brands", label: l({ ko: "브랜드", en: "For brands", ja: "ブランド向け" }) },
    { href: "#buyers", label: l({ ko: "바이어", en: "For buyers", ja: "バイヤー向け" }) },
    { href: "#how", label: l({ ko: "이용 방법", en: "How it works", ja: "ご利用の流れ" }) },
    { href: "#faq", label: l({ ko: "자주 묻는 질문", en: "FAQ", ja: "よくある質問" }) },
  ];
  const sellerValues = [
    { icon: Compass, title: l({ ko: "조건이 맞는 바이어 추천", en: "Buyers that fit your conditions", ja: "条件に合うバイヤーを推薦" }), body: l({ ko: "판매 국가·유통 채널·가격대·인증을 기준으로 추천하고, 왜 추천했는지 함께 보여줍니다.", en: "Recommendations by country, channel, price range and certifications — always with the reasons.", ja: "販売国・流通チャネル・価格帯・認証をもとに推薦し、理由もあわせて表示します。" }) },
    { icon: Languages, title: l({ ko: "언어 걱정 없는 화상 미팅", en: "Meetings without a language barrier", ja: "言葉の壁がないビデオ商談" }), body: l({ ko: "AI 통역이 상대 언어로 바로 전해 주고, 수량·가격 같은 숫자는 다시 확인하도록 표시합니다.", en: "AI interpretation in real time, with quantities and prices flagged for a second check.", ja: "AI通訳がリアルタイムで伝え、数量・価格などの数字は再確認できるよう表示します。" }) },
    { icon: ClipboardList, title: l({ ko: "미팅 후 거래까지 한곳에서", en: "From meeting to order in one place", ja: "商談後の取引まで一か所で" }), body: l({ ko: "회의록, 견적·샘플 요청, 주문 확인까지 이어서 관리합니다. 주문은 양측이 직접 확인해야 확정됩니다.", en: "Notes, quotes, samples and order confirmation in one flow. Orders count only when both sides confirm.", ja: "議事録、見積・サンプル依頼、発注確認まで続けて管理。発注は双方の確認で確定します。" }) },
  ];
  const buyerValues = [
    { icon: BadgeCheck, title: l({ ko: "운영팀이 확인한 한국 브랜드", en: "Korean brands reviewed by our team", ja: "運営チームが確認した韓国ブランド" }), body: l({ ko: "가입한 브랜드는 운영팀 확인을 거친 뒤에만 공개됩니다.", en: "Brands appear only after our team has reviewed their profile.", ja: "登録ブランドは運営チームの確認後にのみ公開されます。" }) },
    { icon: PackageSearch, title: l({ ko: "표준 양식의 제품 정보", en: "Product specs in one standard format", ja: "標準フォーマットの製品情報" }), body: l({ ko: "MOQ, 공급 가격, 인증, 리드타임을 같은 양식으로 비교합니다.", en: "Compare MOQ, supply price, certifications and lead time side by side.", ja: "MOQ、供給価格、認証、リードタイムを同じ形式で比較できます。" }) },
    { icon: CalendarClock, title: l({ ko: "내 시간대로 잡는 미팅", en: "Meetings in your time zone", ja: "自分のタイムゾーンで商談" }), body: l({ ko: "미팅 시간은 각자의 시간대로 자동 표시되고, 통역은 화상 미팅 안에서 제공됩니다.", en: "Times show in each side's own zone, and interpretation runs inside the video call.", ja: "商談時間はそれぞれのタイムゾーンで表示され、通訳はビデオ通話内で提供されます。" }) },
  ];
  const steps = [
    { icon: UserRoundCheck, title: l({ ko: "프로필 등록", en: "Create your profile", ja: "プロフィール登録" }), body: l({ ko: "회사와 제품, 원하는 시장을 단계별로 입력합니다.", en: "Add your company, products and target markets, step by step.", ja: "会社・製品・希望市場を順番に入力します。" }) },
    { icon: Search, title: l({ ko: "추천 확인", en: "Review recommendations", ja: "推薦を確認" }), body: l({ ko: "조건에 맞는 상대를 추천 이유와 함께 확인하고 저장합니다.", en: "See partners that fit, with the reasons, and save them.", ja: "条件に合う相手を理由とともに確認し、保存します。" }) },
    { icon: CalendarClock, title: l({ ko: "미팅 요청", en: "Request a meeting", ja: "商談をリクエスト" }), body: l({ ko: "가능한 시간을 제안하고, 상대가 수락하면 일정이 확정됩니다.", en: "Propose times; the schedule is set once the other side accepts.", ja: "候補日時を提案し、相手が承諾すると日程が確定します。" }) },
    { icon: MessagesSquare, title: l({ ko: "통역 미팅과 후속 거래", en: "Interpreted meeting and follow-up", ja: "通訳つき商談とフォローアップ" }), body: l({ ko: "AI 통역으로 미팅하고, 견적·샘플·주문까지 이어갑니다.", en: "Meet with AI interpretation, then move to quotes, samples and orders.", ja: "AI通訳で商談し、見積・サンプル・発注へ進みます。" }) },
  ];
  const faqs = [1, 2, 3, 4, 5] as const;

  return (
    <div className="bg-card text-foreground">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2">{l({ ko: "본문으로 건너뛰기", en: "Skip to content", ja: "本文へスキップ" })}</a>
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
          <BrandMark />
          <nav aria-label={l({ ko: "주요 메뉴", en: "Main", ja: "メインメニュー" })} className="hidden items-center gap-1 md:flex">
            {nav.map((n) => <a key={n.href} href={n.href} className="rounded-md px-3 py-2 text-[15px] text-muted-foreground hover:bg-muted hover:text-foreground">{n.label}</a>)}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <LocaleSwitch className="hidden sm:inline-flex" />
            <Button variant="ghost" size="sm" asChild><Link href="/login">{ta("login")}</Link></Button>
            <Button size="sm" asChild><TrackLink href="/signup" event="home_cta_click" props={{ place: "header" }}>{l({ ko: "시작하기", en: "Get started", ja: "はじめる" })}</TrackLink></Button>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="border-b bg-background" aria-labelledby="hero-title">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-[1.1fr_1fr] md:py-24">
            <div>
              <p className="text-[15px] font-semibold text-primary">{l({ ko: "K-뷰티 브랜드와 해외 바이어를 위한 B2B 플랫폼", en: "The B2B platform for K-beauty brands and global buyers", ja: "Kビューティーブランドと海外バイヤーのためのB2Bプラットフォーム" })}</p>
              <h1 id="hero-title" className="mt-4 whitespace-pre-line text-[36px] font-bold leading-[1.2] tracking-tight text-navy md:text-[52px]">
                {l({ ko: "당신의 브랜드와\n세계 시장을 연결합니다.", en: "Connecting your brand\nwith the world market.", ja: "あなたのブランドと\n世界市場をつなぎます。" })}
              </h1>
              <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted-foreground">
                {l({ ko: "조건에 맞는 해외 바이어를 찾고, AI 통역 화상 미팅으로 상담하고, 견적과 샘플까지 한곳에서 이어가세요.", en: "Find overseas partners that fit, meet over video with AI interpretation, and carry quotes and samples forward — in one place.", ja: "条件に合う海外パートナーを見つけ、AI通訳つきビデオで商談し、見積・サンプルまで一か所で進めましょう。" })}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button size="lg" variant="navy" asChild><TrackLink href="/signup?role=EXPORTER" event="home_cta_click" props={{ place: "hero", role: "EXPORTER" }} data-testid="home-cta-brand">{seller}<ArrowRight /></TrackLink></Button>
                <Button size="lg" variant="outline" asChild><TrackLink href="/signup?role=BUYER" event="home_cta_click" props={{ place: "hero", role: "BUYER" }} data-testid="home-cta-buyer">{buyer}</TrackLink></Button>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-muted-foreground">
                <li className="flex items-center gap-2"><Globe2 className="size-4 text-primary" aria-hidden />{l({ ko: "화면 언어: 한국어 · English · 日本語", en: "Screens in Korean · English · Japanese", ja: "画面言語：韓国語・英語・日本語" })}</li>
                <li className="flex items-center gap-2"><Languages className="size-4 text-primary" aria-hidden />{l({ ko: "AI 통역 화상 미팅", en: "AI-interpreted video meetings", ja: "AI通訳つきビデオ商談" })}</li>
                <li className="flex items-center gap-2"><BadgeCheck className="size-4 text-primary" aria-hidden />{l({ ko: "운영팀 확인 후 공개", en: "Listed after team review", ja: "運営確認後に公開" })}</li>
              </ul>
            </div>
            <div className="mx-auto w-full max-w-md md:max-w-none">
              <Image src="/images/home/route-map.svg" alt={l({ ko: "한국에서 세계 여러 시장으로 이어지는 경로", en: "Routes from Korea to markets around the world", ja: "韓国から世界の市場へつながるルート" })} width={560} height={420} priority className="h-auto w-full" />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-20" aria-labelledby="values-title">
          <h2 id="values-title" className="sr-only">{l({ ko: "브랜드와 바이어를 위한 기능", en: "What each side gets", ja: "ブランドとバイヤーのための機能" })}</h2>
          <div className="grid gap-6 lg:grid-cols-2">
            <ValueColumn id="brands" tone="navy" kicker={l({ ko: "브랜드·수출기업", en: "Brands & exporters", ja: "ブランド・輸出企業" })} title={l({ ko: "해외 바이어를 찾는 시간을 줄입니다", en: "Spend less time searching for buyers", ja: "海外バイヤー探しの時間を短縮" })} items={sellerValues} cta={<Button variant="navy" asChild><TrackLink href="/signup?role=EXPORTER" event="home_cta_click" props={{ place: "brands", role: "EXPORTER" }}>{seller}</TrackLink></Button>} />
            <ValueColumn id="buyers" tone="light" kicker={l({ ko: "해외 바이어", en: "Global buyers", ja: "海外バイヤー" })} title={l({ ko: "확인된 한국 브랜드를 바로 만납니다", en: "Meet reviewed Korean brands directly", ja: "確認済みの韓国ブランドに直接会える" })} items={buyerValues} cta={<Button variant="outline" asChild><TrackLink href="/signup?role=BUYER" event="home_cta_click" props={{ place: "buyers", role: "BUYER" }}>{buyer}</TrackLink></Button>} />
          </div>
        </section>

        <section id="how" className="scroll-mt-20 border-y bg-background" aria-labelledby="how-title">
          <div className="mx-auto max-w-6xl px-4 py-20">
            <h2 id="how-title" className="text-[28px] font-bold tracking-tight text-navy">{l({ ko: "이용 방법", en: "How it works", ja: "ご利用の流れ" })}</h2>
            <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((s, i) => (
                <li key={s.title} className="rounded-xl border bg-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary"><s.icon className="size-5" aria-hidden /></span>
                    <span className="text-sm font-semibold text-subtle-foreground">{String(i + 1).padStart(2, "0")}</span>
                  </div>
                  <h3 className="mt-5 text-[17px] font-semibold">{s.title}</h3>
                  <p className="mt-2 text-[15px] text-muted-foreground">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-20" aria-labelledby="preview-title">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="preview-title" className="text-[28px] font-bold tracking-tight text-navy">{l({ ko: "로그인하면 보이는 화면", en: "Your workspace", ja: "ログイン後の画面" })}</h2>
            <p className="text-sm text-subtle-foreground">{l({ ko: "예시 화면입니다. 이름과 내용은 설명을 위한 것입니다.", en: "Example screen. Names and contents are illustrative.", ja: "画面例です。名称と内容は説明用です。" })}</p>
          </div>
          <WorkspacePreview l={l} />
        </section>

        <section id="faq" className="scroll-mt-20 border-t bg-background" aria-labelledby="faq-title">
          <div className="mx-auto max-w-3xl px-4 py-20">
            <h2 id="faq-title" className="text-center text-[28px] font-bold tracking-tight text-navy">{t("faqTitle")}</h2>
            <div className="mt-8 divide-y rounded-xl border bg-card">
              {faqs.map((n) => (
                <details key={n} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 text-[15px] font-medium">
                    {t(`q${n}`)}<span className="text-xl text-muted-foreground group-open:rotate-45" aria-hidden>+</span>
                  </summary>
                  <p className="mt-2 text-[15px] text-muted-foreground">{t(`a${n}`)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-navy text-navy-foreground" aria-labelledby="cta-title">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 id="cta-title" className="text-[26px] font-bold tracking-tight">{l({ ko: "첫 해외 미팅을 준비해 보세요", en: "Get ready for your first global meeting", ja: "最初の海外商談を準備しましょう" })}</h2>
              <p className="mt-2 text-[15px] text-white/75">{l({ ko: "가입은 이름과 이메일만 있으면 됩니다. 나머지는 단계별로 안내합니다.", en: "Sign up with just your name and email. We'll guide you through the rest.", ja: "登録は名前とメールだけ。残りは順番にご案内します。" })}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" className="bg-white text-navy hover:bg-white/90" asChild><TrackLink href="/signup?role=EXPORTER" event="home_cta_click" props={{ place: "footer_cta", role: "EXPORTER" }}>{seller}</TrackLink></Button>
              <Button size="lg" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10" asChild><TrackLink href="/signup?role=BUYER" event="home_cta_click" props={{ place: "footer_cta", role: "BUYER" }}>{buyer}</TrackLink></Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t bg-card">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 md:grid-cols-4">
          <div className="space-y-3">
            <BrandMark />
            <p className="text-sm text-muted-foreground">{l({ ko: "K-뷰티 브랜드와 해외 바이어를 잇는 B2B 플랫폼", en: "The B2B platform connecting K-beauty brands and global buyers", ja: "Kビューティーブランドと海外バイヤーをつなぐB2Bプラットフォーム" })}</p>
          </div>
          <FooterCol title={l({ ko: "서비스", en: "Product", ja: "サービス" })} links={nav.slice(0, 3).map((n) => ({ href: n.href, label: n.label }))} />
          <FooterCol title={l({ ko: "계정", en: "Account", ja: "アカウント" })} links={[{ href: "/login", label: ta("login") }, { href: "/signup", label: ta("signup") }]} />
          <div className="space-y-2 text-sm">
            <p className="font-semibold">{l({ ko: "문의", en: "Contact", ja: "お問い合わせ" })}</p>
            <a className="text-muted-foreground hover:text-foreground" href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a>
            <div className="pt-2 sm:hidden"><LocaleSwitch /></div>
          </div>
        </div>
        <div className="border-t">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-[13px] text-subtle-foreground md:flex-row md:justify-between">
            <p>{t("footer")}</p>
            <p>{t("noClaims")}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function ValueColumn({ id, tone, kicker, title, items, cta }: { id: string; tone: "navy" | "light"; kicker: string; title: string; items: { icon: React.ComponentType<{ className?: string }>; title: string; body: string }[]; cta: React.ReactNode }) {
  const navy = tone === "navy";
  return (
    <article id={id} className={`scroll-mt-20 rounded-2xl border p-8 ${navy ? "border-navy bg-navy text-navy-foreground" : "bg-card"}`}>
      <p className={`text-sm font-semibold ${navy ? "text-[#a9c0ef]" : "text-primary"}`}>{kicker}</p>
      <h3 className="mt-2 text-[24px] font-bold tracking-tight">{title}</h3>
      <ul className="mt-8 space-y-6">
        {items.map((v) => (
          <li key={v.title} className="flex gap-4">
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${navy ? "bg-white/10 text-white" : "bg-primary-soft text-primary"}`}><v.icon className="size-5" aria-hidden /></span>
            <div>
              <p className="text-[16px] font-semibold">{v.title}</p>
              <p className={`mt-1 text-[15px] ${navy ? "text-white/75" : "text-muted-foreground"}`}>{v.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-8">{cta}</div>
    </article>
  );
}

function FooterCol({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div className="space-y-2 text-sm">
      <p className="font-semibold">{title}</p>
      <ul className="space-y-1.5">{links.map((x) => <li key={x.href}><Link className="text-muted-foreground hover:text-foreground" href={x.href}>{x.label}</Link></li>)}</ul>
    </div>
  );
}

/** Static illustration of the signed-in workspace. No numbers or scores: the example only shows the layout. */
function WorkspacePreview({ l }: { l: L }) {
  const menu = [l({ ko: "홈", en: "Home", ja: "ホーム" }), l({ ko: "바이어 탐색", en: "Discover", ja: "バイヤー探索" }), l({ ko: "저장한 바이어", en: "Saved", ja: "保存済み" }), l({ ko: "메시지", en: "Messages", ja: "メッセージ" }), l({ ko: "미팅", en: "Meetings", ja: "商談" }), l({ ko: "제품 관리", en: "Products", ja: "製品管理" })];
  const partners = [
    { name: l({ ko: "예시 바이어 A", en: "Example buyer A", ja: "バイヤー例A" }), meta: l({ ko: "미국 · 온라인 리테일", en: "United States · Online retail", ja: "米国・オンライン小売" }), reasons: [l({ ko: "스킨케어 취급", en: "Carries skincare", ja: "スキンケア取扱" }), l({ ko: "희망 국가 일치", en: "Target country", ja: "希望国と一致" })] },
    { name: l({ ko: "예시 바이어 B", en: "Example buyer B", ja: "バイヤー例B" }), meta: l({ ko: "일본 · 드럭스토어", en: "Japan · Drugstore", ja: "日本・ドラッグストア" }), reasons: [l({ ko: "MOQ 범위 맞음", en: "MOQ in range", ja: "MOQ範囲内" }), l({ ko: "비건 인증 선호", en: "Prefers vegan", ja: "ヴィーガン認証を希望" })] },
    { name: l({ ko: "예시 바이어 C", en: "Example buyer C", ja: "バイヤー例C" }), meta: l({ ko: "베트남 · 유통사", en: "Vietnam · Distributor", ja: "ベトナム・卸売" }), reasons: [l({ ko: "유통 채널 일치", en: "Channel fit", ja: "チャネル一致" })] },
  ];
  return (
    <div aria-hidden className="mt-8 overflow-hidden rounded-2xl border bg-background shadow-[0_24px_60px_-28px_rgba(16,24,40,0.35)]">
      <div className="grid md:grid-cols-[200px_1fr]">
        <div className="hidden border-r bg-card p-4 md:block">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-navy"><span className="size-5 rounded bg-navy" />TradeBridge</div>
          <ul className="space-y-1 text-sm">{menu.map((m, i) => <li key={m} className={`rounded-md px-3 py-2 ${i === 1 ? "bg-primary-soft font-semibold text-primary" : "text-muted-foreground"}`}>{m}</li>)}</ul>
        </div>
        <div className="space-y-4 p-4 md:p-6">
          <div className="flex items-center justify-between">
            <p className="text-[17px] font-semibold">{menu[1]}</p>
            <div className="flex rounded-lg border bg-card p-0.5 text-sm"><span className="rounded-md bg-navy px-3 py-1 text-white">{l({ ko: "AI 추천", en: "AI picks", ja: "AI推薦" })}</span><span className="px-3 py-1 text-muted-foreground">{l({ ko: "전체", en: "All", ja: "すべて" })}</span></div>
          </div>
          <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
            <ul className="divide-y rounded-xl border bg-card">
              {partners.map((p) => (
                <li key={p.name} className="flex flex-wrap items-center gap-3 p-4">
                  <span className="flex size-10 items-center justify-center rounded-full bg-navy-soft text-sm font-semibold text-navy">{p.name.slice(-1)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{p.name}</p>
                    <p className="text-sm text-muted-foreground">{p.meta}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">{p.reasons.map((r) => <span key={r} className="rounded-full bg-success-soft px-2 py-0.5 text-xs text-success">{r}</span>)}</div>
                  </div>
                  <span className="rounded-md bg-primary px-3 py-1.5 text-sm text-white">{l({ ko: "미팅 요청", en: "Request meeting", ja: "商談をリクエスト" })}</span>
                </li>
              ))}
            </ul>
            <div className="space-y-3">
              <div className="rounded-xl border bg-card p-4">
                <p className="flex items-center gap-2 text-sm font-semibold"><CalendarClock className="size-4 text-primary" />{l({ ko: "다가오는 미팅", en: "Upcoming meeting", ja: "次の商談" })}</p>
                <p className="mt-2 text-sm">{partners[0].name}</p>
                <p className="text-sm text-muted-foreground">{l({ ko: "AI 통역 · 화상 미팅", en: "AI interpretation · Video", ja: "AI通訳・ビデオ" })}</p>
              </div>
              <div className="rounded-xl border bg-card p-4">
                <p className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-primary" />{l({ ko: "다음 할 일", en: "Next steps", ja: "次のタスク" })}</p>
                <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><FileText className="size-4" />{l({ ko: "견적서 보내기", en: "Send the quote", ja: "見積書を送る" })}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
