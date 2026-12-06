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
  const count = (s: string[]) => (q.data ?? []).filter((r) => s.includes(r.status)).length;
  // Amounts are not shown until the reward terms are announced at launch (user decision 2026-12-06).
  return (
    <div>
      <PageHeader title={tx({ ko: "미팅 참여 보상", en: "Meeting rewards" })} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label={tx({ ko: "지급 예정", en: "Pending", ja: "支払い予定" })} value={String(count(["PENDING_ATTENDANCE", "ELIGIBLE", "APPROVED"]))} />
        <StatCard label={tx({ ko: "지급 완료", en: "Paid", ja: "支払い済み" })} value={String(count(["PAID"]))} />
        <StatCard label={tx({ ko: "보상 조건", en: "Reward terms", ja: "報酬条件" })} value={settings.data && !settings.data.rewardPolicy.enabled ? tx({ ko: "비활성", en: "Disabled", ja: "無効" }) : tx({ ko: "출시 때 안내", en: "Announced at launch", ja: "開始時にご案内" })} hint={tx({ ko: "협력 바이어에게만 적용", en: "Partner buyers only", ja: "提携バイヤーのみ" })} />
      </div>
      <Card>
        <QueryState q={q}>{(list) => (
          <Table>
            <thead><tr><Th>{tx({ ko: "미팅", en: "Meeting", ja: "商談" })}</Th><Th>{tx({ ko: "상태", en: "Status" })}</Th><Th>{tx({ ko: "지급일", en: "Paid at" })}</Th></tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.id}><Td><Link className="hover:underline" href={`/app/meetings/${r.meetingId}`}>{f.d(r.createdAt)}</Link></Td>
                <Td><Badge tone={r.status === "PAID" ? "success" : r.status === "VOID" ? "outline" : "warning"}>{tx(REWARD_STATUS_LABELS[r.status])}</Badge></Td><Td>{f.d(r.paidAt)}</Td></tr>
            ))}</tbody>
          </Table>
        )}</QueryState>
      </Card>
    </div>
  );
}
