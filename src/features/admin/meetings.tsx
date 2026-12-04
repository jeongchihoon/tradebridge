"use client";
import * as React from "react";
import Link from "next/link";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Badge, Card, Input, Select, Table, Td, Th } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { MeetingStatusBadge, PageHeader, QueryState, useFmt } from "@/components/shared";
import { MEETING_STATUS_LABELS } from "@/config/catalog";
import type { MeetingStatus } from "@/types/domain";
import { awaitingBundlePayment } from "@/features/meetings/bundle";

export function AdminMeetingsView() {
  const tx = useTx();
  const f = useFmt();
  const q = useOp("meetings.list");
  const companies = useOp("companies.list");
  const buyers = useOp("buyers.list");
  const sweep = useMutate("admin.sweep", { onSuccess: (r) => alert(`expired: ${r.expired}, reminders: ${r.reminded}`) });
  const act = useMutate("meetings.act", { success: tx({ ko: "처리했습니다 (감사 로그)", en: "Done (audited)" }) });
  const [status, setStatus] = React.useState<"" | MeetingStatus>("");
  const feedback = useOp("feedback.list", {});
  const cost = useMutate("meetings.opsCost", { success: tx({ ko: "운영비를 저장했습니다", en: "Ops cost saved" }) });
  return (
    <div>
      <PageHeader title={tx({ ko: "미팅 관리", en: "Meeting oversight" })} description={tx({ ko: "미응답·만료·노쇼 요청을 확인하고 대체 바이어를 연결합니다.", en: "Review unanswered, expired and no-show meetings; connect alternatives." })}
        actions={<><Select className="w-48" value={status} onChange={(e) => setStatus(e.target.value as MeetingStatus)} aria-label="status filter"><option value="">{tx({ ko: "전체 상태", en: "All statuses" })}</option>{(Object.keys(MEETING_STATUS_LABELS) as MeetingStatus[]).map((s) => <option key={s} value={s}>{tx(MEETING_STATUS_LABELS[s])}</option>)}</Select>
          <Button variant="outline" onClick={() => sweep.mutate({})}>{tx({ ko: "기한 만료·리마인더 실행", en: "Run expiry & reminders" })}</Button></>} />
      <Card><QueryState q={q}>{(list) => (
        <Table>
          <thead><tr><Th>{tx({ ko: "기업", en: "Exporter" })}</Th><Th>{tx({ ko: "바이어", en: "Buyer" })}</Th><Th>{tx({ ko: "상태", en: "Status" })}</Th><Th>{tx({ ko: "일정 / 응답 기한", en: "When / respond by" })}</Th><Th>{tx({ ko: "참석", en: "Attendance" })}</Th><Th>{tx({ ko: "피드백", en: "Feedback" })}</Th><Th>{tx({ ko: "운영비 (USD)", en: "Ops cost (USD)" })}</Th><Th></Th></tr></thead>
          <tbody>{list.filter((m) => !status || m.status === status).map((m) => (
            <tr key={m.id}>
              <Td>{companies.data?.find((c) => c.id === m.companyId)?.brandName}</Td>
              <Td>{buyers.data?.find((b) => b.id === m.buyerId)?.companyName}</Td>
              <Td>{awaitingBundlePayment(m) && m.status === "REQUESTED" ? <Badge tone="warning">{tx({ ko: "결제 확인 대기", en: "Awaiting payment" })}</Badge> : <MeetingStatusBadge status={m.status} />}</Td>
              <Td className="text-xs">{m.scheduledAt ? f.dt(m.scheduledAt) : `→ ${f.dt(m.respondBy)}`}</Td>
              <Td className="text-xs">E {m.attendance?.exporter == null ? "?" : m.attendance.exporter ? "✓" : "✗"} / B {m.attendance?.buyer == null ? "?" : m.attendance.buyer ? "✓" : "✗"}</Td>
              <Td className="max-w-56 text-xs">{(feedback.data ?? []).filter((x) => x.meetingId === m.id).map((x) => (
                <p key={x.id} title={[x.translationProblems, x.comment].filter(Boolean).join(" / ")}>{x.role === "EXPORTER" ? "E" : "B"}: {tx({ ko: "매칭", en: "fit" })} {x.matchFit ?? "-"}/5 · {tx({ ko: "통역", en: "interp." })} {x.translationQuality ?? "-"}/5{x.translationProblems ? " ⚠" : ""}</p>
              ))}</Td>
              <Td>{["COMPLETED", "NO_SHOW", "IN_PROGRESS"].includes(m.status) && (
                <Input key={`${m.id}-${m.opsCostUsd ?? ""}`} aria-label={tx({ ko: "운영비", en: "Ops cost" })} className="h-9 w-24" type="number" min={0} step="0.01" defaultValue={m.opsCostUsd ?? ""}
                  onBlur={(e) => { const v = e.target.value.trim() === "" ? null : Number(e.target.value); if (v !== (m.opsCostUsd ?? null)) cost.mutate({ id: m.id, opsCostUsd: v }); }} />
              )}</Td>
              <Td className="space-x-1 whitespace-nowrap text-right">
                <Button size="sm" variant="ghost" asChild><Link href={`/app/meetings/${m.id}`}>{tx({ ko: "상세", en: "Open" })}</Link></Button>
                {m.status === "SCHEDULED" && <Button size="sm" variant="outline" onClick={() => act.mutate({ id: m.id, action: "noShow", noShowParty: "BUYER" })}>{tx({ ko: "바이어 노쇼", en: "Buyer no-show" })}</Button>}
              </Td>
            </tr>
          ))}</tbody>
        </Table>
      )}</QueryState></Card>
    </div>
  );
}
