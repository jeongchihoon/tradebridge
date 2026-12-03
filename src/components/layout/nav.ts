import type { LucideIcon } from "lucide-react";
import { Bookmark, Compass, Download, ShieldCheck, BarChart3, BookOpenText, Building2, CalendarDays, CheckCircle2, Gift, Handshake, LayoutDashboard, MessagesSquare, Package, PlugZap, ScrollText, Settings2, SlidersHorizontal, Store, UserRound, Wand2 } from "lucide-react";
import type { Role } from "@/types/domain";

export interface NavItem { href: string; key: string; icon: LucideIcon; /** Other paths that belong to this menu item (highlighted as active). */ also?: string[] }
export interface NavGroup { key: string; items: NavItem[]; /** Show the group name above its items. */ label?: boolean }

export const NAV: Record<Role, NavGroup[]> = {
  EXPORTER: [
    { key: "workspace", items: [{ href: "/app/dashboard", key: "dashboard", icon: LayoutDashboard }] },
    { key: "grow", label: true, items: [
      { href: "/app/buyers", key: "discoverBuyers", icon: Compass },
      { href: "/app/saved", key: "savedBuyers", icon: Bookmark },
      { href: "/app/deals", key: "matchManagement", icon: Handshake },
      { href: "/app/messages", key: "messages", icon: MessagesSquare },
      { href: "/app/meetings", key: "meetingsShort", icon: CalendarDays },
    ] },
    { key: "manage", label: true, items: [
      { href: "/app/products", key: "productManagement", icon: Package },
      { href: "/app/company", key: "companyProfile", icon: Building2 },
      { href: "/app/preferences", key: "matchConditions", icon: SlidersHorizontal },
    ] },
    { key: "support", items: [{ href: "/app/settings", key: "accountSettings", icon: Settings2, also: ["/app/help"] }] },
  ],
  BUYER: [
    { key: "workspace", items: [{ href: "/app/dashboard", key: "dashboard", icon: LayoutDashboard, also: ["/app/rewards"] }] },
    { key: "grow", label: true, items: [
      { href: "/app/discover", key: "discoverBrands", icon: Compass, also: ["/app/marketplace", "/app/companies"] },
      { href: "/app/saved", key: "savedBrands", icon: Bookmark, also: ["/app/favorites"] },
      { href: "/app/deals", key: "matches", icon: Handshake },
      { href: "/app/messages", key: "messages", icon: MessagesSquare },
      { href: "/app/meetings", key: "meetingsShort", icon: CalendarDays },
    ] },
    { key: "manage", label: true, items: [
      { href: "/app/profile", key: "companyProfile", icon: UserRound },
      { href: "/app/distribution", key: "distributionProfile", icon: Store },
      { href: "/app/sourcing", key: "sourcingPreferences", icon: SlidersHorizontal },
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
