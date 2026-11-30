import type { LucideIcon } from "lucide-react";
import { ShieldCheck, BarChart3, BookOpenText, CircleHelp, Building2, CalendarDays, CheckCircle2, Gift, Handshake, Heart, LayoutDashboard, Package, PlugZap, ScrollText, Search, Settings2, Store, UserRound, Wand2 } from "lucide-react";
import type { Role } from "@/types/domain";

export interface NavItem { href: string; key: string; icon: LucideIcon }
export interface NavGroup { key: string; items: NavItem[] }

export const NAV: Record<Role, NavGroup[]> = {
  EXPORTER: [
    { key: "workspace", items: [
      { href: "/app/dashboard", key: "dashboard", icon: LayoutDashboard },
      { href: "/app/company", key: "company", icon: Building2 },
      { href: "/app/products", key: "products", icon: Package },
      { href: "/app/buyers", key: "buyers", icon: Search },
      { href: "/app/meetings", key: "meetings", icon: CalendarDays },
      { href: "/app/deals", key: "deals", icon: Handshake },
    ] },
    { key: "support", items: [{ href: "/app/help", key: "help", icon: CircleHelp }] },
  ],
  BUYER: [
    { key: "workspace", items: [
      { href: "/app/dashboard", key: "dashboard", icon: LayoutDashboard },
      { href: "/app/marketplace", key: "marketplace", icon: Store },
      { href: "/app/favorites", key: "favorites", icon: Heart },
      { href: "/app/meetings", key: "meetings", icon: CalendarDays },
      { href: "/app/deals", key: "deals", icon: Handshake },
      { href: "/app/rewards", key: "rewards", icon: Gift },
      { href: "/app/profile", key: "profile", icon: UserRound },
    ] },
    { key: "support", items: [{ href: "/app/help", key: "help", icon: CircleHelp }] },
  ],
  ADMIN: [
    { key: "operations", items: [
      { href: "/app/admin", key: "admin", icon: BarChart3 },
      { href: "/app/admin/approvals", key: "approvals", icon: CheckCircle2 },
      { href: "/app/admin/verifications", key: "verifications", icon: ShieldCheck },
      { href: "/app/admin/matches", key: "adminMatches", icon: Wand2 },
      { href: "/app/admin/meetings", key: "adminMeetings", icon: CalendarDays },
      { href: "/app/deals", key: "deals", icon: Handshake },
      { href: "/app/admin/rewards", key: "adminRewards", icon: Gift },
      { href: "/app/admin/glossary", key: "glossary", icon: BookOpenText },
      { href: "/app/admin/settings", key: "settings", icon: Settings2 },
      { href: "/app/admin/integrations", key: "integrations", icon: PlugZap },
      { href: "/app/admin/audit", key: "audit", icon: ScrollText },
    ] },
  ],
};

export const ROLE_HOME: Record<Role, string> = { EXPORTER: "/app/dashboard", BUYER: "/app/dashboard", ADMIN: "/app/admin" };
