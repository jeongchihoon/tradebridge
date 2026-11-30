"use client";
import Link from "next/link";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Badge, Card, Select, Table, Td, Th } from "@/components/ui/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { DemoBadge, PageHeader, QueryState } from "@/components/shared";
import { countryName } from "@/config/catalog";
import { productToInput } from "@/features/products/product-form";

export function ApprovalsView() {
  const tx = useTx();
  const companies = useOp("companies.list");
  const buyers = useOp("buyers.list");
  const products = useOp("products.list", { includePrivate: true });
  const set = useMutate("admin.approval", { success: tx({ ko: "상태를 변경했습니다 (감사 로그 기록)", en: "Status updated (audited)" }) });
  const updP = useMutate("products.update", { success: tx({ ko: "제품 공개 상태를 변경했습니다", en: "Product visibility changed" }) });
  const delP = useMutate("products.delete", { success: tx({ ko: "제품을 삭제했습니다 (감사 로그 기록)", en: "Product removed (audited)" }) });
  const tone = (s: string) => (s === "APPROVED" || s === "VERIFIED" || s === "ACTIVE" ? "success" : s === "PENDING" || s === "IN_REVIEW" || s === "APPLIED" ? "warning" : s === "REJECTED" || s === "SUSPENDED" ? "danger" : "outline");
  return (
    <div>
      <PageHeader title={tx({ ko: "승인 · 검증 · 콘텐츠 관리", en: "Approvals, verification & content" })} description={tx({ ko: "관리자 권한은 사용자가 스스로 설정할 수 없으며, 모든 변경은 감사 로그에 기록됩니다.", en: "Admin rights can't be self-assigned; every change is written to the audit log." })} />
      <Tabs defaultValue="buyers">
        <TabsList><TabsTrigger value="buyers">{tx({ ko: "바이어", en: "Buyers" })}</TabsTrigger><TabsTrigger value="companies">{tx({ ko: "기업", en: "Companies" })}</TabsTrigger><TabsTrigger value="products">{tx({ ko: "제품 등록 현황", en: "Products" })}</TabsTrigger></TabsList>
        <TabsContent value="buyers"><Card><QueryState q={buyers}>{(list) => (
          <Table>
            <thead><tr><Th>{tx({ ko: "바이어", en: "Buyer" })}</Th><Th>{tx({ ko: "국가", en: "Country" })}</Th><Th>{tx({ ko: "승인", en: "Approval" })}</Th><Th>{tx({ ko: "검증", en: "Verification" })}</Th><Th>{tx({ ko: "협력 바이어", en: "Partner" })}</Th><Th>{tx({ ko: "조건", en: "Criteria" })}</Th></tr></thead>
            <tbody>{[...list].sort((a, b) => Number(a.approvalStatus === "APPROVED") - Number(b.approvalStatus === "APPROVED")).map((b) => (
              <tr key={b.id} data-testid="buyer-row">
                <Td><Link className="font-medium hover:underline" href={`/app/buyers/${b.id}`}>{b.companyName}</Link> <DemoBadge show={b.isDemo} /></Td>
                <Td>{countryName(b.country, "en")}</Td>
                <Td><Select className="h-8 w-32" aria-label="approval" value={b.approvalStatus} onChange={(e) => set.mutate({ targetType: "buyer", id: b.id, approvalStatus: e.target.value as "APPROVED" })}>{["PENDING", "APPROVED", "REJECTED", "SUSPENDED"].map((s) => <option key={s}>{s}</option>)}</Select></Td>
                <Td><Select className="h-8 w-32" aria-label="verification" value={b.verificationStatus} onChange={(e) => set.mutate({ targetType: "buyer", id: b.id, verificationStatus: e.target.value as "VERIFIED" })}>{["UNVERIFIED", "IN_REVIEW", "VERIFIED"].map((s) => <option key={s}>{s}</option>)}</Select></Td>
                <Td><Select className="h-8 w-28" aria-label="partner" value={b.partnerStatus} onChange={(e) => set.mutate({ targetType: "buyer", id: b.id, partnerStatus: e.target.value as "ACTIVE" })}>{["NONE", "APPLIED", "ACTIVE", "PAUSED"].map((s) => <option key={s}>{s}</option>)}</Select></Td>
                <Td className="text-xs text-muted-foreground">{b.preferredCategories.join(", ")} · ${b.priceRange.min ?? "?"}–{b.priceRange.max ?? "?"} · MOQ ≤{b.moqRange.max ?? "?"}{b.mustHave.certifications?.length ? ` · must: ${b.mustHave.certifications.join(", ")}` : ""}</Td>
              </tr>
            ))}</tbody>
          </Table>
        )}</QueryState></Card></TabsContent>
        <TabsContent value="companies"><Card><QueryState q={companies}>{(list) => (
          <Table>
            <thead><tr><Th>{tx({ ko: "기업", en: "Company" })}</Th><Th>{tx({ ko: "담당자", en: "Contact" })}</Th><Th>{tx({ ko: "인증", en: "Certs" })}</Th><Th>{tx({ ko: "승인", en: "Approval" })}</Th><Th></Th></tr></thead>
            <tbody>{list.map((c) => (
              <tr key={c.id}>
                <Td className="font-medium">{c.brandName} <span className="text-xs text-muted-foreground">{c.nameEn}</span> <DemoBadge show={c.isDemo} /></Td>
                <Td className="text-xs">{c.contact.name} · {c.contact.email}</Td>
                <Td className="text-xs">{c.certifications.join(", ") || "-"}</Td>
                <Td><Badge tone={tone(c.approvalStatus)}>{c.approvalStatus}</Badge></Td>
                <Td className="space-x-1 text-right">
                  {c.approvalStatus !== "APPROVED" && <Button size="sm" onClick={() => set.mutate({ targetType: "company", id: c.id, approvalStatus: "APPROVED" })} data-testid="approve-company">{tx({ ko: "승인", en: "Approve" })}</Button>}
                  {c.approvalStatus === "PENDING" && <Button size="sm" variant="outline" onClick={() => set.mutate({ targetType: "company", id: c.id, approvalStatus: "REJECTED" })}>{tx({ ko: "반려", en: "Reject" })}</Button>}
                  {c.approvalStatus === "APPROVED" && <Button size="sm" variant="ghost" onClick={() => set.mutate({ targetType: "company", id: c.id, approvalStatus: "SUSPENDED" })}>{tx({ ko: "정지", en: "Suspend" })}</Button>}
                </Td>
              </tr>
            ))}</tbody>
          </Table>
        )}</QueryState></Card></TabsContent>
        <TabsContent value="products"><Card><QueryState q={products}>{(list) => (
          <Table>
            <thead><tr><Th>{tx({ ko: "제품", en: "Product" })}</Th><Th>{tx({ ko: "브랜드", en: "Brand" })}</Th><Th>{tx({ ko: "공개", en: "Public" })}</Th><Th></Th></tr></thead>
            <tbody>{list.map((p) => (
              <tr key={p.id}><Td>{p.nameEn}</Td><Td className="text-xs">{p.brand}</Td><Td>{p.isPublic ? <Badge tone="success">public</Badge> : <Badge tone="outline">hidden</Badge>}</Td>
                <Td className="space-x-1 text-right">
                  <Button size="sm" variant="outline" onClick={() => updP.mutate({ ...productToInput(p), isPublic: !p.isPublic, id: p.id })}>{p.isPublic ? tx({ ko: "숨기기", en: "Hide" }) : tx({ ko: "공개", en: "Publish" })}</Button>
                  <Button size="sm" variant="ghost" onClick={() => window.confirm(tx({ ko: "부적절한 콘텐츠로 삭제할까요?", en: "Remove as inappropriate content?" })) && delP.mutate({ id: p.id })}>{tx({ ko: "삭제", en: "Remove" })}</Button>
                </Td></tr>
            ))}</tbody>
          </Table>
        )}</QueryState></Card></TabsContent>
      </Tabs>
    </div>
  );
}
