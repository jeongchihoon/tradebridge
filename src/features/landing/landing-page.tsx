import Link from "next/link";
import { ArrowRight, CalendarClock, Check, Compass, Handshake, Info, Languages, Minus, UsersRound } from "lucide-react";
import { ApplyForm } from "./apply-form";
import type { LpAdVariant } from "@/config/landing";
import { LP_APPLY, LP_FAQ, LP_FEATURES, LP_GUARANTEE, LP_HERO, LP_HERO_AD_TITLES, LP_STEPS, LP_TRUST, LP_VALUES } from "./content";
import { LandingClient } from "./landing-client";
import { HeroVisual } from "./visuals";
import { lpSerif } from "./fonts";

export interface LandingContact { operator: string; email: string; privacyOfficer: string }

const FEATURE_ICONS = { explore: Compass, match: UsersRound, arrange: Handshake, schedule: CalendarClock, interpret: Languages } as const;

const ctaCls = "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-lp-navy px-7 text-[16px] font-semibold text-white transition-colors hover:bg-lp-navy-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-gold focus-visible:ring-offset-2";

/** /buyer-meeting — shared destination of Facebook ads A and B. Same content for every visitor except the first title. */
export function LandingPage({ contact, pixelId, variant = "direct" }: { contact: LandingContact; pixelId: string; variant?: LpAdVariant }) {
  const adTitle = variant === "ad_a" || variant === "ad_b" ? LP_HERO_AD_TITLES[variant] : null;
  return (
    <div lang="ko" className={`lp ${lpSerif.variable} min-h-dvh bg-lp-ivory text-lp-ink [font-size:16px]`}>
      <a href="#apply" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-lp-navy focus:px-4 focus:py-2 focus:text-white">신청 양식으로 바로 가기</a>

      {/* 1. Header */}
      <header className="sticky top-0 z-30 border-b border-lp-line/80 bg-lp-ivory/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
          <Wordmark />
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-lp-line px-3 py-1 text-[13px] text-lp-mute sm:inline-flex">
              <span className="size-1.5 rounded-full bg-lp-gold" aria-hidden />출시 준비 중
            </span>
            <a href="#apply" data-lp-cta="header" className="inline-flex h-10 items-center rounded-full bg-lp-navy px-4 text-[14px] font-semibold text-white transition-colors hover:bg-lp-navy-2 sm:px-5 sm:text-[15px]">
              사전 이용 신청
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* 2. Hero */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,var(--lp-ivory)_0%,var(--lp-sand)_100%)]" />
          <div className="relative mx-auto grid max-w-6xl gap-14 px-5 pb-20 pt-10 sm:pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16 lg:pb-28 lg:pt-20">
            <div>
              <p className="flex items-center gap-3 text-[13px] font-medium tracking-[0.08em] text-lp-gold-ink">
                <span className="h-px w-8 bg-lp-gold" aria-hidden />{LP_HERO.eyebrow}
              </p>
              {adTitle ? (
                <h1 className="mt-5 font-lp-serif text-[30px] font-semibold leading-[1.28] tracking-[-0.02em] text-lp-navy [text-wrap:balance] sm:text-[42px] lg:text-[38px] xl:text-[46px]" data-testid="lp-hero-title">
                  <span className="block">{adTitle[0]}</span>
                  <span className="block">{adTitle[1]}</span>
                </h1>
              ) : (
                <h1 className="mt-5 font-lp-serif text-[34px] font-semibold leading-[1.24] tracking-[-0.02em] text-lp-navy sm:text-[48px] lg:text-[44px] xl:text-[54px]" data-testid="lp-hero-title">
                  <span className="block sm:whitespace-nowrap">{LP_HERO.title[0]}</span>
                  <span className="block sm:whitespace-nowrap">{LP_HERO.title[1]}</span>
                </h1>
              )}
              <p className="mt-6 max-w-xl text-[17px] leading-[1.75] text-lp-mute sm:text-[18px]">{LP_HERO.lead}</p>

              <ul className="mt-8 grid max-w-xl gap-3 sm:grid-cols-2" aria-label="바이어를 만나는 두 가지 방법">
                {LP_HERO.paths.map((p) => (
                  <li key={p.key} className="rounded-2xl border border-lp-line bg-lp-paper/80 p-4">
                    <p className="flex items-center gap-2 text-[15px] font-semibold text-lp-navy"><Check className="size-4 text-lp-gold" aria-hidden />{p.label}</p>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-lp-mute">{p.body}</p>
                  </li>
                ))}
              </ul>

              <div id="hero-cta" className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
                <a href="#apply" data-lp-cta="hero" className={`${ctaCls} h-14 px-8 text-[17px]`}>{LP_HERO.cta}<ArrowRight className="size-5" aria-hidden /></a>
                <a href="#service" className="inline-flex h-14 items-center justify-center gap-2 rounded-full px-6 text-[16px] font-medium text-lp-navy underline-offset-4 hover:underline">{LP_HERO.secondary}</a>
              </div>
              <p className="mt-6 flex max-w-xl items-start gap-2 text-[14px] leading-relaxed text-lp-mute">
                <Info className="mt-0.5 size-4 shrink-0 text-lp-gold" aria-hidden />{LP_HERO.notice}
              </p>
            </div>
            <HeroVisual />
          </div>
        </section>

        {/* Trust strip: what the service is, not claims about results */}
        <div className="border-y border-lp-line bg-lp-paper">
          <ul className="mx-auto grid max-w-6xl divide-y divide-lp-line px-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {LP_TRUST.map((t) => (
              <li key={t} className="flex items-center justify-center gap-2.5 py-4 text-[15px] font-medium text-lp-navy sm:py-5">
                <span className="size-1.5 rotate-45 bg-lp-gold" aria-hidden />{t}
              </li>
            ))}
          </ul>
        </div>

        {/* 3. Value + features */}
        <section id="service" className="scroll-mt-20 py-20 lg:py-28" aria-labelledby="service-title">
          <div className="mx-auto max-w-6xl px-5">
            <SectionLabel>SERVICE</SectionLabel>
            <h2 id="service-title" className="mt-4 max-w-2xl font-lp-serif text-[30px] font-semibold leading-[1.3] tracking-[-0.015em] text-lp-navy sm:text-[38px]">
              바이어를 찾는 일부터<br className="sm:hidden" /> 마주 앉는 일까지
            </h2>
            <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
              {LP_VALUES.map((v) => (
                <article key={v.n} className="border-t border-lp-navy/80 pt-6">
                  <p className="font-lp-serif text-[15px] font-semibold text-lp-gold-ink">{v.n}</p>
                  <h3 className="mt-3 text-[20px] font-semibold text-lp-navy">{v.title}</h3>
                  <p className="mt-3 text-[16px] leading-[1.75] text-lp-mute">{v.body}</p>
                </article>
              ))}
            </div>

            <div className="mt-20 rounded-[28px] border border-lp-line bg-lp-paper p-6 sm:p-10">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="text-[22px] font-semibold text-lp-navy">제공 예정 기능</h3>
                <span className="rounded-full bg-lp-sand px-3 py-1 text-[13px] font-medium text-lp-gold-ink">정식 출시와 함께 제공</span>
              </div>
              <ul className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-5">
                {LP_FEATURES.map((f) => {
                  const Icon = FEATURE_ICONS[f.key];
                  return (
                    <li key={f.key}>
                      <span className="flex size-11 items-center justify-center rounded-full border border-lp-gold/50 text-lp-navy"><Icon className="size-5" aria-hidden /></span>
                      <p className="mt-4 text-[17px] font-semibold text-lp-navy">{f.title}</p>
                      <p className="mt-1.5 text-[15px] leading-relaxed text-lp-mute">{f.body}</p>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

        {/* 4. Process */}
        <section id="process" className="scroll-mt-20 bg-lp-navy py-20 text-white lg:py-28" aria-labelledby="process-title">
          <div className="mx-auto max-w-6xl px-5">
            <SectionLabel dark>PROCESS</SectionLabel>
            <div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <h2 id="process-title" className="font-lp-serif text-[30px] font-semibold leading-[1.3] tracking-[-0.015em] sm:text-[38px]">신청부터 첫 미팅까지,<br />네 단계면 됩니다</h2>
              <a href="#apply" data-lp-cta="process" className="inline-flex h-12 w-fit items-center gap-2 rounded-full bg-lp-gold-soft px-6 text-[16px] font-semibold text-lp-navy transition-colors hover:bg-white">
                지금 신청하기<ArrowRight className="size-4" aria-hidden />
              </a>
            </div>
            <ol className="mt-14 grid gap-0 md:grid-cols-4 md:gap-6">
              {LP_STEPS.map((s, i) => (
                <li key={s.title} className="relative flex gap-5 pb-10 last:pb-0 md:block md:pb-0">
                  {/* connector line */}
                  <span aria-hidden className={`absolute left-[19px] top-11 h-[calc(100%-44px)] w-px bg-lp-gold/40 md:left-12 md:top-[19px] md:h-px md:w-[calc(100%-24px)] ${i === LP_STEPS.length - 1 ? "hidden" : ""}`} />
                  <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full border border-lp-gold-soft/70 font-lp-serif text-[16px] font-semibold text-lp-gold-soft">{i + 1}</span>
                  <div className="md:mt-6">
                    <h3 className="text-[18px] font-semibold">{s.title}</h3>
                    <p className="mt-2 text-[15px] leading-[1.7] text-white/70">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Guarantee scope */}
        <section id="guarantee" className="scroll-mt-20 py-20 lg:py-24" aria-labelledby="guarantee-title">
          <div className="mx-auto max-w-6xl px-5">
            <SectionLabel>MEETING GUARANTEE</SectionLabel>
            <h2 id="guarantee-title" className="mt-4 max-w-3xl font-lp-serif text-[28px] font-semibold leading-[1.35] tracking-[-0.015em] text-lp-navy sm:text-[34px]">{LP_GUARANTEE.title}</h2>
            <div className="mt-10 grid overflow-hidden rounded-[24px] border border-lp-line bg-lp-paper md:grid-cols-2">
              <div className="p-6 sm:p-8">
                <h3 className="flex items-center gap-2 text-[17px] font-semibold text-lp-navy"><span className="flex size-6 items-center justify-center rounded-full bg-lp-navy text-white"><Check className="size-3.5" aria-hidden /></span>지원하는 범위</h3>
                <ul className="mt-5 space-y-4">
                  {LP_GUARANTEE.covered.map((t) => <li key={t} className="flex gap-3 text-[15px] leading-[1.7] text-lp-ink"><span className="mt-[11px] h-px w-3 shrink-0 bg-lp-gold" aria-hidden />{t}</li>)}
                </ul>
              </div>
              <div className="border-t border-lp-line bg-lp-ivory/60 p-6 sm:p-8 md:border-l md:border-t-0">
                <h3 className="flex items-center gap-2 text-[17px] font-semibold text-lp-navy"><span className="flex size-6 items-center justify-center rounded-full border border-lp-mute/40 text-lp-mute"><Minus className="size-3.5" aria-hidden /></span>보장하지 않는 것</h3>
                <ul className="mt-5 space-y-4">
                  {LP_GUARANTEE.notCovered.map((t) => <li key={t} className="flex gap-3 text-[15px] leading-[1.7] text-lp-ink"><span className="mt-[11px] h-px w-3 shrink-0 bg-lp-mute/50" aria-hidden />{t}</li>)}
                </ul>
              </div>
            </div>
            <p className="mt-5 flex items-start gap-2 text-[14px] text-lp-mute"><Info className="mt-0.5 size-4 shrink-0 text-lp-gold" aria-hidden />{LP_GUARANTEE.footnote}</p>
          </div>
        </section>

        {/* 5. Application */}
        <section id="apply" className="scroll-mt-16 bg-lp-sand/70 py-20 lg:py-28" aria-labelledby="apply-title">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <SectionLabel>EARLY ACCESS</SectionLabel>
              <h2 id="apply-title" className="mt-4 font-lp-serif text-[32px] font-semibold leading-[1.3] tracking-[-0.015em] text-lp-navy sm:text-[40px]">{LP_APPLY.title}</h2>
              <p className="mt-4 text-[17px] leading-relaxed text-lp-mute">{LP_APPLY.lead}</p>
              <ul className="mt-8 space-y-3.5">
                {LP_APPLY.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-3 text-[16px] text-lp-ink"><Check className="mt-1 size-4 shrink-0 text-lp-gold" aria-hidden />{b}</li>
                ))}
              </ul>
              <p id="apply-time" className="mt-8 inline-flex items-center gap-2 rounded-full border border-lp-line bg-lp-paper px-3.5 py-1.5 text-[13px] text-lp-mute">
                <CalendarClock className="size-4 text-lp-gold" aria-hidden />{LP_APPLY.time} · 3개 항목
              </p>
            </div>
            <div className="relative rounded-[28px] border border-lp-line bg-lp-paper p-5 shadow-[0_30px_60px_-40px_rgba(14,27,47,0.4)] sm:p-9">
              <ApplyForm contactEmail={contact.email} />
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 py-20 lg:py-24" aria-labelledby="faq-title">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
            <div>
              <SectionLabel>FAQ</SectionLabel>
              <h2 id="faq-title" className="mt-4 font-lp-serif text-[28px] font-semibold text-lp-navy sm:text-[34px]">자주 묻는 질문</h2>
              <a href="#apply" data-lp-cta="faq" className={`${ctaCls} mt-8 hidden lg:inline-flex`}>사전 이용 신청<ArrowRight className="size-4" aria-hidden /></a>
            </div>
            <div className="divide-y divide-lp-line border-y border-lp-line">
              {LP_FAQ.map((f) => (
                <details key={f.q} className="group py-5 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex list-none cursor-pointer items-center justify-between gap-6 text-[17px] font-semibold text-lp-navy">
                    {f.q}
                    <span aria-hidden className="relative size-4 shrink-0"><span className="absolute inset-x-0 top-1/2 h-px bg-lp-navy" /><span className="absolute inset-y-0 left-1/2 w-px bg-lp-navy transition-transform group-open:scale-y-0" /></span>
                  </summary>
                  <p className="mt-3 pr-10 text-[16px] leading-[1.75] text-lp-mute">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* 6. Footer: privacy + contact */}
      <footer className="bg-lp-navy pb-28 pt-14 text-white/75 md:pb-14">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-[1.2fr_1fr]">
          <div>
            <Wordmark dark />
            <p className="mt-4 max-w-md text-[14px] leading-relaxed">국내 화장품 브랜드의 해외 진출을 위한 해외 바이어 매칭·비즈니스 미팅 지원 서비스입니다. 현재 정식 출시를 준비하고 있습니다.</p>
          </div>
          <dl className="grid gap-3 text-[14px] sm:grid-cols-[96px_1fr]">
            <dt className="text-white/50">운영</dt><dd>{contact.operator || "TradeBridge"}</dd>
            <dt className="text-white/50">문의</dt><dd>{contact.email ? <a href={`mailto:${contact.email}`} className="underline underline-offset-4 hover:text-white">{contact.email}</a> : "준비 중"}</dd>
            <dt className="text-white/50">개인정보</dt><dd><Link href="/buyer-meeting/privacy" className="font-semibold text-white underline underline-offset-4">개인정보처리방침</Link></dd>
          </dl>
        </div>
        <p className="mx-auto mt-10 max-w-6xl border-t border-white/10 px-5 pt-6 text-[13px] text-white/45">© {new Date().getUTCFullYear()} {contact.operator || "TradeBridge"}. 미팅 이후의 구매·계약 체결은 보장하지 않습니다.</p>
      </footer>

      <LandingClient pixelId={pixelId} />
    </div>
  );
}

export function Wordmark({ dark }: { dark?: boolean }) {
  return (
    <Link href="/buyer-meeting" className={`flex items-center gap-2.5 ${dark ? "text-white" : "text-lp-navy"}`} aria-label="TradeBridge">
      <svg viewBox="0 0 28 28" className="size-7" aria-hidden>
        <rect width="28" height="28" rx="7" fill={dark ? "#e6d3b0" : "#0e1b2f"} />
        <path d="M7 17.5 Q14 8 21 17.5" fill="none" stroke={dark ? "#0e1b2f" : "#e6d3b0"} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M7 19.5 H21" stroke={dark ? "#0e1b2f" : "#e6d3b0"} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span className="font-lp-serif text-[19px] font-semibold tracking-[-0.01em]">TradeBridge</span>
    </Link>
  );
}

function SectionLabel({ children, dark }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <p className={`flex items-center gap-3 text-[12px] font-semibold tracking-[0.18em] ${dark ? "text-lp-gold-soft" : "text-lp-gold-ink"}`}>
      <span className={`h-px w-8 ${dark ? "bg-lp-gold-soft/60" : "bg-lp-gold"}`} aria-hidden />{children}
    </p>
  );
}
