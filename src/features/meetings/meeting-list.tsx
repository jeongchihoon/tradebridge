"use client";
import Link from "next/link";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card, Table, Td, Th } from "@/components/ui/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlay";
import { DemoBadge, EmptyState, LoadingRows, MeetingStatusBadge, PageHeader, useFmt, RoleName } from "@/components/shared";
import { PENDING_RESPONSE, TERMINAL_STATUSES, UPCOMING } from "./state-machine";
import { awaitingBundlePayment } from "./bundle";
import type { Meeting } from "@/types/domain";

export function MeetingListView() {
  const tx = useTx();
  const f = useFmt();
  const { actor } = useSession();
  const q = useOp("meetings.list");
  const companies = useOp("companies.list");
  const buyers = useOp("buyers.list");
  const name = (m: Meeting) => actor!.role === "EXPORTER" ? buyers.data?.find((b) => b.id === m.buyerId)?.companyName : actor!.role === "BUYER" ? companies.data?.find((c) => c.id === m.companyId)?.brandName : `${companies.data?.find((c) => c.id === m.companyId)?.brandName} × ${buyers.data?.find((b) => b.id === m.buyerId)?.companyName}`;
  const myRole = actor!.role;
  const all = q.data ?? [];
  const paymentPending = all.filter((m) => awaitingBundlePayment(m) && m.status === "REQUESTED");
  const needsMe = all.filter((m) => !awaitingBundlePayment(m) && PENDING_RESPONSE.includes(m.status) && (m.proposals.at(-1)?.proposedBy ?? m.requestedBy) !== myRole);
  const waiting = all.filter((m) => !awaitingBundlePayment(m) && PENDING_RESPONSE.includes(m.status) && (m.proposals.at(-1)?.proposedBy ?? m.requestedBy) === myRole);
  const upcoming = all.filter((m) => UPCOMING.includes(m.status));
  const past = all.filter((m) => TERMINAL_STATUSES.includes(m.status));
  // Open the first tab that has something in it (a just-sent request lives under "awaiting other party").
  const table = (list: Meeting[]) => list.length === 0 ? <EmptyState /> : (
    <Card><Table>
      <thead><tr><Th>{tx({ ko: "상대방", en: "Counterpart" })}</Th><Th>{tx({ ko: "상태", en: "Status" })}</Th><Th>{tx({ ko: "일정", en: "When" })}</Th><Th>{tx({ ko: "응답 기한", en: "Respond by" })}</Th><Th>{tx({ ko: "요청자", en: "Requested by" })}</Th></tr></thead>
      <tbody>{list.map((m) => (
        <tr key={m.id} className="hover:bg-muted/40" data-testid="meeting-row">
          <Td><Link href={`/app/meetings/${m.id}`} className="font-medium hover:underline">{name(m) ?? "…"}</Link> <DemoBadge show={m.isDemo} /></Td>
          <Td>{awaitingBundlePayment(m) && m.status === "REQUESTED" ? <Badge tone="warning">{tx({ ko: "결제 확인 대기", en: "Awaiting payment" })}</Badge> : <MeetingStatusBadge status={m.status} />}</Td>
          <Td className="whitespace-nowrap">{m.scheduledAt ? f.dt(m.scheduledAt) : tx({ ko: `제안 ${m.proposals.length}개`, en: `${m.proposals.length} proposed`, ja: `候補 ${m.proposals.length}件` })}</Td>
          <Td className="whitespace-nowrap text-xs">{!awaitingBundlePayment(m) && PENDING_RESPONSE.includes(m.status) ? f.dt(m.respondBy) : "-"}</Td>
          <Td className="text-sm"><RoleName role={m.requestedBy} /></Td>
        </tr>
      ))}</tbody>
    </Table></Card>
  );
  return (
    <div>
      <PageHeader title={tx({ ko: "미팅 일정", en: "Meetings" })} />
      {q.isLoading ? <LoadingRows /> : (
        <Tabs defaultValue={paymentPending.length ? "payment" : needsMe.length ? "action" : upcoming.length ? "upcoming" : waiting.length ? "waiting" : past.length ? "past" : "upcoming"}>
          <TabsList className="flex h-auto flex-wrap justify-start">
            {paymentPending.length > 0 && <TabsTrigger value="payment">{tx({ ko: "결제 확인 대기", en: "Awaiting payment", ja: "決済確認待ち" })} ({paymentPending.length})</TabsTrigger>}
            <TabsTrigger value="action">{tx({ ko: "응답 필요", en: "Needs response" })} ({needsMe.length})</TabsTrigger>
            <TabsTrigger value="waiting">{tx({ ko: "상대 응답 대기", en: "Awaiting other party" })} ({waiting.length})</TabsTrigger>
            <TabsTrigger value="upcoming">{tx({ ko: "예정", en: "Upcoming" })} ({upcoming.length})</TabsTrigger>
            <TabsTrigger value="past">{tx({ ko: "지난 미팅", en: "Past" })} ({past.length})</TabsTrigger>
          </TabsList>
          {paymentPending.length > 0 && <TabsContent value="payment">{table(paymentPending)}</TabsContent>}
          <TabsContent value="action">{table(needsMe)}</TabsContent>
          <TabsContent value="waiting">{table(waiting)}</TabsContent>
          <TabsContent value="upcoming">{table(upcoming)}</TabsContent>
          <TabsContent value="past">{table(past)}</TabsContent>
        </Tabs>
      )}
    </div>
  );
}
