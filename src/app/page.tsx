import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, Check, FileText, Languages, Mic, Receipt, Sparkles, Video } from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { Button } from "@/components/ui/button";
import { brand } from "@/config/brand";
import { localize, type Localized } from "@/i18n/locales";

export default async function Landing() {
  const t = await getTranslations("landing");
  const ta = await getTranslations("auth");
  const locale = await getLocale();
  const l = (x: Localized) => localize(x, locale);
  const features = [
    { icon: Languages, title: l({ ko: "AI 통역 화상회의", en: "Interpreted video meetings", ja: "AI通訳つきビデオ商談" }), body: l({ ko: "말하면 상대 언어로 바로 들립니다. 숫자 오역은 표시돼요.", en: "Speak your language; they hear theirs. Number slips get flagged.", ja: "話すと相手の言語ですぐ聞こえます。数字の誤訳は表示されます。" }), mock: <MockCaptions l={l} /> },
    { icon: Sparkles, title: l({ ko: "미팅 후 AI 비서", en: "AI follow-up after the meeting", ja: "商談後のAIアシスタント" }), body: l({ ko: "견적·서류·답장을 준비해 두고 '보내기'만 누르면 됩니다.", en: "Quotes, files and replies are drafted. You just press Send.", ja: "見積・資料・返信を準備。「送信」を押すだけです。" }), mock: <MockAgent l={l} /> },
    { icon: Receipt, title: l({ ko: "거래를 한눈에", en: "Every deal at a glance", ja: "取引をひと目で" }), body: l({ ko: "견적부터 샘플, 주문 확정까지 한 화면에서.", en: "From quote to sample to order, on one screen.", ja: "見積からサンプル、発注確定まで一つの画面で。" }), mock: <MockPipeline l={l} /> },
  ];
  const faqs = [1, 2, 3, 4, 5] as const;
  return (
    <div className="bg-card">
      <header className="sticky top-0 z-30 border-b bg-card/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
          <BrandMark />
          <nav className="flex items-center gap-2">
            <LocaleSwitch />
            <Button variant="ghost" size="sm" asChild><Link href="/login">{ta("login")}</Link></Button>
            <Button size="sm" className="hidden sm:inline-flex" asChild><Link href="/signup">{ta("signup")}</Link></Button>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(60%_60%_at_50%_0%,var(--primary-soft),transparent)]" />
        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 text-center md:pt-24">
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-sm text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden />{t("eyebrow")}
          </p>
          <h1 className="mx-auto mt-5 max-w-3xl whitespace-pre-line text-[34px] font-bold leading-[1.2] tracking-tight md:text-[52px]">{t("title")}</h1>
          <p className="mx-auto mt-5 max-w-xl text-[17px] text-muted-foreground">{l({ ko: "바이어 연결부터 통역 미팅, 견적·샘플까지. 할 일은 AI가 준비합니다.", en: "From matching to interpreted meetings to quotes and samples. AI prepares the next step.", ja: "マッチングから通訳つき商談、見積・サンプルまで。次の一手はAIが準備します。" })}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button size="lg" asChild><Link href="/signup?role=EXPORTER">{t("ctaExporter")}<ArrowRight /></Link></Button>
            <Button size="lg" variant="outline" asChild><Link href="/signup?role=BUYER">{t("ctaBuyer")}</Link></Button>
          </div>
          <HeroApp l={l} />
        </div>
      </section>

      <section className="border-t bg-background">
        <div className="mx-auto grid max-w-6xl gap-5 px-4 py-20 md:grid-cols-3">
          {features.map((f) => (
            <article key={f.title} className="overflow-hidden rounded-2xl border bg-card shadow-xs">
              <div className="border-b bg-muted/40 p-5">{f.mock}</div>
              <div className="p-5">
                <h2 className="flex items-center gap-2 text-[17px] font-semibold"><f.icon className="size-5 text-primary" aria-hidden />{f.title}</h2>
                <p className="mt-1.5 text-[15px] text-muted-foreground">{f.body}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-20" aria-labelledby="faq">
        <h2 id="faq" className="text-center text-2xl font-semibold tracking-tight">{t("faqTitle")}</h2>
        <div className="mt-8 divide-y rounded-2xl border">
          {faqs.map((n) => (
            <details key={n} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer items-center justify-between gap-4 text-[15px] font-medium">
                {t(`q${n}`)}<span className="text-xl text-muted-foreground transition-transform group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="mt-2 text-[15px] text-muted-foreground">{t(`a${n}`)}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="px-4 pb-20">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-5 rounded-3xl bg-foreground px-6 py-14 text-center text-background">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">{l({ ko: "첫 미팅까지, 오늘 시작하세요", en: "Get to your first meeting, starting today", ja: "最初の商談まで、今日から" })}</h2>
          <div className="flex flex-wrap justify-center gap-3">
            <Button size="lg" asChild><Link href="/signup?role=EXPORTER">{t("ctaExporter")}</Link></Button>
            <Button size="lg" variant="outline" className="border-white/30 bg-transparent text-background hover:bg-white/10" asChild><Link href="/login">{ta("login")}</Link></Button>
          </div>
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <BrandMark />
          <p>{t("noClaims")}</p>
          <p>{brand.supportEmail}</p>
        </div>
      </footer>
    </div>
  );
}

type L = (x: Localized) => string;

/** Illustration of the product (static, no data): a meeting window with live captions and the assistant. */
function HeroApp({ l }: { l: L }) {
  return (
    <div aria-hidden className="mx-auto mt-14 max-w-5xl rounded-2xl border bg-card p-2 text-left shadow-[0_30px_80px_-20px_rgba(0,0,0,0.25)]">
      <div className="flex items-center gap-1.5 px-2 pb-2">
        <span className="size-2.5 rounded-full bg-[#ff5f57]" /><span className="size-2.5 rounded-full bg-[#febc2e]" /><span className="size-2.5 rounded-full bg-[#28c840]" />
        <span className="ml-3 truncate rounded-md bg-muted px-3 py-0.5 text-xs text-muted-foreground">tradebridge · {l({ ko: "미팅", en: "Meeting", ja: "商談" })}</span>
      </div>
      <div className="grid gap-2 md:grid-cols-[1fr_300px]">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#111318] p-2">
          <Tile name="Jihyun · HANUL LAB" tone="from-[#3b4a6b] to-[#1f2533]" initials="JK" lang="KO" />
          <Tile name="Olivia · Maple Glow" tone="from-[#5a4a3b] to-[#2a2420]" initials="OT" lang="EN" speaking />
          <div className="col-span-2 rounded-lg bg-white/10 px-3 py-2 text-[13px] text-white">
            <p className="text-white/60">Could you do 3,000 units at USD 3.20, FOB Busan?</p>
            <p className="mt-0.5 font-medium">{l({ ko: "3,000개를 개당 3.20달러, 부산 FOB로 가능할까요?", en: "Could you do 3,000 units at USD 3.20, FOB Busan?", ja: "3,000個を1個3.20ドル、釜山FOBで可能ですか？" })}</p>
          </div>
          <div className="col-span-2 flex justify-center gap-2 py-1">
            {[Mic, Video, Languages].map((I, i) => <span key={i} className={`flex size-9 items-center justify-center rounded-full ${i === 2 ? "bg-primary" : "bg-white/15"} text-white`}><I className="size-4" /></span>)}
          </div>
        </div>
        <div className="space-y-2 rounded-xl border p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="size-4 text-primary" />{l({ ko: "AI 비서가 준비했어요", en: "Your assistant prepared", ja: "AIアシスタントが準備しました" })}</p>
          <MiniRow send={l({ ko: "보내기", en: "Send", ja: "送信" })} icon={Receipt} title={l({ ko: "견적 보내기", en: "Send quote", ja: "見積を送る" })} sub="3,000 × USD 3.20 · FOB Busan" />
          <MiniRow send={l({ ko: "보내기", en: "Send", ja: "送信" })} icon={FileText} title={l({ ko: "CPNP 인증서 보내기", en: "Send CPNP certificate", ja: "CPNP証明書を送る" })} sub="cpnp_cica_cream.pdf" />
          <div className="rounded-lg bg-muted/60 p-2.5 text-xs text-muted-foreground"><Check className="mr-1 inline size-3.5 text-success" />{l({ ko: "샘플 5개 발송 — 할 일에 추가함", en: "Ship 5 samples — added to to-dos", ja: "サンプル5個発送 — タスクに追加" })}</div>
        </div>
      </div>
    </div>
  );
}

function Tile({ name, tone, initials, lang, speaking }: { name: string; tone: string; initials: string; lang: string; speaking?: boolean }) {
  return (
    <div className={`relative flex aspect-video items-center justify-center rounded-lg bg-gradient-to-br ${tone} ${speaking ? "ring-2 ring-primary" : ""}`}>
      <span className="flex size-12 items-center justify-center rounded-full bg-white/15 text-sm font-semibold text-white">{initials}</span>
      <span className="absolute bottom-1.5 left-1.5 rounded bg-black/40 px-1.5 py-0.5 text-[10px] text-white">{name}</span>
      <span className="absolute right-1.5 top-1.5 rounded bg-black/40 px-1.5 py-0.5 text-[10px] font-semibold text-white">{lang}</span>
    </div>
  );
}

function MiniRow({ icon: Icon, title, sub, send }: { icon: React.ComponentType<{ className?: string }>; title: string; sub: string; send: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border p-2.5">
      <span className="flex size-8 items-center justify-center rounded-md bg-primary-soft text-primary"><Icon className="size-4" /></span>
      <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{title}</span><span className="block truncate text-[11px] text-muted-foreground">{sub}</span></span>
      <span className="rounded-md bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground">{send}</span>
    </div>
  );
}

function MockCaptions({ l }: { l: L }) {
  return (
    <div aria-hidden className="space-y-2 text-[13px]">
      <div className="rounded-lg bg-card p-2.5 shadow-xs"><p className="text-muted-foreground">최소 주문 수량은 1,500개입니다.</p><p className="font-medium">The MOQ is 1,500 units.</p></div>
      <div className="rounded-lg border border-warning/30 bg-warning-soft p-2.5 text-warning">{l({ ko: "숫자 확인: MOQ 1,500", en: "Check number: MOQ 1,500", ja: "数字を確認：MOQ 1,500" })}</div>
    </div>
  );
}

function MockAgent({ l }: { l: L }) {
  return (
    <div aria-hidden className="space-y-2">
      <MiniRow send={l({ ko: "보내기", en: "Send", ja: "送信" })} icon={Receipt} title={l({ ko: "견적 보내기", en: "Send quote", ja: "見積を送る" })} sub="USD 3.20 × 3,000" />
      <MiniRow send={l({ ko: "보내기", en: "Send", ja: "送信" })} icon={FileText} title={l({ ko: "성분표 보내기", en: "Send ingredient list", ja: "成分表を送る" })} sub="INCI_cica.pdf" />
    </div>
  );
}

function MockPipeline({ l }: { l: L }) {
  const rows = [
    { k: l({ ko: "견적 전달", en: "Quote sent", ja: "見積送付済み" }), w: "80%" },
    { k: l({ ko: "샘플 발송", en: "Sample sent", ja: "サンプル発送済み" }), w: "55%" },
    { k: l({ ko: "주문 확정", en: "Order confirmed", ja: "発注確定" }), w: "30%" },
  ];
  return (
    <div aria-hidden className="space-y-3 rounded-lg bg-card p-3 shadow-xs">
      {rows.map((r) => (
        <div key={r.k}><p className="text-[13px]">{r.k}</p><div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-primary" style={{ width: r.w }} /></div></div>
      ))}
    </div>
  );
}
