"use client";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarClock, Check, Languages, ShieldCheck } from "lucide-react";
import { useSession } from "@/components/providers/app-providers";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";
import { DEMO_PERSONAS } from "@/lib/demo/seed";

/**
 * Buyer-only demo page (/for-buyers, DEMO site only), sent to overseas buyers with the business proposal.
 * English only and buyer side only (user decisions 2026-12-06): the button opens the demo as a fictional buyer
 * with the brand side and role switching hidden. No photos here: every photo is used once on the site, so the
 * page draws an example screen with app tokens instead. Only features that exist in the demo are described.
 */
export function BuyerTrialPage() {
  const s = useSession();
  const router = useRouter();
  const start = () => {
    // Every visit starts from fresh demo data, so requests have not expired or been answered by an earlier visit.
    s.resetDemo?.();
    s.loginDemo?.(DEMO_PERSONAS.buyer, { scope: "buyer" });
    router.push("/app");
    router.refresh();
  };
  const cta = (testId: string, size: "sm" | "xl") => (
    <Button size={size} className={size === "xl" ? "px-7 text-[16px]" : undefined} onClick={start} disabled={!s.loginDemo} data-testid={testId}>
      Try the buyer demo<ArrowRight />
    </Button>
  );

  return (
    <div className="bg-card text-foreground">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2">Skip to content</a>
      <header className="on-dark surface-charcoal-soft sticky top-0 z-30 border-b">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-6 px-5 lg:px-8">
          <BrandMark href="/for-buyers" />
          <div className="ml-auto">{cta("buyer-trial-start-header", "sm")}</div>
        </div>
      </header>

      <main id="main">
        <section className="on-dark surface-charcoal-hero" aria-labelledby="bt-title">
          <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-12 px-5 pb-16 pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:px-8 lg:pb-24 lg:pt-24">
            <div>
              <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-porcelain-250">For overseas buyers</p>
              <h1 id="bt-title" className="mt-6 text-[40px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[52px] xl:text-[60px]">Meet Korean beauty brands in your language</h1>
              <p className="mt-7 max-w-[34rem] text-[17px] leading-[1.7] text-muted-foreground sm:text-[18px]">
                Brands that fit your products and markets ask to meet. You choose the requests you want and talk on video with interpreted captions.
              </p>
              <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3">
                {cta("buyer-trial-start", "xl")}
                <p className="text-[15px] text-muted-foreground">No sign-up. Fictional companies and data.</p>
              </div>
              <dl className="mt-14 grid max-w-[34rem] grid-cols-3 gap-6 border-t pt-6 text-[14px]">
                <Fact icon={ShieldCheck} term="Reviewed brands" />
                <Fact icon={CalendarClock} term="Your time zone" />
                <Fact icon={Languages} term="Interpreted captions" />
              </dl>
            </div>
            <div className="flex justify-center lg:justify-end"><RequestsExample /></div>
          </div>
        </section>

        <section className="bg-background" aria-labelledby="bt-steps">
          <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-12 px-5 py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20 lg:px-8 lg:py-24">
            <div>
              <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-primary">In the demo</p>
              <h2 id="bt-steps" className="mt-3 text-[32px] font-heading-editorial leading-tight tracking-[-0.01em] text-obsidian lg:text-[40px]">What you can try</h2>
              <p className="mt-5 max-w-[28rem] text-[17px] leading-relaxed text-muted-foreground">You enter as Maple Glow Distribution, a fictional distributor in Canada.</p>
            </div>
            <ol className="grid gap-8">
              <Step n="01" title="Review meeting requests" body="See which brands asked to meet, with their products and proposed times." />
              <Step n="02" title="Find and check brands" body="Browse brands by product, then open a brand's profile, company check and products." />
              <Step n="03" title="Answer in your time zone" body="Accept a proposed time, suggest another, or decline with a short reason." />
              <Step n="04" title="Join the video meeting" body="See how interpreted captions work in the meeting room. In the demo, the other side is simulated." />
              <Step n="05" title="Follow up after the call" body="Read the meeting notes and keep quotes and samples in one place." />
            </ol>
          </div>
        </section>

        <section className="border-t" aria-labelledby="bt-about">
          <div className="mx-auto flex max-w-[1280px] flex-col items-start gap-6 px-5 py-16 lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <div className="max-w-[44rem]">
              <h2 id="bt-about" className="text-[22px] font-semibold tracking-[-0.01em] text-obsidian">About this demo</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">TradeBridge is preparing for launch. All companies, buyers and products in the demo are fictional, and video, AI interpretation and email are not connected.</p>
            </div>
            {cta("buyer-trial-start-bottom", "xl")}
          </div>
        </section>
      </main>
    </div>
  );
}

function Fact({ icon: Icon, term }: { icon: React.ComponentType<{ className?: string }>; term: string }) {
  return <div><Icon className="size-5 text-foreground" aria-hidden /><dt className="mt-2 font-medium leading-snug text-foreground">{term}</dt></div>;
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <li className="grid grid-cols-[44px_1fr] gap-4 border-b pb-8 last:border-b-0 last:pb-0">
      <span className="pt-0.5 text-[14px] font-semibold tabular-nums text-primary">{n}</span>
      <div><p className="text-[18px] font-semibold">{title}</p><p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{body}</p></div>
    </li>
  );
}

/** Example of the buyer's request list, drawn with app tokens (fictional brands, no photos). */
function RequestsExample() {
  const rows = [
    { brand: "IROUN", product: "Melting Cleansing Balm", when: "Thu 10:00 AM" },
    { brand: "DANJEONG MEN", product: "All-in-one Fluid", when: "Fri 9:30 AM" },
    { brand: "SEORIDAM", product: "Ginseng First Essence", when: "Mon 4:00 PM" },
  ];
  return (
    <div className="on-light w-full max-w-[500px] overflow-hidden rounded-[18px] bg-card text-[14px] text-foreground shadow-photo ring-1 ring-[var(--ceramic-border)]" aria-label="Example screen: meeting requests">
      <div className="flex items-center justify-between px-6 pb-3 pt-5">
        <p className="text-[16px] font-semibold">Meeting requests</p>
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-[12.5px] font-medium tabular-nums text-muted-foreground">3 new</span>
      </div>
      <ul className="border-t">
        {rows.map((r) => (
          <li key={r.brand} className="flex items-center gap-3.5 border-b px-6 py-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-primary text-[17px] font-semibold text-primary-foreground" aria-hidden>{r.brand[0]}</span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{r.brand}</p>
              <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{r.product} · <time className="tabular-nums">{r.when}</time></p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-[8px] border px-2.5 py-1 text-[12.5px] font-medium"><Check className="size-3.5" aria-hidden />Accept</span>
          </li>
        ))}
      </ul>
      <p className="px-6 py-2.5 text-[12px] text-subtle-foreground">Example screen · fictional data · times in your time zone</p>
    </div>
  );
}
