"use client";
/** Partners the user saved: buyers (for brands) or brands (for buyers). Private to the user. */
import Link from "next/link";
import { Heart } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, countryName } from "@/config/catalog";
import { MeetingRequestDialog } from "@/features/meetings/request-dialog";
import { SavePartnerButton } from "./save-button";
import { PartnerCard } from "./partner-card";

export function SavedPartnersView() {
  const tx = useTx();
  const { actor } = useSession();
  const exporter = actor?.role === "EXPORTER";
  const saved = useOp("saved.list");
  const buyers = useOp("buyers.list", undefined, { enabled: exporter });
  const companies = useOp("companies.list", undefined, { enabled: !exporter });
  const loc = tx({ ko: "ko", en: "en", ja: "ja" });
  const loading = saved.isLoading || (exporter ? buyers.isLoading : companies.isLoading);
  const rows = (saved.data ?? []).filter((s) => s.kind === (exporter ? "BUYER" : "COMPANY"));
  const title = exporter ? tx({ ko: "저장한 바이어", en: "Saved buyers", ja: "保存したバイヤー" }) : tx({ ko: "저장한 브랜드", en: "Saved brands", ja: "保存したブランド" });

  return (
    <div>
      <PageHeader title={title} actions={!exporter ? <Button variant="outline" asChild><Link href="/app/favorites"><Heart />{tx({ ko: "관심 제품", en: "Saved products", ja: "お気に入り製品" })}</Link></Button> : undefined} />
      {loading ? <LoadingRows rows={4} /> : saved.error ? <ErrorState error={saved.error} onRetry={() => saved.refetch()} /> : !rows.length ? (
        <EmptyState title={tx({ ko: "저장한 상대가 없습니다", en: "Nothing saved yet", ja: "保存した相手はいません" })}
          description={exporter ? tx({ ko: "바이어 탐색에서 '저장'을 누르면 여기에 모입니다.", en: "Press 'Save' in Discover buyers to keep them here.", ja: "バイヤー探索で「保存」を押すとここに集まります。" }) : tx({ ko: "브랜드 탐색에서 '저장'을 누르면 여기에 모입니다.", en: "Press 'Save' in Discover brands to keep them here.", ja: "ブランド探索で「保存」を押すとここに集まります。" })}
          action={<Button asChild><Link href={exporter ? "/app/buyers" : "/app/discover"}>{exporter ? tx({ ko: "바이어 탐색", en: "Discover buyers", ja: "バイヤー探索" }) : tx({ ko: "브랜드 탐색", en: "Discover brands", ja: "ブランド探索" })}</Link></Button>} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2" data-testid="saved-list">
          {rows.map((s) => {
            if (exporter) {
              const b = buyers.data?.find((x) => x.id === s.targetId);
              if (!b) return null;
              return <PartnerCard key={s.id} name={b.companyName} meta={`${countryName(b.country, loc)} · ${tx(BUYER_TYPE_LABELS[b.buyerType])}`} tags={b.preferredCategories.map((c) => tx(CATEGORY_LABELS[c]))} href={`/app/buyers/${b.id}`}
                actions={<><SavePartnerButton kind="BUYER" targetId={b.id} name={b.companyName} />{b.acceptingMeetings && actor?.companyId && <MeetingRequestDialog companyId={actor.companyId} buyerId={b.id} counterpartName={b.companyName} trigger={<Button size="sm">{tx({ ko: "미팅 요청", en: "Request meeting", ja: "商談をリクエスト" })}</Button>} />}</>} />;
            }
            const c = companies.data?.find((x) => x.id === s.targetId);
            if (!c) return null;
            return <PartnerCard key={s.id} name={c.brandName} meta={c.nameEn} tags={c.productCategories.map((k) => tx(CATEGORY_LABELS[k]))}
              actions={<><SavePartnerButton kind="COMPANY" targetId={c.id} name={c.brandName} />{actor?.buyerId && <MeetingRequestDialog companyId={c.id} buyerId={actor.buyerId} counterpartName={c.brandName} trigger={<Button size="sm">{tx({ ko: "미팅 요청", en: "Request meeting", ja: "商談をリクエスト" })}</Button>} />}</>} />;
          })}
        </ul>
      )}
    </div>
  );
}
