"use client";
import { useOp, useTx } from "@/components/providers/app-providers";
import { Card, Table, Td, Th } from "@/components/ui/primitives";
import { PageHeader, QueryState, useFmt } from "@/components/shared";

export function AuditView() {
  const tx = useTx();
  const f = useFmt();
  const q = useOp("admin.audit");
  return (
    <div>
      <PageHeader title={tx({ ko: "감사 로그", en: "Audit log" })} description={tx({ ko: "승인, 보상, 설정, 용어, 콘텐츠 삭제 등 중요한 관리자 작업 기록 (최근 300건).", en: "Approvals, rewards, settings, glossary and content removals (latest 300)." })} />
      <Card><QueryState q={q}>{(list) => (
        <Table>
          <thead><tr><Th>{tx({ ko: "일시", en: "When" })}</Th><Th>{tx({ ko: "작업", en: "Action" })}</Th><Th>{tx({ ko: "대상", en: "Target" })}</Th><Th>{tx({ ko: "상세", en: "Detail" })}</Th><Th>{tx({ ko: "수행자", en: "Actor" })}</Th></tr></thead>
          <tbody>{list.map((a) => <tr key={a.id}><Td className="whitespace-nowrap text-xs">{f.dt(a.createdAt)}</Td><Td className="font-mono text-xs">{a.action}</Td><Td className="text-xs">{a.targetType}:{a.targetId.slice(0, 8)}</Td><Td className="max-w-md truncate text-xs">{a.detail}</Td><Td className="text-xs">{a.actorRole}</Td></tr>)}</tbody>
        </Table>
      )}</QueryState></Card>
    </div>
  );
}
