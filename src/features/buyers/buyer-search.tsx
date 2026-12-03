"use client";

import { useSession, useTx } from "@/components/providers/app-providers";
import { PageHeader } from "@/components/shared";
import { BuyerExplorer } from "@/features/partners/buyer-explorer";

/** Brand side: find overseas buyers — AI picks with reasons, or every partner buyer. */
export function BuyerSearchView() {
  const tx = useTx();
  const { actor } = useSession();
  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader title={tx({ ko: "바이어 탐색", en: "Discover buyers", ja: "バイヤー探索" })} />
      <BuyerExplorer companyId={actor!.companyId!} />
    </div>
  );
}
