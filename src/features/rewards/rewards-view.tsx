"use client";
import Link from "next/link";
import { useOp, useTx } from "@/components/providers/app-providers";
import { Badge, Card, Table, Td, Th } from "@/components/ui/primitives";
import { PageHeader, QueryState, StatCard, useFmt } from "@/components/shared";
import { REWARD_STATUS_LABELS } from "@/config/catalog";

export function BuyerRewardsView() {
  const tx = useTx();
  const f = useFmt();
  const q = useOp("rewards.list");
  const settings = useOp("settings.get");
  const sum = (s: string[]) => (q.data ?? []).filter((r) => s.includes(r.status)).reduce((a, r) => a + r.amount, 0);
  return (
    <div>
      <PageHeader title={tx({ ko: "미팅 참여 보상", en: "Meeting rewards" })} description={tx({ ko: "보상은 실제 참석 확인 후 관리자 승인을 거쳐 수동으로 지급됩니다. 플랫폼은 송금을 직접 처리하지 않습니다.", en: "Rewards are paid manually after attendance is confirmed and an admin approves. The platform does not move money." })} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label={tx({ ko: "지급 예정", en: "Pending" })} value={f.money(sum(["PENDING_ATTENDANCE", "ELIGIBLE", "APPROVED"]), "USD")} />
        <StatCard label={tx({ ko: "지급 완료", en: "Paid" })} value={f.money(sum(["PAID"]), "USD")} />
        <StatCard label={tx({ ko: "현재 정책", en: "Current policy" })} value={settings.data ? (settings.data.rewardPolicy.enabled ? `${f.money(settings.data.rewardPolicy.amountPerMeeting, settings.data.rewardPolicy.currency)} ${tx({ ko: "/ 미팅당", en: "/ meeting", ja: "/ 1商談" })}` : tx({ ko: "비활성", en: "Disabled" })) : "–"} hint={tx({ ko: "협력 바이어(ACTIVE)에게만 적용", en: "Partner (ACTIVE) buyers only" })} />
      </div>
      <Card>
        <QueryState q={q}>{(list) => (
          <Table>
            <thead><tr><Th>{tx({ ko: "미팅", en: "Meeting" })}</Th><Th>{tx({ ko: "금액", en: "Amount" })}</Th><Th>{tx({ ko: "상태", en: "Status" })}</Th><Th>{tx({ ko: "지급일", en: "Paid at" })}</Th><Th>{tx({ ko: "지급 참조", en: "Reference" })}</Th></tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.id}><Td><Link className="hover:underline" href={`/app/meetings/${r.meetingId}`}>{f.d(r.createdAt)}</Link></Td><Td className="tabular-nums">{f.money(r.amount, r.currency)}</Td>
                <Td><Badge tone={r.status === "PAID" ? "success" : r.status === "VOID" ? "outline" : "warning"}>{tx(REWARD_STATUS_LABELS[r.status])}</Badge></Td><Td>{f.d(r.paidAt)}</Td><Td className="text-xs">{r.paymentReference || r.note || "-"}</Td></tr>
            ))}</tbody>
          </Table>
        )}</QueryState>
      </Card>
    </div>
  );
}
