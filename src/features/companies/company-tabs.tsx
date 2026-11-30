"use client";
/** "Our company" sub-navigation for exporters: company info and products live together. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTx } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";

export function CompanyTabs() {
  const tx = useTx();
  const path = usePathname();
  const tabs = [
    { href: "/app/company", label: tx({ ko: "회사 정보", en: "Company info" }) },
    { href: "/app/products", label: tx({ ko: "제품", en: "Products" }) },
  ];
  return (
    <nav aria-label={tx({ ko: "우리 회사", en: "Our company" })} className="mb-5 flex gap-1 border-b">
      {tabs.map((t) => {
        const active = path === t.href || path.startsWith(t.href + "/");
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined}
            className={cn("-mb-px border-b-2 px-4 py-2.5 text-[15px]", active ? "border-primary font-semibold text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
