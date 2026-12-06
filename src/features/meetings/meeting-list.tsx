"use client";
import Link from "next/link";
import { toast } from "sonner";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card, Table, Td, Th } from "@/components/ui/primitives";
import { Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlay";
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
          <Td className="text-sm">{m.requestedBy === myRole ? tx({ ko: "나", en: "You", ja: "自分" }) : <RoleName role={m.requestedBy} />}</Td>
        </tr>
      ))}</tbody>
    </Table></Card>
  );
  return (
    <div>
      <PageHeader title={tx({ ko: "미팅 일정", en: "Meetings" })} actions={myRole === "BUYER" && actor!.buyerId ? <TakingRequests buyerId={actor!.buyerId} /> : undefined} />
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

/**
 * The buyer's own "taking meeting requests" switch (user directive 2026-12-06: in its natural place, not a banner at the
 * top). It sits on the meetings page, where requests arrive, and saves at once. Off: brands cannot send new requests and
 * the buyer leaves recommendations; meetings already set up go on.
 */
function TakingRequests({ buyerId }: { buyerId: string }) {
  const tx = useTx();
  const buyer = useOp("buyers.get", { id: buyerId });
  const set = useMutate("buyers.setAcceptingMeetings", {
    onSuccess: (b) => toast.success(b.acceptingMeetings
      ? tx({ ko: "미팅 요청을 다시 받습니다.", en: "You are taking meeting requests again.", ja: "商談リクエストの受付を再開しました。" })
      : tx({ ko: "새 미팅 요청을 받지 않습니다. 잡힌 미팅은 그대로 진행됩니다.", en: "New meeting requests are off. Meetings already set up go ahead.", ja: "新しい商談リクエストを停止しました。決まった商談はそのまま行います。" })),
  });
  if (!buyer.data) return null;
  const on = set.isPending && set.variables ? set.variables.acceptingMeetings : buyer.data.acceptingMeetings;
  return (
    <label className="flex h-10 cursor-pointer items-center gap-3 rounded-[10px] border bg-card px-3.5 text-[14px]" data-testid="taking-requests">
      <span>{tx({ ko: "미팅 요청 받기", en: "Taking meeting requests", ja: "商談リクエストを受け付ける" })}</span>
      <Switch checked={on} disabled={set.isPending} onCheckedChange={(v) => set.mutate({ id: buyerId, acceptingMeetings: v })}
        aria-label={tx({ ko: "미팅 요청 받기", en: "Taking meeting requests", ja: "商談リクエストを受け付ける" })} />
    </label>
  );
}
