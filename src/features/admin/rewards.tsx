"use client";
import Link from "next/link";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Badge, Card, Table, Td, Th } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { PageHeader, QueryState, useFmt } from "@/components/shared";
import { REWARD_STATUS_LABELS } from "@/config/catalog";

export function AdminRewardsView() {
  const tx = useTx();
  const f = useFmt();
  const q = useOp("rewards.list");
  const buyers = useOp("buyers.list");
  const act = useMutate("rewards.act", { success: tx({ ko: "보상 상태를 변경했습니다 (감사 로그)", en: "Reward updated (audited)" }) });
  return (
    <div>
      <PageHeader title={tx({ ko: "바이어 보상 관리", en: "Buyer rewards" })} description={tx({ ko: "실제 송금은 플랫폼 밖에서 수동으로 진행하고, 여기에는 지급 기록만 남깁니다.", en: "Payouts happen manually outside the platform; this records approvals and payment references only." })} actions={<Button variant="outline" asChild><Link href="/app/admin/settings">{tx({ ko: "보상 정책", en: "Reward policy" })}</Link></Button>} />
      <Card><QueryState q={q}>{(list) => (
        <Table>
          <thead><tr><Th>{tx({ ko: "바이어", en: "Buyer" })}</Th><Th>{tx({ ko: "미팅", en: "Meeting" })}</Th><Th>{tx({ ko: "금액", en: "Amount" })}</Th><Th>{tx({ ko: "상태", en: "Status" })}</Th><Th>{tx({ ko: "지급 기록", en: "Payment record" })}</Th><Th></Th></tr></thead>
          <tbody>{list.map((r) => (
            <tr key={r.id} data-testid="reward-row">
              <Td>{buyers.data?.find((b) => b.id === r.buyerId)?.companyName}</Td>
              <Td><Link className="text-xs hover:underline" href={`/app/meetings/${r.meetingId}`}>{f.d(r.createdAt)}</Link></Td>
              <Td className="tabular-nums">{f.money(r.amount, r.currency)}</Td>
              <Td><Badge tone={r.status === "PAID" ? "success" : r.status === "VOID" ? "outline" : "warning"}>{tx(REWARD_STATUS_LABELS[r.status])}</Badge></Td>
              <Td className="text-xs">{r.paymentReference ? `${r.paymentReference} · ${f.d(r.paidAt)}` : r.note ?? "-"}</Td>
              <Td className="space-x-1 whitespace-nowrap text-right">
                {r.status === "PENDING_ATTENDANCE" && <Button size="sm" variant="outline" onClick={() => act.mutate({ id: r.id, action: "markEligible" })} data-testid="confirm-attendance">{tx({ ko: "참석 확인", en: "Confirm attendance" })}</Button>}
                {r.status === "ELIGIBLE" && <Button size="sm" onClick={() => act.mutate({ id: r.id, action: "approve" })} data-testid="approve-reward">{tx({ ko: "지급 승인", en: "Approve" })}</Button>}
                {r.status === "APPROVED" && <Button size="sm" onClick={() => { const ref = window.prompt(tx({ ko: "수동 지급 참조번호 (예: 송금 확인번호)", en: "Manual payment reference" })); if (ref) act.mutate({ id: r.id, action: "markPaid", paymentReference: ref }); }} data-testid="mark-paid">{tx({ ko: "지급 완료 기록", en: "Record payout" })}</Button>}
                {["PENDING_ATTENDANCE", "ELIGIBLE", "APPROVED"].includes(r.status) && <Button size="sm" variant="ghost" onClick={() => act.mutate({ id: r.id, action: "void", note: "Voided by admin" })}>{tx({ ko: "무효", en: "Void" })}</Button>}
              </Td>
            </tr>
          ))}</tbody>
        </Table>
      )}</QueryState></Card>
    </div>
  );
}
