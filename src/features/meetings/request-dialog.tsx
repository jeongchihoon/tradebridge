"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Plus, Trash2 } from "lucide-react";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Field, Input, Select, Textarea } from "@/components/ui/primitives";

function defaultSlot(daysAhead: number) {
  const d = new Date(Date.now() + daysAhead * 86400_000);
  d.setMinutes(0, 0, 0);
  d.setHours(10);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export function MeetingRequestDialog({ companyId, buyerId, counterpartName, defaultProductIds = [], replacementForMeetingId, trigger }: {
  companyId: string; buyerId: string; counterpartName: string; defaultProductIds?: string[]; replacementForMeetingId?: string; trigger?: React.ReactNode;
}) {
  const tx = useTx();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const products = useOp("products.list", { companyId }, { enabled: open });
  const buyer = useOp("buyers.get", { id: buyerId }, { enabled: open });
  const [productIds, setProductIds] = React.useState<string[]>(defaultProductIds);
  const [message, setMessage] = React.useState("");
  const [slots, setSlots] = React.useState<string[]>([defaultSlot(2), defaultSlot(3)]);
  const [duration, setDuration] = React.useState(30);
  const [err, setErr] = React.useState<string | null>(null);
  const browserTz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";

  const m = useMutate("meetings.request", {
    success: tx({ ko: "미팅 요청을 보냈습니다", en: "Meeting request sent" }),
    onSuccess: (mt) => { setOpen(false); router.push(`/app/meetings/${mt.id}`); },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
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
      <DialogContent title={tx({ ko: `${counterpartName}에 미팅 요청`, en: `Request a meeting with ${counterpartName}` })} description={tx({ ko: "시간은 UTC로 저장되고 상대방의 시간대로 표시됩니다.", en: "Times are stored in UTC and shown in each party's time zone." })}>
        <form className="space-y-4" onSubmit={submit}>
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
          <Field label={tx({ ko: "요청 메시지", en: "Message" })} htmlFor="req-msg">
            <Textarea id="req-msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} placeholder={tx({ ko: "미팅 목적과 관심 조건을 간단히 적어주세요.", en: "Briefly describe the purpose and terms of interest." })} />
          </Field>
          {buyer.data && (
            <p className="rounded-md bg-muted p-2 text-xs text-muted-foreground">
              {tx({ ko: "바이어 미팅 가능 시간", en: "Buyer availability" })} ({buyer.data.timezone}): {buyer.data.availability.map((a) => `${weekdays[a.weekday]} ${a.startHour}–${a.endHour}h`).join(", ") || "-"}
            </p>
          )}
          <Field label={tx({ ko: `희망 시간 제안 (브라우저 시간대: ${browserTz})`, en: `Proposed times (your browser time zone: ${browserTz})` })}>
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
              {[30, 45, 60].map((d) => <option key={d} value={d}>{d} min</option>)}
            </Select>
          </Field>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>{tx({ ko: "취소", en: "Cancel" })}</Button>
            <Button type="submit" disabled={m.isPending} data-testid="submit-meeting-request">{tx({ ko: "요청 보내기", en: "Send request" })}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
