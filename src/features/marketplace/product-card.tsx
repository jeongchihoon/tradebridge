"use client";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useMutate, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { DemoBadge, ProductImage, useFmt } from "@/components/shared";
import { CATEGORY_LABELS } from "@/config/catalog";
import { MeetingRequestDialog } from "@/features/meetings/request-dialog";
import type { Product } from "@/types/domain";
import { cn } from "@/lib/utils";

export function ProductCard({ p, favorited }: { p: Product; favorited: boolean }) {
  const tx = useTx();
  const f = useFmt();
  const { actor } = useSession();
  const fav = useMutate("favorites.toggle");
  return (
    <Card className="flex flex-col overflow-hidden" data-testid="product-card">
      <Link href={`/app/marketplace/${p.id}`} className="relative block">
        <ProductImage src={p.images[0]?.url} alt={p.nameEn} className="aspect-[4/3] w-full" />
        <span className="absolute left-2 top-2"><DemoBadge show={p.isDemo} /></span>
      </Link>
      <div className="flex flex-1 flex-col p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs text-muted-foreground">{p.brand} · {tx(CATEGORY_LABELS[p.category])}</p>
            <Link href={`/app/marketplace/${p.id}`} className="line-clamp-2 font-medium [text-wrap:balance] hover:underline">{p.nameEn}</Link>
          </div>
          {actor?.role === "BUYER" && (
            <button type="button" onClick={() => fav.mutate({ productId: p.id })} aria-pressed={favorited} aria-label={tx({ ko: "관심 제품 저장", en: "Save product" })} className="rounded p-1 hover:bg-muted">
              <Heart className={cn("size-4", favorited ? "fill-danger text-danger" : "text-muted-foreground")} />
            </button>
          )}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-x-2 text-xs">
          <span className="text-muted-foreground">{tx({ ko: "공급가", en: "Price" })}</span><span className="text-right font-medium tabular-nums">{p.unitPrice != null ? f.money(p.unitPrice, p.currency) : tx({ ko: "협의 필요", en: "On request" })}</span>
          <span className="text-muted-foreground">MOQ</span><span className="text-right tabular-nums">{f.num(p.moq)}</span>
          {p.trialSupply && <><span className="text-muted-foreground">{tx({ ko: "소량 시험 주문", en: "Small trial order", ja: "少量試験注文" })}</span><span className="text-right">{p.trialSupply === "AVAILABLE" ? p.trialMinimum ? tx({ ko: `${f.num(p.trialMinimum)}개부터`, en: `From ${f.num(p.trialMinimum)}`, ja: `${f.num(p.trialMinimum)}個から` }) : tx({ ko: "가능", en: "Available" }) : p.trialSupply === "NEGOTIABLE" ? tx({ ko: "수량 협의", en: "Negotiable" }) : tx({ ko: "불가", en: "Unavailable" })}</span></>}
        </div>
        <p className="mt-2 line-clamp-1 text-xs text-muted-foreground">{p.keyIngredients.join(" · ")}</p>
        <div className="mt-2 flex flex-wrap gap-1">{p.certifications.slice(0, 3).map((c) => <Badge key={c} tone="outline">{c}</Badge>)}</div>
        {actor?.role === "BUYER" && (
          <div className="mt-auto pt-3">
            <MeetingRequestDialog companyId={p.companyId} buyerId={actor.buyerId!} counterpartName={p.brand} defaultProductIds={[p.id]} trigger={<Button size="sm" variant="outline" className="w-full">{tx({ ko: "미팅 요청", en: "Request meeting" })}</Button>} />
          </div>
        )}
      </div>
    </Card>
  );
}
