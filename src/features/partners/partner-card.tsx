import Link from "next/link";
import type { MatchReason } from "@/types/domain";
import { MatchReasons } from "@/components/shared";

/** One counterpart (buyer or brand) in a discovery or saved list. No scores: reasons explain the fit. */
export function PartnerCard({ name, meta, tags = [], reasons, href, actions, testId }: { name: string; meta: string; tags?: string[]; reasons?: MatchReason[]; href?: string; actions: React.ReactNode; testId?: string }) {
  return (
    <li className="flex flex-col rounded-xl border bg-card p-5" data-testid={testId}>
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-porcelain text-base font-semibold text-obsidian" aria-hidden>{name.slice(0, 1)}</span>
        <div className="min-w-0 flex-1">
          {href ? <Link href={href} className="font-semibold hover:text-primary hover:underline">{name}</Link> : <p className="font-semibold">{name}</p>}
          <p className="text-sm text-muted-foreground">{meta}</p>
        </div>
      </div>
      {tags.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{tags.slice(0, 5).map((t) => <span key={t} className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">{t}</span>)}</div>}
      {reasons && reasons.length > 0 && <div className="mt-3"><MatchReasons reasons={reasons} limit={3} /></div>}
      <div className="mt-auto flex flex-wrap justify-end gap-2 pt-4">{actions}</div>
    </li>
  );
}
