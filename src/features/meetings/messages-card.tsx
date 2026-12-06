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
import type { MeetingMessage } from "@/types/domain";
import { hasHangul, pickVersion } from "./message-lang";

export function MeetingMessagesCard({ meeting }: { meeting: Meeting }) {
  const tx = useTx();
  const f = useFmt();
  const { actor } = useSession();
  // A Korean contact name is left out for readers who do not read Korean; the role already says who wrote.
  const readsKorean = tx({ ko: "ko", en: "en", ja: "ja" }) === "ko";
  const q = useOp("messages.list", { meetingId: meeting.id }, { refetchInterval: 5_000 });
  const send = useMutate("messages.send", { success: tx({ ko: "보냈습니다", en: "Sent" }) });
  const [body, setBody] = React.useState("");
  const canWrite = actor?.role === "EXPORTER" || actor?.role === "BUYER";
  const list = q.data ?? [];
  if (!q.isLoading && !q.error && !list.length && !canWrite) return null;
  return (
    <Card data-testid="meeting-messages">
      <CardHeader><CardTitle>{meeting.status === "REQUESTED" || meeting.status === "ACCEPTED" || meeting.status === "SCHEDULED" ? tx({ ko: "미팅 전 메시지", en: "Before-meeting messages", ja: "商談前のメッセージ" }) : tx({ ko: "메시지", en: "Messages" })}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {meeting.isDemo && <p className="text-sm text-muted-foreground">{tx({ ko: "체험에서는 직접 쓴 메시지를 번역하지 않습니다. 실제 서비스에서는 상대 언어로 번역합니다.", en: "In the trial, messages you type are not translated. The full service translates them into the recipient's language.", ja: "体験版では入力したメッセージは翻訳されません。実際のサービスでは相手の言語に翻訳します。" })}</p>}
        {q.isLoading && <LoadingRows rows={2} />}
        {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
        {!q.isLoading && !list.length && <p className="text-[15px] text-muted-foreground">{tx({ ko: "아직 주고받은 메시지가 없습니다.", en: "No messages yet." })}</p>}
        <ul className="space-y-2">
          {list.slice(-20).map((m) => (
            <li key={m.id} className={cn("rounded-lg p-3 text-[15px]", m.senderRole === actor?.role ? "bg-primary-soft/50" : "bg-muted/60")}>
              <p className="text-sm text-muted-foreground">{m.senderRole === actor?.role ? tx({ ko: "나", en: "You", ja: "自分" }) : <><RoleName role={m.senderRole} />{readsKorean || !hasHangul(m.senderName) ? ` · ${m.senderName}` : ""}</>} · {f.dt(m.createdAt)}</p>
              <MessageText m={m} mine={m.senderRole === actor?.role} />
            </li>
          ))}
        </ul>
        {canWrite && (
          <form className="space-y-2 border-t pt-3" onSubmit={(e) => { e.preventDefault(); if (body.trim()) send.mutate({ meetingId: meeting.id, body }, { onSuccess: () => setBody("") }); }}>
            <label htmlFor={`reply-${meeting.id}`} className="text-sm font-medium">{tx({ ko: "답장 쓰기", en: "Write a reply" })}</label>
            <Textarea id={`reply-${meeting.id}`} rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder={actor?.role === "EXPORTER" ? "한국어로 쓰면 바이어의 언어로 번역해서 보냅니다." : tx({ ko: "편한 언어로 쓰시면 상대 기업에 번역해서 보냅니다.", en: "Write in your language. We translate it for the brand.", ja: "使い慣れた言語でご記入ください。輸出企業向けに翻訳して送ります。" })} />
            <Button type="submit" disabled={!body.trim() || send.isPending}>{tx({ ko: "보내기", en: "Send" })}</Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

function MessageText({ m, mine }: { m: MeetingMessage; mine: boolean }) {
  const tx = useTx();
  const { actor } = useSession();
  const [showOther, setShowOther] = React.useState(false);
  const v = pickVersion(m, actor?.role ?? "ADMIN");
  return (
    <div className="mt-1">
      <p className="whitespace-pre-line">{v.text}</p>
      {!mine && !m.translation && ((actor?.role === "BUYER" && hasHangul(m.body)) || (actor?.role === "EXPORTER" && !hasHangul(m.body))) && <p className="mt-1 text-xs text-warning">{tx({ ko: "번역되지 않아 원문을 표시합니다", en: "Translation unavailable. Showing the original", ja: "翻訳できなかったため原文を表示しています" })}</p>}
      {v.other && (
        <>
          <button type="button" className="mt-1 text-sm font-medium text-accent" aria-expanded={showOther} onClick={() => setShowOther(!showOther)}>
            {showOther
              ? tx({ ko: "접기", en: "Hide" })
              : mine && !v.translated
                ? tx({ ko: "상대에게 보이는 번역 보기", en: "See what they read" })
                : tx({ ko: "원문 보기(AI 번역됨)", en: "Show original (AI translated)" })}
          </button>
          {showOther && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{v.other}</p>}
        </>
      )}
    </div>
  );
}
