"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bell, ChevronDown, LogOut, Menu, RotateCcw, Search, Repeat, X } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/overlay";
import { Avatar, Badge, Input, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand-mark";
import { LocaleSwitch } from "./locale-switch";
import { ModeBanner } from "./mode-banner";
import { NAV, ROLE_HOME } from "./nav";
import { HelpProvider } from "@/features/help/help-panel";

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
          <header className="on-dark surface-graphite-soft flex h-16 items-center justify-between border-b px-4 md:px-10">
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
        <aside className={cn("on-dark surface-graphite-soft fixed inset-y-0 left-0 z-40 w-60 shrink-0 border-r transition-transform md:sticky md:top-0 md:h-dvh md:translate-x-0", open ? "translate-x-0" : "-translate-x-full")} aria-label="Primary">
          <Sidebar onClose={() => setOpen(false)} />
        </aside>
        {open && <div className="fixed inset-0 z-30 bg-black/25 md:hidden" onClick={() => setOpen(false)} aria-hidden />}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-card/90 px-3 backdrop-blur md:px-6">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></Button>
            <GlobalSearch />
            <div className="ml-auto flex items-center gap-2">
              {config.mode === "demo" && <Badge tone="demo" className="hidden sm:inline-flex" data-demo-mark>DEMO</Badge>}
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
  return (
    <form role="search" className="relative w-full max-w-md" onSubmit={(e) => { e.preventDefault(); if (q.trim()) router.push(`/app/search?q=${encodeURIComponent(q.trim())}`); }}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input aria-label={t("searchPlaceholder")} placeholder={t("searchPlaceholder")} className="rounded-full border-transparent bg-muted pl-10 focus:border-input focus:bg-card" value={q} onChange={(e) => setQ(e.target.value)} />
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
        {s.config.mode === "demo" && (
          <>
            <DropdownMenuItem onSelect={() => { router.push("/login"); }}><Repeat />{t("switchRole")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => { if (window.confirm(t("resetConfirm"))) { s.resetDemo?.(); router.push("/login"); } }} data-testid="reset-demo"><RotateCcw />{t("resetDemo")}</DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem onSelect={async () => { await s.logout(); router.push("/"); }}><LogOut />{t("logout")}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <p className="px-2 py-1 text-[11px] text-muted-foreground">{tx({ ko: `표시 시간대: ${a.timezone}`, en: `Time zone: ${a.timezone}`, ja: `タイムゾーン：${a.timezone}` })}</p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
