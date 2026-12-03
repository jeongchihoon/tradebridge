"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { ErrorState, LoadingRows } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { MeetingRequestDialog } from "@/features/meetings/request-dialog";
import { BrandProfileCard, ProductTile } from "./profile-cards";
import { ReasonList } from "./buyer-explorer";
import { SavePartnerButton } from "./save-button";

/** A Korean brand as a buyer sees it: profile, why it fits, and its real public products. */
export function BrandDetailView({ id }: { id: string }) {
  const tx = useTx();
  const { actor } = useSession();
  const company = useOp("companies.get", { id });
  const products = useOp("products.list", { companyId: id });
  const matches = useOp("matches.companies", undefined, { enabled: actor?.role === "BUYER" });
  if (company.isLoading) return <LoadingRows rows={6} />;
  if (!company.data) return <ErrorState error={company.error} onRetry={() => company.refetch()} />;
  const c = company.data;
  const list = (products.data ?? []).filter((p) => p.isPublic);
  const reasons = (matches.data ?? []).find((m) => m.companyId === id)?.reasons ?? [];
  return (
    <div className="mx-auto max-w-[1280px]">
      <Link href="/app/discover" className="mb-4 inline-flex items-center gap-1.5 text-[14px] text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden />{tx({ ko: "브랜드 탐색", en: "Discover brands", ja: "ブランド探索" })}</Link>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-8">
          <BrandProfileCard c={c} />
          <section>
            <h2 className="mb-4 text-[19px] font-semibold">{tx({ ko: `제품 ${list.length}개`, en: `${list.length} products`, ja: `製品 ${list.length}件` })}</h2>
            {products.isLoading ? <LoadingRows rows={3} /> : list.length ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" data-testid="brand-products">{list.map((p) => <Link key={p.id} href={`/app/marketplace/${p.id}`} className="block rounded-2xl focus-visible:outline-2"><ProductTile p={p} brandLogo={c.logoUrl} /></Link>)}</div>
            ) : <p className="rounded-xl border bg-card p-6 text-[15px] text-muted-foreground">{tx({ ko: "아직 공개한 제품이 없습니다.", en: "No public products yet.", ja: "公開製品はまだありません。" })}</p>}
          </section>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="rounded-2xl border bg-card p-5">
            <p className="text-[15px] font-semibold">{c.brandName}</p>
            <p className="mt-1 text-[14px] text-muted-foreground">{tx({ ko: "관심이 있다면 저장하거나 첫 미팅을 요청하세요.", en: "Interested? Save the brand or request a first meeting.", ja: "保存するか、最初の商談をリクエストしてください。" })}</p>
            <div className="mt-4 flex flex-col gap-2">
              {actor?.role === "BUYER" && actor.buyerId && <MeetingRequestDialog companyId={c.id} buyerId={actor.buyerId} counterpartName={c.brandName} trigger={<Button variant="obsidian" size="lg" className="w-full">{tx({ ko: "미팅 요청", en: "Request a meeting", ja: "商談をリクエスト" })}</Button>} />}
              <SavePartnerButton kind="COMPANY" targetId={c.id} name={c.brandName} size="default" />
            </div>
          </div>
          {reasons.length > 0 && (
            <div className="rounded-2xl border bg-card p-5">
              <p className="mb-3 text-[15px] font-semibold">{tx({ ko: "내 소싱 조건과 비교", en: "Against your sourcing preferences", ja: "仕入れ条件との比較" })}</p>
              <ReasonList reasons={reasons} limit={8} />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
