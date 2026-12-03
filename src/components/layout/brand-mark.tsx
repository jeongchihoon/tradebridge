import Link from "next/link";
import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";

/**
 * OBSIDIAN mark: two arcs reaching toward each other with a small gap at the crown — two independent
 * companies, one connection. Drawn in currentColor, so it is black on light surfaces and white on black.
 */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("shrink-0", className)} fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="butt">
      <path d="M4.5 25.5A11.5 11.5 0 0 1 14.6 14.1" />
      <path d="M27.5 25.5A11.5 11.5 0 0 0 17.4 14.1" />
      <path d="M2.5 27.6h27" strokeWidth="1.6" opacity=".45" />
    </svg>
  );
}

export function BrandMark({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.02em]", className)} aria-label={brand.name}>
      <Mark className="size-[26px]" />
      <span>{brand.name}</span>
    </Link>
  );
}
