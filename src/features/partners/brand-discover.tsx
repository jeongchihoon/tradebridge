"use client";

import Link from "next/link";
import { Package } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { BrandExplorer } from "./brand-explorer";

/** Buyer side: discover Korean brands through their real listed products. */
export function BrandDiscoverView() {
  const tx = useTx();
  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader title={tx({ ko: "브랜드 탐색", en: "Discover brands", ja: "ブランド探索" })} actions={<Button variant="outline" asChild><Link href="/app/marketplace"><Package />{tx({ ko: "제품으로 보기", en: "Browse products", ja: "製品で見る" })}</Link></Button>} />
      <BrandExplorer />
    </div>
  );
}
