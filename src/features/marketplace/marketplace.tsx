"use client";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useOp, useTx } from "@/components/providers/app-providers";
import { Card, Input, Select } from "@/components/ui/primitives";
import { EmptyState, LoadingRows, PageHeader, SearchInput } from "@/components/shared";
import { CATEGORY_LABELS } from "@/config/catalog";
import type { ProductCategory } from "@/types/domain";
import { ProductCard } from "./product-card";
import { orderQuantityFit } from "@/features/matching/order-quantity";

export function MarketplaceView({ favoritesOnly = false }: { favoritesOnly?: boolean }) {
  const tx = useTx();
  const params = useSearchParams();
  const [q, setQ] = React.useState("");
  const [cat, setCat] = React.useState<"" | ProductCategory>("");
  const [company, setCompany] = React.useState(params.get("company") ?? "");
  const [maxPrice, setMaxPrice] = React.useState("");
  const [maxMoq, setMaxMoq] = React.useState("");
  const [cert, setCert] = React.useState("");
  const [sample, setSample] = React.useState(false);
  const [purpose, setPurpose] = React.useState<"STANDARD" | "SAMPLE" | "TRIAL">("STANDARD");
  const [sort, setSort] = React.useState<"new" | "price" | "moq">("new");
  const products = useOp("products.list", { q: q || undefined, category: cat || undefined });
  const companies = useOp("companies.list");
  const favs = useOp("favorites.list");
  const favSet = new Set((favs.data ?? []).map((f) => f.productId));
  const list = (products.data ?? [])
    .filter((p) => !favoritesOnly || favSet.has(p.id))
    .filter((p) => !company || p.companyId === company)
    .filter((p) => !maxPrice || (p.unitPrice != null && p.unitPrice <= Number(maxPrice)))
    .filter((p) => {
      if (purpose === "SAMPLE") return p.sampleAvailable;
      if (purpose === "TRIAL") return orderQuantityFit(p, { orderPurpose: "TRIAL", quantityUndecided: !maxMoq, quantity: { max: maxMoq ? Number(maxMoq) : null }, trialQuantityLimit: null }) !== "exclude";
      return !maxMoq || p.moq <= Number(maxMoq) || companies.data?.find((c) => c.id === p.companyId)?.moqNegotiable === true;
    })
    .filter((p) => !cert || p.certifications.some((c) => c.toLowerCase().includes(cert.toLowerCase())))
    .filter((p) => !sample || p.sampleAvailable)
    .sort((a, b) => sort === "price" ? (a.unitPrice ?? Infinity) - (b.unitPrice ?? Infinity) : sort === "moq" ? (purpose === "TRIAL" ? (a.trialMinimum ?? Infinity) - (b.trialMinimum ?? Infinity) : a.moq - b.moq) : b.createdAt.localeCompare(a.createdAt));
  return (
    <div>
      <PageHeader title={favoritesOnly ? tx({ ko: "관심 제품", en: "Saved products" }) : tx({ ko: "한국 브랜드 · 제품 탐색", en: "Korean brands & products" })} />
      <Card className="mb-4 p-3">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4">
          <div className="col-span-2 md:col-span-1"><SearchInput value={q} onChange={setQ} placeholder={tx({ ko: "제품·브랜드·성분", en: "Product, brand, ingredient" })} /></div>
          <Select aria-label="category" value={cat} onChange={(e) => setCat(e.target.value as ProductCategory)}>
            <option value="">{tx({ ko: "전체 카테고리", en: "All categories" })}</option>
            {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((k) => <option key={k} value={k}>{tx(CATEGORY_LABELS[k])}</option>)}
          </Select>
          <Select aria-label="brand" value={company} onChange={(e) => setCompany(e.target.value)}>
            <option value="">{tx({ ko: "전체 브랜드", en: "All brands" })}</option>
            {(companies.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.brandName}</option>)}
          </Select>
          <Select aria-label={tx({ ko: "구매 목적", en: "Purchase purpose" })} value={purpose} onChange={(e) => setPurpose(e.target.value as typeof purpose)}>
            <option value="STANDARD">{tx({ ko: "일반 주문", en: "Regular order" })}</option><option value="SAMPLE">{tx({ ko: "샘플 확인", en: "Sample" })}</option><option value="TRIAL">{tx({ ko: "소량 시험 주문", en: "Small trial order" })}</option>
          </Select>
          <Input type="number" aria-label="max price" placeholder={tx({ ko: "최대 단가", en: "Max price" })} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
          {purpose !== "SAMPLE" && <Input type="number" min={1} aria-label={purpose === "TRIAL" ? tx({ ko: "시험 희망 수량", en: "Preferred trial quantity" }) : tx({ ko: "최대 주문 수량", en: "Maximum order quantity" })} placeholder={purpose === "TRIAL" ? tx({ ko: "시험 희망 수량", en: "Trial quantity" }) : tx({ ko: "최대 주문 수량", en: "Max quantity" })} value={maxMoq} onChange={(e) => setMaxMoq(e.target.value)} />}
          <Input aria-label="certification" placeholder={tx({ ko: "인증 (예: Vegan)", en: "Cert (e.g. Vegan)" })} value={cert} onChange={(e) => setCert(e.target.value)} />
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={sample} onChange={(e) => setSample(e.target.checked)} />{tx({ ko: "샘플 가능", en: "Samples" })}</label>
          <Select aria-label="sort" value={sort} onChange={(e) => setSort(e.target.value as "new")}>
            <option value="new">{tx({ ko: "최신순", en: "Newest" })}</option><option value="price">{tx({ ko: "단가 낮은순", en: "Lowest price" })}</option><option value="moq">{tx({ ko: "MOQ 낮은순", en: "Lowest MOQ" })}</option>
          </Select>
        </div>
      </Card>
      {products.isLoading ? <LoadingRows /> : list.length === 0 ? <EmptyState /> : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{list.map((p) => <ProductCard key={p.id} p={p} favorited={favSet.has(p.id)} />)}</div>
      )}
    </div>
  );
}
