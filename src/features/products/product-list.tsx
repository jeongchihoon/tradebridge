"use client";
import * as React from "react";
import Link from "next/link";
import { Eye, EyeOff, Plus } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Select, Table, Td, Th } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { DemoBadge, EmptyState, PageHeader, ProductImage, QueryState, SearchInput, useFmt } from "@/components/shared";
import { CATEGORY_LABELS } from "@/config/catalog";
import type { ProductCategory } from "@/types/domain";

export function ProductListView() {
  const tx = useTx();
  const f = useFmt();
  const { actor } = useSession();
  const [q, setQ] = React.useState("");
  const [cat, setCat] = React.useState<"" | ProductCategory>("");
  const products = useOp("products.list", { companyId: actor!.companyId!, q: q || undefined, category: cat || undefined });
  return (
    <div>
      <PageHeader title={tx({ ko: "제품", en: "Products" })} description={tx({ ko: "바이어에게 보여줄 제품을 등록하고 고칩니다. '공개'로 둔 제품만 바이어에게 보입니다.", en: "Add and edit the products buyers see. Only public products are visible." })}
        actions={<Button asChild data-testid="new-product"><Link href="/app/products/new"><Plus />{tx({ ko: "제품 등록", en: "Add product" })}</Link></Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={q} onChange={setQ} placeholder={tx({ ko: "제품명·성분 검색", en: "Search name or ingredient" })} />
        <Select className="w-44" value={cat} onChange={(e) => setCat(e.target.value as ProductCategory | "")} aria-label="category">
          <option value="">{tx({ ko: "전체 카테고리", en: "All categories" })}</option>
          {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((k) => <option key={k} value={k}>{tx(CATEGORY_LABELS[k])}</option>)}
        </Select>
      </div>
      <QueryState q={products} empty={<EmptyState title={tx({ ko: "등록된 제품이 없습니다", en: "No products yet" })} action={<Button asChild><Link href="/app/products/new">{tx({ ko: "첫 제품 등록", en: "Add your first product" })}</Link></Button>} />}>
        {(list) => (
          <Table>
            <thead><tr><Th></Th><Th>{tx({ ko: "제품", en: "Product" })}</Th><Th>{tx({ ko: "카테고리", en: "Category" })}</Th><Th>{tx({ ko: "공급가", en: "Price" })}</Th><Th>MOQ</Th><Th>{tx({ ko: "납기", en: "Lead" })}</Th><Th>{tx({ ko: "공개", en: "Visibility" })}</Th><Th></Th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="hover:bg-muted/40">
                  <Td className="w-14"><ProductImage src={p.images[0]?.url} alt={p.nameEn} className="size-10 rounded" /></Td>
                  <Td><p className="flex items-center gap-2 font-medium">{p.nameEn}<DemoBadge show={p.isDemo} /></p><p className="text-xs text-muted-foreground">{p.name} · {p.volume}</p></Td>
                  <Td>{tx(CATEGORY_LABELS[p.category])}</Td>
                  <Td className="tabular-nums">{p.unitPrice != null ? f.money(p.unitPrice, p.currency) : <Badge tone="warning">{tx({ ko: "협의", en: "On request" })}</Badge>}</Td>
                  <Td className="tabular-nums">{f.num(p.moq)}</Td>
                  <Td>{p.leadTimeDays}d</Td>
                  <Td>{p.isPublic ? <Badge tone="success"><Eye className="size-3" />{tx({ ko: "공개", en: "Public" })}</Badge> : <Badge tone="outline"><EyeOff className="size-3" />{tx({ ko: "비공개", en: "Hidden" })}</Badge>}</Td>
                  <Td className="text-right"><Button variant="outline" size="sm" asChild><Link href={`/app/products/${p.id}`}>{tx({ ko: "수정", en: "Edit" })}</Link></Button></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </QueryState>
    </div>
  );
}
