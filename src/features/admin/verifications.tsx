"use client";
/** Admin review of per-item verification for exporters and buyers. */
import * as React from "react";
import { useOp, useTx } from "@/components/providers/app-providers";
import { Card, Select, Table, Td, Th } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { PageHeader, QueryState } from "@/components/shared";
import { VerificationPanel, VERIFICATION_ITEMS } from "@/features/profiles/verification";
import type { VerificationRecord } from "@/types/domain";

export function AdminVerificationsView() {
  const tx = useTx();
  const companies = useOp("companies.list");
  const buyers = useOp("buyers.list");
  const records = useOp("verifications.list", {});
  const [kind, setKind] = React.useState<"buyer" | "company">("buyer");
  const [selected, setSelected] = React.useState<string | null>(null);
  const rows = (kind === "buyer" ? buyers.data?.map((b) => ({ id: b.id, name: b.companyName })) : companies.data?.map((c) => ({ id: c.id, name: c.brandName }))) ?? [];
  const summary = (id: string) => {
    const mine = (records.data ?? []).filter((r: VerificationRecord) => r.subjectType === kind && r.subjectId === id);
    const count = (st: VerificationRecord["status"]) => mine.filter((r) => r.status === st).length;
    return { verified: count("VERIFIED"), submitted: count("EVIDENCE_SUBMITTED"), check: count("NEEDS_CHECK"), total: VERIFICATION_ITEMS[kind].length };
  };
  return (
    <div>
      <PageHeader title={tx({ ko: "검증 관리", en: "Verification" })} description={tx({ ko: "사업체 실재와 실제 유통 활동을 항목별로 확인하고 출처·확인일을 남깁니다. 제출된 자료가 있는 곳부터 검토하세요.", en: "Check business existence and real distribution activity item by item, with source and date. Start with submitted evidence." })}
        actions={<Select className="w-40" value={kind} onChange={(e) => { setKind(e.target.value as "buyer" | "company"); setSelected(null); }} aria-label={tx({ ko: "대상", en: "Subject" })}><option value="buyer">{tx({ ko: "바이어", en: "Buyers" })}</option><option value="company">{tx({ ko: "수출기업", en: "Exporters" })}</option></Select>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><QueryState q={{ isLoading: buyers.isLoading || companies.isLoading, error: buyers.error ?? companies.error, data: rows, refetch: () => { void buyers.refetch(); void companies.refetch(); } }}>{() => (
          <Table>
            <thead><tr><Th>{tx({ ko: "이름", en: "Name" })}</Th><Th>{tx({ ko: "검증 완료", en: "Verified" })}</Th><Th>{tx({ ko: "자료 제출", en: "Submitted" })}</Th><Th>{tx({ ko: "추가 확인", en: "Follow-up" })}</Th><Th></Th></tr></thead>
            <tbody>{rows.map((r) => { const s = summary(r.id); return (
              <tr key={r.id} className={selected === r.id ? "bg-primary-soft/40" : undefined}>
                <Td className="font-medium">{r.name}</Td>
                <Td className="tabular-nums">{s.verified} / {s.total}</Td>
                <Td className="tabular-nums">{s.submitted || "-"}</Td>
                <Td className="tabular-nums">{s.check || "-"}</Td>
                <Td className="text-right"><Button size="sm" variant="ghost" onClick={() => setSelected(r.id)}>{tx({ ko: "검토", en: "Review" })}</Button></Td>
              </tr>
            ); })}</tbody>
          </Table>
        )}</QueryState></Card>
        <div>{selected ? <VerificationPanel subjectType={kind} subjectId={selected} mode="admin" /> : <Card className="p-6 text-[15px] text-muted-foreground">{tx({ ko: "왼쪽 목록에서 검토할 대상을 고르세요.", en: "Pick a profile on the left to review." })}</Card>}</div>
      </div>
    </div>
  );
}
