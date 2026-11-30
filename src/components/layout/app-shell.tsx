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
import { NAV } from "./nav";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { actor, ready, config } = useSession();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => { if (ready && !actor) router.replace("/login"); }, [ready, actor, router]);

  if (!ready || !actor) {
    return (
      <div className="min-h-dvh">
        <ModeBanner />
        <div className="p-8"><Skeleton className="h-8 w-48" /><Skeleton className="mt-4 h-64 w-full" /></div>
      </div>
    );
  }
  return (
    <div className="min-h-dvh">
      <ModeBanner />
      <div className="flex">
        <aside className={cn("fixed inset-y-0 left-0 z-40 w-64 shrink-0 border-r bg-card transition-transform md:sticky md:top-0 md:h-dvh md:translate-x-0", open ? "translate-x-0" : "-translate-x-full")} aria-label="Primary">
          <Sidebar onClose={() => setOpen(false)} />
        </aside>
        {open && <div className="fixed inset-0 z-30 bg-slate-900/30 md:hidden" onClick={() => setOpen(false)} aria-hidden />}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-card/95 px-3 backdrop-blur md:px-6">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></Button>
            <GlobalSearch />
            <div className="ml-auto flex items-center gap-2">
              {config.mode === "demo" && <Badge tone="demo" className="hidden sm:inline-flex">DEMO</Badge>}
              <LocaleSwitch className="hidden sm:inline-flex" />
              <NotificationBell />
              <ProfileMenu />
            </div>
          </header>
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8">{children}</main>
        </div>
      </div>
    </div>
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
      <div className="flex h-14 items-center justify-between border-b px-4">
        <BrandMark href="/app" />
        <Button variant="ghost" size="icon" className="md:hidden" onClick={onClose} aria-label="Close menu"><X /></Button>
      </div>
      <nav className="flex-1 overflow-y-auto p-3">
        {groups.map((g) => (
          <div key={g.key} className="mb-4">
            <p className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{t(g.key)}</p>
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const active = item.href === "/app/admin" ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <li key={item.href}>
                    <Link href={item.href} onClick={onClose} aria-current={active ? "page" : undefined} className={cn("flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm", active ? "bg-primary-soft font-medium text-primary" : "text-foreground/80 hover:bg-muted")}>
                      <item.icon className="size-4" aria-hidden />{t(item.key)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t p-3 text-xs text-muted-foreground">
        <p className="font-medium text-foreground">{actor!.name}</p>
        <p>{tr(actor!.role)}</p>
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
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input aria-label={t("searchPlaceholder")} placeholder={t("searchPlaceholder")} className="pl-8" value={q} onChange={(e) => setQ(e.target.value)} />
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
        <p className="px-2 py-1 text-[11px] text-muted-foreground">{tx({ ko: `표시 시간대: ${a.timezone}`, en: `Time zone: ${a.timezone}` })}</p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
