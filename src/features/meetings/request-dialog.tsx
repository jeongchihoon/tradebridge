"use client";
import * as React from "react";
import { assemble } from "es-hangul";
import { useRouter } from "next/navigation";
import { CalendarPlus, Plus, Trash2 } from "lucide-react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { buyerRequestLanguage, REQUEST_LANGUAGES } from "@/config/request-languages";

function defaultSlot(daysAhead: number) {
  const d = new Date(Date.now() + daysAhead * 86400_000);
  d.setMinutes(0, 0, 0);
  d.setHours(10);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export function MeetingRequestDialog({ companyId, buyerId, counterpartName, defaultProductIds = [], replacementForMeetingId, trigger, onSent }: {
  companyId: string; buyerId: string; counterpartName: string; defaultProductIds?: string[]; replacementForMeetingId?: string; trigger?: React.ReactNode;
  /** Called instead of opening the meeting page after the request is sent (e.g. during setup). */
  onSent?: (meetingId: string) => void;
}) {
  const tx = useTx();
  const { actor } = useSession();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const products = useOp("products.list", { companyId }, { enabled: open });
  const buyer = useOp("buyers.get", { id: buyerId }, { enabled: open });
  const [productIds, setProductIds] = React.useState<string[]>(defaultProductIds);
  const composing = React.useRef(false);
  const messageInput = React.useRef<HTMLTextAreaElement>(null);
  const [needsComposition, setNeedsComposition] = React.useState(false);
  const [slots, setSlots] = React.useState<string[]>([defaultSlot(2), defaultSlot(3)]);
  const [duration, setDuration] = React.useState(30);
  const [err, setErr] = React.useState<string | null>(null);
  const browserTz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";

  const m = useMutate("meetings.request", {
    success: tx({ ko: "미팅·사전 채팅 신청을 저장했습니다", en: "Meeting and pre-chat request saved" }),
    onSuccess: (mt) => { setOpen(false); if (onSent) onSent(mt.id); else router.push(`/app/meetings/${mt.id}`); },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (composing.current) { setErr(tx({ ko: "한글 입력을 마친 뒤 요청을 보내 주세요.", en: "Finish composing your message before sending." })); return; }
    const message = String(new FormData(e.currentTarget as HTMLFormElement).get("message") ?? "").normalize("NFC");
    if (!message.trim()) { setErr(tx({ ko: "요청 메시지를 입력하세요", en: "Write a message" })); return; }
    const proposals = slots.filter(Boolean).map((s) => ({ startsAt: new Date(s).toISOString(), durationMin: duration }));
    if (!proposals.length) { setErr(tx({ ko: "희망 시간을 1개 이상 제안하세요", en: "Propose at least one time" })); return; }
    if (proposals.some((p) => new Date(p.startsAt) <= new Date())) { setErr(tx({ ko: "미래 시간만 제안할 수 있습니다", en: "Times must be in the future" })); return; }
    m.mutate({ companyId, buyerId, productIds, message, proposals, replacementForMeetingId });
  };

  const weekdays = tx({ ko: "일,월,화,수,목,금,토", en: "Sun,Mon,Tue,Wed,Thu,Fri,Sat" }).split(",");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button size="sm"><CalendarPlus />{tx({ ko: "미팅 요청", en: "Request meeting" })}</Button>}</DialogTrigger>
      <DialogContent title={tx({ ko: `${counterpartName}에 미팅 요청`, en: `Request a meeting with ${counterpartName}`, ja: `${counterpartName}に商談を依頼` })} description={tx({ ko: "가능한 시간을 제안해 주세요. 상대방에게는 현지 시간으로 표시됩니다.", en: "Propose times that work for you. The other person sees them in their local time." })}>
        <form className="space-y-4" onSubmit={submit}>
          <p className="rounded-md bg-muted p-3 text-sm">{tx({ ko: "미팅 신청에 사전 번역 채팅이 포함됩니다. 데모에서는 모의 결제로 열리고, 운영에서는 결제 확인 후 상대에게 요청이 전달됩니다. 결제 안내는 운영팀이 별도로 드립니다.", en: "Pre-meeting translated chat is included with the meeting. Demo requests use simulated payment; live requests reach the other side after payment is verified. Our team will send payment instructions separately.", ja: "商談には事前翻訳チャットが含まれます。デモでは模擬決済、運用では決済確認後に相手へ依頼が届きます。" })}</p>
          <Field label={tx({ ko: "상담 희망 제품", en: "Products to discuss" })}>
            <div className="max-h-36 space-y-1 overflow-y-auto rounded-md border p-2">
              {(products.data ?? []).map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={productIds.includes(p.id)} onChange={(e) => setProductIds(e.target.checked ? [...productIds, p.id] : productIds.filter((x) => x !== p.id))} />
                  {p.nameEn} <span className="text-xs text-muted-foreground">({p.name})</span>
                </label>
              ))}
              {products.isLoading && <p className="text-xs text-muted-foreground">…</p>}
            </div>
          </Field>
          <Field label={tx({ ko: "요청 메시지", en: "Message" })} htmlFor="req-msg" hint={tx({ ko: "편한 언어로 작성하세요. 상대방은 원문과 번역을 확인할 수 있습니다.", en: "Write in your preferred language. The other person can read the original and a translation." })}>
            <Textarea ref={messageInput} id="req-msg" name="message" defaultValue="" onChange={(event) => setNeedsComposition(/[ㄱ-ㅎ][ㅏ-ㅣ]/.test(event.target.value))} onCompositionStart={() => { composing.current = true; }} onCompositionEnd={(event) => { composing.current = false; setNeedsComposition(/[ㄱ-ㅎ][ㅏ-ㅣ]/.test(event.currentTarget.value)); }} maxLength={2000} placeholder={tx({ ko: "미팅 목적과 관심 조건을 간단히 적어주세요.", en: "Briefly describe the purpose and terms of interest." })} />
          </Field>
          {needsComposition && <div className="space-y-2 rounded-md bg-muted p-3 text-[15px]">
            <p>{tx({ ko: "한글이 자음과 모음으로 나뉘어 보이나요? 조합한 뒤 내용을 확인해 주세요.", en: "Are Korean letters appearing separately? Combine them, then check your message." })}</p>
            <Button type="button" variant="outline" onClick={() => {
              if (composing.current || !messageInput.current) return;
              messageInput.current.value = messageInput.current.value.replace(/[ㄱ-ㅎㅏ-ㅣ]+/g, (letters) => assemble([...letters]));
              setNeedsComposition(false);
              messageInput.current.focus();
            }}>{tx({ ko: "한글 조합", en: "Combine Korean letters" })}</Button>
          </div>}
          {buyer.data && <p className="text-[15px] text-muted-foreground">{tx({ ko: "상대방 기본 번역 언어", en: "Default translation for the recipient" })} · {tx(REQUEST_LANGUAGES[actor?.role === "BUYER" ? "ko" : buyerRequestLanguage(buyer.data.country, buyer.data.language)])}</p>}
          {buyer.data && (
            <p className="rounded-md bg-muted p-2 text-xs text-muted-foreground">
              {tx({ ko: "바이어 미팅 가능 시간", en: "Buyer availability" })} ({buyer.data.timezone}): {buyer.data.availability.map((a) => `${weekdays[a.weekday]} ${a.startHour}–${a.endHour}h`).join(", ") || "-"}
            </p>
          )}
          <Field label={tx({ ko: `희망 시간 제안 (브라우저 시간대: ${browserTz})`, en: `Proposed times (your browser time zone: ${browserTz})`, ja: `候補の日時（ブラウザのタイムゾーン：${browserTz}）` })}>
            <div className="space-y-2">
              {slots.map((s, i) => (
                <div key={i} className="flex gap-2">
                  <Input type="datetime-local" aria-label={`slot ${i + 1}`} value={s} onChange={(e) => setSlots(slots.map((x, j) => (j === i ? e.target.value : x)))} />
                  <Button type="button" variant="ghost" size="icon" aria-label="Remove" onClick={() => setSlots(slots.filter((_, j) => j !== i))} disabled={slots.length === 1}><Trash2 /></Button>
                </div>
              ))}
              {slots.length < 3 && <Button type="button" variant="outline" size="sm" onClick={() => setSlots([...slots, defaultSlot(4)])}><Plus />{tx({ ko: "시간 추가", en: "Add time" })}</Button>}
            </div>
          </Field>
          <Field label={tx({ ko: "미팅 길이", en: "Duration" })} htmlFor="dur">
            <Select id="dur" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
              {[30, 45, 60].map((d) => <option key={d} value={d}>{tx({ ko: `${d}분`, en: `${d} min`, ja: `${d}分` })}</option>)}
            </Select>
          </Field>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>{tx({ ko: "취소", en: "Cancel" })}</Button>
            <Button type="submit" disabled={m.isPending} data-testid="submit-meeting-request">{tx({ ko: "미팅·사전 채팅 신청", en: "Request meeting and pre-chat" })}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
