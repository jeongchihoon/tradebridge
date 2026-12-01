"use client";
/**
 * "AI 비서가 준비했어요": what the post-meeting agent prepared.
 * Things that reach the buyer wait for one tap ("보내기"); the exporter can edit the text or price first.
 * Things it already did (to-dos, reminders) are listed below in one line each.
 */
import * as React from "react";
import { CheckCircle2, RefreshCw, Sparkles } from "lucide-react";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Badge, Card, Input, Label, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingRows, useFmt, useNow } from "@/components/shared";
import type { AgentSuggestion } from "@/types/domain";
import { AGENT_KIND_LABELS } from "./plan";

const RECENT_MS = 3 * 86400_000;

export function AgentPanel({ meetingId, showRerun = false }: { meetingId?: string; showRerun?: boolean }) {
  const tx = useTx();
  const q = useOp("agent.list", meetingId ? { meetingId } : {}, { refetchInterval: 30_000 });
  const rerun = useMutate("agent.run", { success: tx({ ko: "미팅 내용을 다시 살펴봤어요", en: "Looked at the meeting again" }) });
  const nowValue = useNow(60_000);
  if (q.isLoading) return <LoadingRows rows={2} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const all = q.data ?? [];
  const now = new Date(nowValue).getTime();
  const asks = all.filter((s) => s.status === "PROPOSED" || s.status === "FAILED");
  const done = all.filter((s) => s.status === "DONE" && (meetingId || now - new Date(s.updatedAt).getTime() < RECENT_MS)).slice(0, 6);
  if (!asks.length && !done.length && !showRerun) return null;
  return (
    <section aria-labelledby="agent-title" className="space-y-3" data-testid="agent-panel">
      <div className="flex items-center justify-between gap-3">
        <h2 id="agent-title" className="flex items-center gap-2 text-[15px] font-semibold text-muted-foreground">
          <Sparkles className="size-4 text-primary" aria-hidden />
          {tx({ ko: "AI 비서가 준비했어요", en: "Your assistant prepared" })}
        </h2>
        {showRerun && meetingId && (
          <Button variant="ghost" size="sm" onClick={() => rerun.mutate({ meetingId })} disabled={rerun.isPending}>
            <RefreshCw />{tx({ ko: "다시 살펴보기", en: "Look again" })}
          </Button>
        )}
      </div>
      {asks.map((s) => <AskCard key={s.id} s={s} />)}
      {!asks.length && showRerun && !done.length && (
        <Card className="p-5 text-[15px] text-muted-foreground">{tx({ ko: "회의록이 만들어지면 미팅 내용을 보고 다음 할 일을 준비해 드려요.", en: "Once the notes are ready, we'll prepare the next steps from the meeting." })}</Card>
      )}
      {done.length > 0 && (
        <Card className="divide-y overflow-hidden">
          {done.map((s) => (
            <div key={s.id} className="flex items-start gap-3 px-5 py-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
              <div className="min-w-0 flex-1">
                {/* Sent items lead with what happened ("견적을 보냈어요"); to-dos lead with the task. */}
                <p className="text-[15px]">{s.needsConfirm && s.result ? tx(s.result) : tx(s.title)}</p>
                <p className="text-sm text-muted-foreground">{s.needsConfirm ? tx(AGENT_KIND_LABELS[s.kind]) : s.result ? tx(s.result) : tx(AGENT_KIND_LABELS[s.kind])}</p>
                {((s.payload as { checklist?: string[] }).checklist ?? []).length > 0 && (
                  <ul className="mt-1 list-disc pl-5 text-sm text-muted-foreground">
                    {((s.payload as { checklist?: string[] }).checklist ?? []).map((c) => <li key={c}>{c}</li>)}
                  </ul>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}
    </section>
  );
}

function AskCard({ s }: { s: AgentSuggestion }) {
  const tx = useTx();
  const f = useFmt();
  const p = s.payload as Record<string, unknown>;
  const [editing, setEditing] = React.useState(false);
  const [messageEn, setMessageEn] = React.useState(String(p.messageEn ?? ""));
  const [unitPrice, setUnitPrice] = React.useState(p.unitPrice != null ? String(p.unitPrice) : "");
  const [quantity, setQuantity] = React.useState(p.quantity != null ? String(p.quantity) : "");
  const act = useMutate("agent.act", { success: tx({ ko: "보냈어요", en: "Sent" }) });
  const dismiss = useMutate("agent.act");
  const priceMissing = s.kind === "SEND_QUOTE" && !(Number(unitPrice) > 0);
  const send = () => act.mutate({
    id: s.id, decision: "accept",
    edits: {
      messageEn: messageEn !== p.messageEn ? messageEn : undefined,
      ...(s.kind === "SEND_QUOTE" ? { unitPrice: Number(unitPrice) || undefined, quantity: Number(quantity) || undefined } : {}),
    },
  });
  const idBase = `agent-${s.id}`;
  return (
    <Card className="p-5 sm:p-6" data-testid="agent-suggestion">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="outline">{tx(AGENT_KIND_LABELS[s.kind])}</Badge>
        {s.status === "FAILED" && <Badge tone="danger">{tx({ ko: "보내지 못함", en: "Not sent" })}</Badge>}
      </div>
      <h3 className="mt-2 text-[18px] font-semibold leading-snug tracking-tight">{tx(s.title)}</h3>
      {s.reason.ko && <p className="mt-1 text-[15px] text-foreground/80">{tx(s.reason)}</p>}
      {s.evidence.quote && <p className="mt-1 text-sm text-muted-foreground">“{s.evidence.quote}”</p>}
      {s.status === "FAILED" && s.result && <p className="mt-2 text-sm text-danger">{tx(s.result)}</p>}

      {/* What exactly will go out */}
      <div className="mt-4 space-y-2 rounded-lg bg-muted/50 p-4 text-[15px]">
        {s.kind === "SEND_DOCUMENTS" && <p><span className="text-muted-foreground">{tx({ ko: "보낼 파일", en: "Files" })}: </span>{((p.fileNames as string[]) ?? []).join(", ")}</p>}
        {s.kind === "SEND_QUOTE" && (
          editing ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label htmlFor={`${idBase}-price`}>{tx({ ko: `단가 (${String(p.currency)})`, en: `Unit price (${String(p.currency)})` })}</Label><Input id={`${idBase}-price`} inputMode="decimal" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} /></div>
              <div><Label htmlFor={`${idBase}-qty`}>{tx({ ko: "수량", en: "Quantity" })}</Label><Input id={`${idBase}-qty`} inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} /></div>
            </div>
          ) : (
            <p>
              {tx({ ko: String(p.productName), en: String(p.productNameEn) })} · {priceMissing ? <span className="text-danger">{tx({ ko: "단가를 정해 주세요", en: "Set a unit price" })}</span> : `${unitPrice} ${String(p.currency)}`} × {Number(quantity || 0).toLocaleString()} · {String(p.incoterm)} {String(p.destination ?? "")}
              {p.priceSource === "PRODUCT" && <span className="block text-sm text-muted-foreground">{tx({ ko: "등록하신 제품 단가로 채웠어요", en: "Filled from your registered price" })}</span>}
            </p>
          )
        )}
        {s.kind === "PROPOSE_MEETING" && (
          <p><span className="text-muted-foreground">{tx({ ko: "제안할 시간", en: "Times" })}: </span>{((p.slots as string[]) ?? []).map((t) => f.dt(t)).join(" / ")}</p>
        )}
        {editing ? (
          <div>
            <Label htmlFor={`${idBase}-msg`}>{tx({ ko: "바이어에게 보낼 글 (한국어로 고치셔도 번역해서 보내요)", en: "Message to the buyer" })}</Label>
            <Textarea id={`${idBase}-msg`} rows={4} value={messageEn} onChange={(e) => setMessageEn(e.target.value)} />
          </div>
        ) : messageEn ? (
          <div>
            <p className="whitespace-pre-line">{messageEn}</p>
            {p.messageKo ? <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{tx({ ko: `(뜻) ${String(p.messageKo)}`, en: "" })}</p> : null}
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={send} disabled={act.isPending || priceMissing} data-testid="agent-accept">
          {s.kind === "PROPOSE_MEETING" ? tx({ ko: "네, 제안해 주세요", en: "Yes, propose" }) : tx({ ko: "네, 보내 주세요", en: "Yes, send" })}
        </Button>
        <Button variant="outline" onClick={() => setEditing(!editing)}>{editing ? tx({ ko: "수정 끝", en: "Done editing" }) : tx({ ko: "수정", en: "Edit" })}</Button>
        <Button variant="ghost" onClick={() => dismiss.mutate({ id: s.id, decision: "dismiss" })} disabled={dismiss.isPending}>{tx({ ko: "괜찮아요", en: "No thanks" })}</Button>
      </div>
      {priceMissing && !editing && <p className="mt-2 text-sm text-muted-foreground">{tx({ ko: "'수정'을 눌러 단가를 넣으면 보낼 수 있어요.", en: "Tap 'Edit' to add a price." })}</p>}
    </Card>
  );
}

