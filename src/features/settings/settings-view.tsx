"use client";
/**
 * Settings: the one place for how-to material (kept off the working screens) and account basics.
 * How-to is visual first: short silent clips that play on their own like GIFs; text steps only on tap.
 */
import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, LogOut, MessageCircleQuestion, PlayCircle } from "lucide-react";
import { useSession, useTx } from "@/components/providers/app-providers";
import { Avatar, Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { useHelp } from "@/features/help/help-panel";
import { guidesFor, pick, type Guide } from "@/features/help/guides";
import { cn } from "@/lib/utils";

type Tab = "help" | "account";

export function SettingsView() {
  const tx = useTx();
  const params = useSearchParams();
  const router = useRouter();
  const tab: Tab = params.get("tab") === "account" ? "account" : "help";
  const setTab = (t: Tab) => router.replace(t === "help" ? "/app/settings" : "/app/settings?tab=account");
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={tx({ ko: "설정", en: "Settings", ja: "設定" })} />
      <div role="tablist" className="mb-6 inline-flex rounded-lg bg-muted p-1">
        {([["help", tx({ ko: "사용법", en: "How to", ja: "使い方" })], ["account", tx({ ko: "계정", en: "Account", ja: "アカウント" })]] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={cn("h-9 rounded-md px-4 text-sm font-medium", tab === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{label}</button>
        ))}
      </div>
      {tab === "help" ? <HowTo /> : <Account />}
    </div>
  );
}

function HowTo() {
  const tx = useTx();
  const locale = useLocale();
  const { actor } = useSession();
  const help = useHelp();
  const guides = guidesFor(actor!.role).filter((g) => g.id !== "local-test-login");
  const clips = guides.filter((g) => g.video);
  const rest = guides.filter((g) => !g.video);
  return (
    <div className="space-y-8">
      {clips.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">{tx({ ko: "보면서 따라 하기", en: "Watch and follow", ja: "見ながら操作" })}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {clips.map((g) => <Clip key={g.id} guide={g} />)}
          </div>
        </section>
      )}
      <section className="grid gap-4 md:grid-cols-[1fr_280px]">
        <Card className="divide-y overflow-hidden">
          {rest.map((g) => (
            <Link key={g.id} href={`/app/help/${g.id}`} className="flex items-center gap-3 px-4 py-3 text-[15px] hover:bg-muted/50">
              <span className="flex-1">{pick(g.title, locale)}</span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </Link>
          ))}
        </Card>
        <Card className="flex flex-col items-start gap-3 p-5">
          <MessageCircleQuestion className="size-6 text-primary" aria-hidden />
          <p className="text-[15px] font-semibold">{tx({ ko: "막히면 물어보세요", en: "Stuck? Just ask", ja: "わからないときは質問" })}</p>
          <Button variant="outline" onClick={() => help.open({ tab: "ask" })}>{tx({ ko: "AI 도우미에게 묻기", en: "Ask the AI helper", ja: "AIアシスタントに質問" })}</Button>
        </Card>
      </section>
    </div>
  );
}

/** A silent walkthrough that loops like a GIF, captions on. Tap opens the full guide. */
function Clip({ guide }: { guide: Guide }) {
  const locale = useLocale();
  const ref = React.useRef<HTMLVideoElement>(null);
  const base = guide.video!.replace(/\.webm$/, "");
  const capLang = locale === "ko" ? "ko" : "en";
  React.useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const show = () => { for (const t of Array.from(v.textTracks)) t.mode = t.language === capLang ? "showing" : "disabled"; };
    show();
    v.textTracks.addEventListener?.("addtrack", show);
    return () => v.textTracks.removeEventListener?.("addtrack", show);
  }, [capLang]);
  return (
    <Link href={`/app/help/${guide.id}`} className="group overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md">
      <div className="relative aspect-[8/5] bg-muted">
        <video ref={ref} className="size-full object-cover" autoPlay muted loop playsInline preload="metadata" aria-label={pick(guide.title, locale)}>
          <source src={guide.video} type="video/webm" />
          <track kind="captions" src={`${base}.${capLang}.vtt`} srcLang={capLang} label={capLang} default />
        </video>
      </div>
      <div className="flex items-center gap-2 px-4 py-3">
        <PlayCircle className="size-4 text-primary" aria-hidden />
        <span className="flex-1 text-[15px] font-medium">{pick(guide.title, locale)}</span>
        <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
      </div>
    </Link>
  );
}

function Account() {
  const tx = useTx();
  const s = useSession();
  const t = useTranslations("common");
  const tr = useTranslations("roles");
  const router = useRouter();
  const a = s.actor!;
  return (
    <Card className="divide-y">
      <div className="flex items-center gap-4 p-5">
        <Avatar name={a.name} />
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">{a.name}</p>
          <p className="truncate text-sm text-muted-foreground">{a.email} · {tr(a.role)}</p>
        </div>
      </div>
      <Row label={tx({ ko: "언어", en: "Language", ja: "言語" })}><LocaleSwitch /></Row>
      <Row label={tx({ ko: "시간대", en: "Time zone", ja: "タイムゾーン" })}><span className="text-[15px]">{a.timezone}</span></Row>
      <div className="p-5">
        <Button variant="outline" onClick={async () => { await s.logout(); router.push("/"); }}><LogOut />{t("logout")}</Button>
      </div>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <span className="text-[15px] text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}
