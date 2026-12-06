"use client";
/** All conversations in one place: one thread per meeting request, newest first. */
import * as React from "react";
import Link from "next/link";
import { ArrowRight, MessagesSquare } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { EmptyState, ErrorState, LoadingRows, MeetingStatusBadge, PageHeader, useFmt } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Meeting } from "@/types/domain";
import { MeetingMessagesCard } from "./messages-card";
import { awaitingBundlePayment, chatAvailable } from "./bundle";
import { needsTranslation } from "./message-lang";

export function MessagesInbox() {
  const tx = useTx();
  const f = useFmt();
  const { actor } = useSession();
  const meetings = useOp("meetings.list");
  const exporter = actor?.role === "EXPORTER";
  const buyers = useOp("buyers.list", undefined, { enabled: exporter });
  const companies = useOp("companies.list", undefined, { enabled: !exporter });
  const [picked, setPicked] = React.useState<string | null>(null);
  const name = (m: Meeting) => exporter ? buyers.data?.find((b) => b.id === m.buyerId)?.companyName : companies.data?.find((c) => c.id === m.companyId)?.brandName;
  const list = [...(meetings.data ?? [])].filter((m) => !awaitingBundlePayment(m) && chatAvailable(m)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const current = list.find((m) => m.id === picked) ?? list[0];
  // The other side's request may be in a language this reader doesn't use: the list shows a label, the open thread a translation.
  const readable = (m: Meeting) => !actor || actor.role === "ADMIN" || actor.role === m.requestedBy || !needsTranslation(m.message, actor.role === "EXPORTER" ? "ko" : "en");

  return (
    <div>
      <PageHeader title={tx({ ko: "메시지", en: "Messages", ja: "メッセージ" })} />
      {meetings.isLoading ? <LoadingRows rows={5} /> : meetings.error ? <ErrorState error={meetings.error} onRetry={() => meetings.refetch()} /> : !list.length ? (
        <EmptyState title={tx({ ko: "아직 대화가 없습니다", en: "No conversations yet", ja: "まだ会話はありません" })}
          description={tx({ ko: "미팅을 요청하거나 받으면 여기에서 상대와 메시지를 주고받을 수 있습니다.", en: "Once you send or receive a meeting request, you can message the other side here.", ja: "商談をリクエストまたは受け取ると、ここで相手とメッセージをやり取りできます。" })}
          action={<Button asChild><Link href={exporter ? "/app/buyers" : "/app/discover"}>{exporter ? tx({ ko: "바이어 탐색", en: "Discover buyers", ja: "バイヤー探索" }) : tx({ ko: "브랜드 탐색", en: "Discover brands", ja: "ブランド探索" })}</Link></Button>} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <nav aria-label={tx({ ko: "대화 목록", en: "Conversations", ja: "会話一覧" })} className="overflow-hidden rounded-xl border bg-card">
            <ul className="divide-y" data-testid="message-threads">
              {list.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => setPicked(m.id)} aria-current={current?.id === m.id ? "true" : undefined}
                    className={cn("flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-muted", current?.id === m.id && "bg-primary-soft hover:bg-primary-soft")}>
                    <span className="flex items-center justify-between gap-2"><span className="truncate font-semibold">{name(m) ?? "…"}</span><span className="shrink-0 text-xs text-subtle-foreground">{f.d(m.updatedAt)}</span></span>
                    <span className="line-clamp-1 text-sm text-muted-foreground"><RequestText meeting={m} readable={readable(m)} /></span>
                    <span><MeetingStatusBadge status={m.status} /></span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          {current && (
            <section aria-label={name(current) ?? ""} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-full bg-porcelain text-obsidian"><MessagesSquare className="size-5" aria-hidden /></span>
                  <div><p className="font-semibold">{name(current) ?? "…"}</p><p className="text-sm text-muted-foreground">{tx({ ko: "첫 요청 메시지", en: "Request message", ja: "最初のリクエスト" })}: <RequestText meeting={current} readable={readable(current)} /></p></div>
                </div>
                <Button variant="outline" size="sm" asChild><Link href={`/app/meetings/${current.id}`}>{tx({ ko: "미팅 보기", en: "Open meeting", ja: "商談を開く" })}<ArrowRight /></Link></Button>
              </div>
              <MeetingMessagesCard key={current.id} meeting={current} />
            </section>
          )}
        </div>
      )}
    </div>
  );
}

/** The request message in the reader's language when a translation is available; otherwise the original. */
function RequestText({ meeting, readable }: { meeting: Meeting; readable: boolean }) {
  const q = useOp("meetings.translateRequest", { id: meeting.id }, { enabled: !readable, staleTime: 3600000, retry: false });
  // While the translation loads, show nothing rather than flashing text the reader cannot read.
  if (!readable && q.isLoading) return <>…</>;
  return <>{!readable && q.data?.message ? q.data.message : meeting.message}</>;
}
