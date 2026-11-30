"use client";
/**
 * Messages between the two parties outside the live call (e.g. what the assistant sent after the meeting).
 * Notifications link here, so the message must be readable and answerable on this page.
 */
import * as React from "react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Card, CardContent, CardHeader, CardTitle, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingRows, RoleName, useFmt } from "@/components/shared";
import type { Meeting } from "@/types/domain";
import { cn } from "@/lib/utils";

export function MeetingMessagesCard({ meeting }: { meeting: Meeting }) {
  const tx = useTx();
  const f = useFmt();
  const { actor } = useSession();
  const q = useOp("messages.list", { meetingId: meeting.id }, { refetchInterval: 30_000 });
  const send = useMutate("messages.send", { success: tx({ ko: "보냈어요", en: "Sent" }) });
  const [body, setBody] = React.useState("");
  const canWrite = actor?.role === "EXPORTER" || actor?.role === "BUYER";
  const list = q.data ?? [];
  if (!q.isLoading && !q.error && !list.length && !canWrite) return null;
  return (
    <Card data-testid="meeting-messages">
      <CardHeader><CardTitle>{tx({ ko: "메시지", en: "Messages" })}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {q.isLoading && <LoadingRows rows={2} />}
        {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
        {!q.isLoading && !list.length && <p className="text-[15px] text-muted-foreground">{tx({ ko: "아직 주고받은 메시지가 없어요.", en: "No messages yet." })}</p>}
        <ul className="space-y-2">
          {list.slice(-20).map((m) => (
            <li key={m.id} className={cn("rounded-lg p-3 text-[15px]", m.senderRole === actor?.role ? "bg-primary-soft/50" : "bg-muted/60")}>
              <p className="text-sm text-muted-foreground"><RoleName role={m.senderRole} /> · {m.senderName} · {f.dt(m.createdAt)}</p>
              <p className="mt-1 whitespace-pre-line">{m.body}</p>
            </li>
          ))}
        </ul>
        {canWrite && (
          <form className="space-y-2 border-t pt-3" onSubmit={(e) => { e.preventDefault(); if (body.trim()) send.mutate({ meetingId: meeting.id, body }, { onSuccess: () => setBody("") }); }}>
            <label htmlFor={`reply-${meeting.id}`} className="text-sm font-medium">{tx({ ko: "답장 쓰기", en: "Write a reply" })}</label>
            <Textarea id={`reply-${meeting.id}`} rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder={actor?.role === "EXPORTER" ? "영어로 쓰시면 바이어가 바로 읽을 수 있어요." : "Write your message"} />
            <Button type="submit" disabled={!body.trim() || send.isPending}>{tx({ ko: "보내기", en: "Send" })}</Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
