"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bell, Building2, ChevronDown, ExternalLink, Globe2, LogOut, Menu, Play, RotateCcw, Search, Repeat, X } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/overlay";
import { Avatar, Input, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand-mark";
import { LocaleSwitch } from "./locale-switch";
import { ModeBanner } from "./mode-banner";
import { NAV, ROLE_HOME } from "./nav";
import { HelpProvider } from "@/features/help/help-panel";
import { DEMO_PERSONAS } from "@/lib/demo/seed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { actor, ready, config } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const party = !!actor && actor.role !== "ADMIN";
  // Accounts that started the step-by-step setup and haven't finished it resume where they left off.
  const progress = useOp("onboarding.get", undefined, { enabled: ready && party });
  const onboarding = pathname === "/app/onboarding";
  // If progress can't be read, let a setup already under way finish instead of bouncing to the home screen.
  const setupOpen = progress.data ? !progress.data.completedAt : progress.errorUpdateCount > 0 && onboarding;
  const needsProfile = (actor?.role === "EXPORTER" && !actor.companyId) || (actor?.role === "BUYER" && !actor.buyerId);
  const inSetup = needsProfile || setupOpen;
  const help = pathname === "/app/help" || pathname.startsWith("/app/help/");
  // Settled after the first answer, success or error: a failed check must not keep re-mounting the setup behind a skeleton.
  const settled = !party || progress.isFetched;
  React.useEffect(() => {
    if (!ready) return;
    if (!actor) router.replace("/login");
    else if (!settled) return;
    else if (inSetup && !onboarding && !help) router.replace("/app/onboarding");
    else if (!inSetup && onboarding) router.replace(ROLE_HOME[actor.role]);
  }, [ready, actor, router, inSetup, onboarding, help, settled]);

  if (!ready || !actor || !settled) {
    return (
      <div className="min-h-dvh">
        <ModeBanner />
        <div className="p-8"><Skeleton className="h-8 w-48" /><Skeleton className="mt-4 h-64 w-full" /></div>
      </div>
    );
  }
  // The setup has its own full-width top bar (progress, save state, save and exit).
  if (inSetup && onboarding) return <HelpProvider><div className="min-h-dvh bg-background"><ModeBanner />{children}</div></HelpProvider>;
  if (inSetup || onboarding) {
    return (
      <HelpProvider>
        <div className="min-h-dvh">
          <ModeBanner />
          <header className="on-dark surface-charcoal-soft flex h-16 items-center justify-between border-b px-4 md:px-10">
            <BrandMark href="/app" />
            <div className="flex items-center gap-2"><LocaleSwitch className="hidden sm:inline-flex" /><ProfileMenu /></div>
          </header>
          <main className="mx-auto max-w-6xl px-4 pb-24 pt-8 md:px-10">
            {inSetup && (onboarding || help) ? children : <Skeleton className="mx-auto h-60 max-w-xl" />}
          </main>
        </div>
      </HelpProvider>
    );
  }
  return (
    <HelpProvider>
    <div className="min-h-dvh">
      <ModeBanner />
      <div className="flex">
        <aside className={cn("on-dark surface-charcoal-soft fixed inset-y-0 left-0 z-40 w-60 shrink-0 border-r transition-transform md:sticky md:top-0 md:h-dvh md:translate-x-0", open ? "translate-x-0" : "-translate-x-full")} aria-label="Primary">
          <Sidebar onClose={() => setOpen(false)} />
        </aside>
        {open && <div className="fixed inset-0 z-30 bg-charcoal-900/35 md:hidden" onClick={() => setOpen(false)} aria-hidden />}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-card/90 px-3 backdrop-blur md:px-6">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></Button>
            <GlobalSearch />
            <div className="ml-auto flex items-center gap-2">
              {config.mode === "demo" && <DemoMenu />}
              <LocaleSwitch className="hidden sm:inline-flex" />
              <NotificationBell />
              <ProfileMenu />
            </div>
          </header>
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-6 md:px-8">{children}</main>
        </div>
      </div>
    </div>
    </HelpProvider>
  );
}

function Sidebar({ onClose }: { onClose: () => void }) {
  const { actor } = useSession();
  const t = useTranslations("nav");
  const tr = useTranslations("roles");
  const pathname = usePathname();
  const groups = NAV[actor!.role];
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <BrandMark href="/app" />
        <Button variant="ghost" size="icon" className="md:hidden" onClick={onClose} aria-label="Close menu"><X /></Button>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-2">
        {groups.map((g, gi) => (
          <div key={g.key} className={cn(gi > 0 && "mt-4 border-t pt-4")}>
            {g.label && <p className="px-3 pb-1.5 text-xs font-semibold uppercase tracking-wide text-subtle-foreground">{t(g.key)}</p>}
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const under = (h: string) => pathname === h || pathname.startsWith(h + "/");
                const active = item.href === "/app/admin" ? pathname === item.href : under(item.href) || (item.also ?? []).some(under);
                return (
                  <li key={item.href}>
                    <Link href={item.href} onClick={onClose} aria-current={active ? "page" : undefined} className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-[15px]", active ? "bg-raised-black font-semibold text-foreground" : "text-muted-foreground hover:bg-soft-black hover:text-foreground")}>
                      <item.icon className={cn("size-[18px]", active && "text-primary")} aria-hidden />{t(item.key)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-3 border-t px-4 py-3">
        <Avatar name={actor!.name} />
        <div className="min-w-0 text-sm">
          <p className="truncate font-medium">{actor!.name}</p>
          <p className="truncate text-muted-foreground">{tr(actor!.role)}</p>
        </div>
      </div>
    </div>
  );
}

function GlobalSearch() {
  const t = useTranslations("nav");
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const { actor } = useSession();
  const placeholder = t(actor?.role === "BUYER" ? "searchPlaceholderBuyer" : "searchPlaceholder");
  return (
    <form role="search" className="relative w-full max-w-md" onSubmit={(e) => { e.preventDefault(); if (q.trim()) router.push(`/app/search?q=${encodeURIComponent(q.trim())}`); }}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input aria-label={placeholder} placeholder={placeholder} className="rounded-full border-transparent bg-muted pl-10 focus:border-input focus:bg-card" value={q} onChange={(e) => setQ(e.target.value)} />
    </form>
  );
}

function NotificationBell() {
  const t = useTranslations("nav");
  const { data } = useOp("notifications.list");
  const unread = data?.filter((n) => !n.read).length ?? 0;
  return (
    <Button variant="ghost" size="icon" asChild>
      <Link href="/app/notifications" aria-label={`${t("notifications")} (${unread})`} className="relative">
        <Bell />
        {unread > 0 && <span className="absolute right-1 top-1 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] font-semibold leading-4 text-white">{unread > 9 ? "9+" : unread}</span>}
      </Link>
    </Button>
  );
}

function ProfileMenu() {
  const s = useSession();
  const t = useTranslations("common");
  const tr = useTranslations("roles");
  const tx = useTx();
  const router = useRouter();
  const a = s.actor!;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-1.5 rounded-md p-1 hover:bg-muted" aria-label="Account menu">
        <Avatar name={a.name} />
        <ChevronDown className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>
          <span className="block text-sm font-medium text-foreground">{a.name}</span>
          <span className="block">{a.email} · {tr(a.role)}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="px-2 py-1.5 sm:hidden"><LocaleSwitch /></div>
        {s.config.mode === "demo" && s.demoScope !== "buyer" && (
          <>
            <DropdownMenuItem onSelect={() => { router.push("/login"); }}><Repeat />{t("switchRole")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => { if (window.confirm(t("resetConfirm"))) { s.resetDemo?.(); router.push("/login"); } }} data-testid="reset-demo"><RotateCcw />{t("resetDemo")}</DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem onSelect={async () => { const to = s.exitHref; await s.logout(); router.push(to); }}><LogOut />{t("logout")}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <p className="px-2 py-1 text-[11px] text-muted-foreground">{tx({ ko: `표시 시간대: ${a.timezone}`, en: `Time zone: ${a.timezone}`, ja: `タイムゾーン：${a.timezone}` })}</p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * DEMO only: the "Demo" button in the top bar. Switching roles, opening the other side in a new tab and
 * resetting the data are one click away (they used to sit only inside the account menu).
 */
function DemoMenu() {
  const s = useSession();
  const t = useTranslations("common");
  const tx = useTx();
  const router = useRouter();
  const role = s.actor?.role;
  const go = (fn: () => void) => { fn(); router.push("/app"); router.refresh(); };
  const other = role === "EXPORTER" ? "buyer" : "seller";
  // Buyer-only demo (from /for-buyers): no brand side, no role switching; starting over keeps the buyer view.
  if (s.demoScope === "buyer") return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-warning/40 bg-warning-soft px-2.5 text-[13px] font-semibold text-warning hover:bg-warning-soft/70" data-demo-mark data-testid="demo-menu">
        DEMO<span className="hidden sm:inline"> · {tx({ ko: "체험", en: "Demo", ja: "体験" })}</span><ChevronDown className="size-3.5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>{tx({ ko: "가상 데이터", en: "Fictional data", ja: "架空データ" })}</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => { if (window.confirm(t("resetConfirm"))) go(() => { s.resetDemo?.(); s.loginDemo?.(DEMO_PERSONAS.buyer, { scope: "buyer" }); }); }} data-testid="demo-menu-restart-buyer"><RotateCcw />{tx({ ko: "처음부터 다시 체험", en: "Start the demo again", ja: "最初から体験し直す" })}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push("/for-buyers")} data-testid="demo-menu-overview"><Repeat />{tx({ ko: "소개 화면으로", en: "Back to the overview", ja: "紹介ページへ" })}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-warning/40 bg-warning-soft px-2.5 text-[13px] font-semibold text-warning hover:bg-warning-soft/70" data-demo-mark data-testid="demo-menu">
        DEMO<span className="hidden sm:inline"> · {tx({ ko: "체험", en: "Demo", ja: "体験" })}</span><ChevronDown className="size-3.5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>{tx({ ko: "가상 데이터 · 모의 결제", en: "Fictional data · simulated payment", ja: "架空データ・模擬決済" })}</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => go(() => s.loginDemo?.(DEMO_PERSONAS.exporter))} data-testid="demo-menu-seller"><Building2 />{tx({ ko: "기업으로 체험(HANUL LAB)", en: "Try as a brand (HANUL LAB)", ja: "企業として体験（HANUL LAB）" })}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => go(() => s.loginDemo?.(DEMO_PERSONAS.buyer))} data-testid="demo-menu-buyer"><Globe2 />{tx({ ko: "바이어로 체험(Maple Glow)", en: "Try as a buyer (Maple Glow)", ja: "バイヤーとして体験（Maple Glow）" })}</DropdownMenuItem>
        {role !== "ADMIN" && (
          <DropdownMenuItem onSelect={() => window.open(`/login?demo=${other}`, "_blank", "noopener")} data-testid="demo-menu-other-tab">
            <ExternalLink />{role === "EXPORTER" ? tx({ ko: "바이어 화면을 새 탭으로 열기", en: "Open the buyer side in a new tab", ja: "バイヤー側を新しいタブで開く" }) : tx({ ko: "기업 화면을 새 탭으로 열기", en: "Open the brand side in a new tab", ja: "企業側を新しいタブで開く" })}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => go(() => s.loginFreshDemo?.("EXPORTER"))} data-testid="demo-menu-fresh-seller"><Play />{tx({ ko: "새 기업으로 처음부터", en: "Start over as a new brand", ja: "新しい企業として最初から" })}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => go(() => s.loginFreshDemo?.("BUYER"))} data-testid="demo-menu-fresh-buyer"><Play />{tx({ ko: "새 바이어로 처음부터", en: "Start over as a new buyer", ja: "新しいバイヤーとして最初から" })}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push("/login")}><Repeat />{tx({ ko: "체험 시작 화면", en: "Demo start screen", ja: "体験の開始画面" })}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => { if (window.confirm(t("resetConfirm"))) { s.resetDemo?.(); router.push("/login"); } }} data-testid="demo-menu-reset"><RotateCcw />{t("resetDemo")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
