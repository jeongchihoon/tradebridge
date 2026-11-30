"use client";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useOp, useTx } from "@/components/providers/app-providers";
import { Card, Input, Select } from "@/components/ui/primitives";
import { EmptyState, LoadingRows, PageHeader, SearchInput } from "@/components/shared";
import { CATEGORY_LABELS } from "@/config/catalog";
import type { ProductCategory } from "@/types/domain";
import { ProductCard } from "./product-card";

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
  const [sort, setSort] = React.useState<"new" | "price" | "moq">("new");
  const products = useOp("products.list", { q: q || undefined, category: cat || undefined });
  const companies = useOp("companies.list");
  const favs = useOp("favorites.list");
  const favSet = new Set((favs.data ?? []).map((f) => f.productId));
  const list = (products.data ?? [])
    .filter((p) => !favoritesOnly || favSet.has(p.id))
    .filter((p) => !company || p.companyId === company)
    .filter((p) => !maxPrice || (p.unitPrice != null && p.unitPrice <= Number(maxPrice)))
    .filter((p) => !maxMoq || p.moq <= Number(maxMoq))
    .filter((p) => !cert || p.certifications.some((c) => c.toLowerCase().includes(cert.toLowerCase())))
    .filter((p) => !sample || p.sampleAvailable)
    .sort((a, b) => sort === "price" ? (a.unitPrice ?? Infinity) - (b.unitPrice ?? Infinity) : sort === "moq" ? a.moq - b.moq : b.createdAt.localeCompare(a.createdAt));
  return (
    <div>
      <PageHeader title={favoritesOnly ? tx({ ko: "관심 제품", en: "Saved products" }) : tx({ ko: "한국 브랜드 · 제품 탐색", en: "Korean brands & products" })}
        description={tx({ ko: "공급가, MOQ, 성분, 인증을 동일한 형식으로 비교하세요.", en: "Compare price, MOQ, ingredients and certifications in one format." })} />
      <Card className="mb-4 p-3">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-8">
          <SearchInput value={q} onChange={setQ} placeholder={tx({ ko: "제품·브랜드·성분", en: "Product, brand, ingredient" })} />
          <Select aria-label="category" value={cat} onChange={(e) => setCat(e.target.value as ProductCategory)}>
            <option value="">{tx({ ko: "전체 카테고리", en: "All categories" })}</option>
            {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((k) => <option key={k} value={k}>{tx(CATEGORY_LABELS[k])}</option>)}
          </Select>
          <Select aria-label="brand" value={company} onChange={(e) => setCompany(e.target.value)}>
            <option value="">{tx({ ko: "전체 브랜드", en: "All brands" })}</option>
            {(companies.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.brandName}</option>)}
          </Select>
          <Input type="number" aria-label="max price" placeholder={tx({ ko: "최대 단가", en: "Max price" })} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
          <Input type="number" aria-label="max moq" placeholder={tx({ ko: "최대 MOQ", en: "Max MOQ" })} value={maxMoq} onChange={(e) => setMaxMoq(e.target.value)} />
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
