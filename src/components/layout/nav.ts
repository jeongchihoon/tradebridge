import type { LucideIcon } from "lucide-react";
import { Download, ShieldCheck, BarChart3, BookOpenText, Building2, CalendarDays, CheckCircle2, Gift, Handshake, Heart, LayoutDashboard, PlugZap, ScrollText, Settings2, Store, UserRound, Wand2 } from "lucide-react";
import type { Role } from "@/types/domain";

export interface NavItem { href: string; key: string; icon: LucideIcon; /** Other paths that belong to this menu item (highlighted as active). */ also?: string[] }
export interface NavGroup { key: string; items: NavItem[] }

export const NAV: Record<Role, NavGroup[]> = {
  // Exporters want it done for them: three places only. Products, buyer search and deals stay reachable
  // from Home and the "Our company" tabs (pages and routes are unchanged).
  EXPORTER: [
    { key: "workspace", items: [
      { href: "/app/dashboard", key: "dashboard", icon: LayoutDashboard, also: ["/app/buyers", "/app/deals"] },
      { href: "/app/meetings", key: "meetings", icon: CalendarDays },
      { href: "/app/company", key: "ourCompany", icon: Building2, also: ["/app/products"] },
    ] },
    { key: "support", items: [{ href: "/app/settings", key: "accountSettings", icon: Settings2, also: ["/app/help"] }] },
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
    { key: "support", items: [{ href: "/app/settings", key: "accountSettings", icon: Settings2, also: ["/app/help"] }] },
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
      { href: "/app/admin/export", key: "dataExport", icon: Download },
    ] },
  ],
};

export const ROLE_HOME: Record<Role, string> = { EXPORTER: "/app/dashboard", BUYER: "/app/dashboard", ADMIN: "/app/admin" };
