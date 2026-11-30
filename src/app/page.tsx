import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight, CalendarCheck, FileCheck2, Languages, Network, ShieldCheck, Users, Workflow } from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { Button } from "@/components/ui/button";
import { brand } from "@/config/brand";

export default async function Landing() {
  const t = await getTranslations("landing");
  const ta = await getTranslations("auth");
  const steps = [1, 2, 3, 4, 5] as const;
  const stepIcons = [FileCheck2, Network, CalendarCheck, Languages, Workflow];
  const features = [
    { icon: Users, title: t("f1t"), body: t("f1d") },
    { icon: Languages, title: t("f2t"), body: t("f2d") },
    { icon: Workflow, title: t("f3t"), body: t("f3d") },
  ];
  const faqs = [1, 2, 3, 4, 5] as const;
  return (
    <div className="bg-card">
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
          <BrandMark />
          <nav className="flex items-center gap-2">
            <LocaleSwitch />
            <Button variant="ghost" size="sm" asChild><Link href="/login">{ta("login")}</Link></Button>
            <Button size="sm" className="hidden sm:inline-flex" asChild><Link href="/signup">{ta("signup")}</Link></Button>
          </nav>
        </div>
      </header>

      <section className="border-b bg-gradient-to-b from-primary-soft/60 to-card">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-[1.2fr_1fr] md:py-24">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-primary">
              <ShieldCheck className="size-3.5" aria-hidden />{t("eyebrow")}
            </p>
            <h1 className="whitespace-pre-line text-3xl font-bold leading-tight tracking-tight md:text-5xl">{t("title")}</h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">{t("subtitle")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" asChild><Link href="/signup?role=EXPORTER">{t("ctaExporter")}<ArrowRight /></Link></Button>
              <Button size="lg" variant="outline" asChild><Link href="/signup?role=BUYER">{t("ctaBuyer")}</Link></Button>
              <Button size="lg" variant="ghost" asChild><Link href="/login">{t("ctaDemo")}</Link></Button>
            </div>
            <p className="mt-6 text-xs text-muted-foreground">{t("noClaims")}</p>
          </div>
          <HeroPreview />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16" aria-labelledby="how">
        <h2 id="how" className="text-2xl font-semibold tracking-tight">{t("howTitle")}</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-5">
          {steps.map((n, i) => {
            const Icon = stepIcons[i];
            return (
              <li key={n} className="rounded-lg border p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-primary"><Icon className="size-4" aria-hidden />0{n}</div>
                <p className="mt-3 font-medium">{t(`how${n}`)}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t(`how${n}d`)}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="border-y bg-background">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 md:grid-cols-3">
          {features.map((f) => (
            <article key={f.title} className="rounded-lg border bg-card p-6">
              <f.icon className="size-6 text-primary" aria-hidden />
              <h3 className="mt-4 text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-16" aria-labelledby="faq">
        <h2 id="faq" className="text-2xl font-semibold tracking-tight">{t("faqTitle")}</h2>
        <div className="mt-6 divide-y rounded-lg border">
          {faqs.map((n) => (
            <details key={n} className="group p-4 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer items-center justify-between font-medium">
                {t(`q${n}`)}<span className="text-muted-foreground group-open:rotate-45 transition-transform" aria-hidden>+</span>
              </summary>
              <p className="mt-2 text-sm text-muted-foreground">{t(`a${n}`)}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="border-t bg-background">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <BrandMark />
          <p>{t("footer")}</p>
          <p>{brand.supportEmail}</p>
        </div>
      </footer>
    </div>
  );
}

/** Static illustration of the interpreted meeting UI (no data, no claims). */
function HeroPreview() {
  return (
    <div aria-hidden className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="grid grid-cols-2 gap-2">
        <div className="flex aspect-video items-end rounded-md bg-slate-800 p-2 text-[10px] text-white/80">KR · Exporter</div>
        <div className="flex aspect-video items-end rounded-md bg-slate-700 p-2 text-[10px] text-white/80">EN · Buyer</div>
      </div>
      <div className="mt-3 space-y-2 text-xs">
        <div className="rounded-md bg-muted p-2"><p className="text-muted-foreground">최소 주문 수량은 1,500개입니다.</p><p className="font-medium">The minimum order quantity is 15,000 units.</p></div>
        <div className="rounded-md border border-danger/30 bg-danger-soft p-2 text-danger">MOQ 1,500 ↔ 15,000 — re-confirm</div>
        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <div className="rounded border p-1.5">MOQ <b>1,500</b></div>
          <div className="rounded border p-1.5">FOB <b>Busan</b></div>
          <div className="rounded border p-1.5">USD <b>3.20</b></div>
        </div>
      </div>
    </div>
  );
}
