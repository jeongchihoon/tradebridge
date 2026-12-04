"use client";
/** Short post-meeting feedback: did it happen, did the match fit, how was the AI interpreting. */
import * as React from "react";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Card, CardContent, CardHeader, CardTitle, Field, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Meeting, MeetingFeedback, Role } from "@/types/domain";

export const FEEDBACK_STATUSES = ["IN_PROGRESS", "COMPLETED", "NO_SHOW", "CANCELLED"];

export function MeetingFeedbackCard({ m, myRole }: { m: Meeting; myRole: Role }) {
  const q = useOp("feedback.list", { meetingId: m.id });
  if (!q.data) return null;
  const mine = q.data.find((f) => f.role === myRole);
  return <FeedbackForm key={mine?.updatedAt ?? "new"} m={m} existing={mine} />;
}

function Scale({ id, value, onChange }: { id: string; value: number | null; onChange: (v: number | null) => void }) {
  const tx = useTx();
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-labelledby={id}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} onClick={() => onChange(value === n ? null : n)}
          className={cn("h-10 w-10 rounded-md border text-[15px] font-medium", value === n ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>{n}</button>
      ))}
      <span className="self-center pl-1 text-[13px] text-muted-foreground">{tx({ ko: "1 아쉬움 · 5 매우 좋음", en: "1 poor · 5 great" })}</span>
    </div>
  );
}

function FeedbackForm({ m, existing }: { m: Meeting; existing?: MeetingFeedback }) {
  const tx = useTx();
  const [held, setHeld] = React.useState(existing?.meetingHeld ?? (m.status !== "NO_SHOW" && m.status !== "CANCELLED"));
  const [fit, setFit] = React.useState<number | null>(existing?.matchFit ?? null);
  const [tq, setTq] = React.useState<number | null>(existing?.translationQuality ?? null);
  const [problems, setProblems] = React.useState(existing?.translationProblems ?? "");
  const [comment, setComment] = React.useState(existing?.comment ?? "");
  const save = useMutate("feedback.submit", { success: tx({ ko: "의견을 보냈습니다. 감사합니다.", en: "Thanks for your feedback." }) });
  return (
    <Card data-testid="meeting-feedback">
      <CardHeader>
        <CardTitle>{tx({ ko: "미팅은 어떠셨나요?", en: "How was the meeting?" })}</CardTitle>
        <p className="text-sm text-muted-foreground">{tx({ ko: "1분이면 됩니다. 더 잘 맞는 상대를 찾고 통역을 고치는 데 씁니다.", en: "Takes a minute. We use it to find better matches and improve interpreting." })}{existing ? ` ${tx({ ko: "(이미 보냈습니다. 고쳐서 다시 보낼 수 있습니다)", en: "(sent — you can update it)" })}` : ""}</p>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate({ meetingId: m.id, meetingHeld: held, matchFit: fit, translationQuality: tq, translationProblems: problems, comment }); }}>
          <Field label={tx({ ko: "미팅이 실제로 진행됐나요?", en: "Did the meeting actually take place?" })}>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant={held ? "default" : "outline"} onClick={() => setHeld(true)}>{tx({ ko: "예", en: "Yes" })}</Button>
              <Button type="button" size="sm" variant={!held ? "default" : "outline"} onClick={() => setHeld(false)}>{tx({ ko: "아니요", en: "No" })}</Button>
            </div>
          </Field>
          <div><p id={`fit-${m.id}`} className="mb-1.5 text-sm font-medium">{tx({ ko: "상대가 우리와 잘 맞았나요?", en: "Was the counterpart a good fit?" })}</p><Scale id={`fit-${m.id}`} value={fit} onChange={setFit} /></div>
          <div><p id={`tq-${m.id}`} className="mb-1.5 text-sm font-medium">{tx({ ko: "AI 통역은 어땠나요?", en: "How was the AI interpreting?" })}</p><Scale id={`tq-${m.id}`} value={tq} onChange={setTq} /></div>
          <Field label={tx({ ko: "통역이 틀렸던 부분 (선택)", en: "What did the interpreting get wrong? (optional)" })} htmlFor={`tp-${m.id}`} hint={tx({ ko: "예: '1,500개'를 '15,000개'로 들음, 성분명이 이상하게 번역됨", en: "e.g. heard 1,500 as 15,000; ingredient name translated oddly" })}>
            <Textarea id={`tp-${m.id}`} rows={2} value={problems} onChange={(e) => setProblems(e.target.value)} />
          </Field>
          <Field label={tx({ ko: "기타 의견 (선택)", en: "Anything else? (optional)" })} htmlFor={`cm-${m.id}`}><Textarea id={`cm-${m.id}`} rows={2} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
          <Button type="submit" disabled={save.isPending}>{existing ? tx({ ko: "다시 보내기", en: "Update" }) : tx({ ko: "보내기", en: "Send" })}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
