"use client";
/**
 * "AI 비서가 준비했어요": what the post-meeting agent prepared, as a compact list.
 * Each item is one line with its main button; tap the line to see exactly what goes out and edit it.
 * Things already done (to-dos, reminders) fold into one "처리함" line.
 */
import * as React from "react";
import { CheckCircle2, ChevronDown, FileText, MessageSquare, Receipt, RefreshCw, Sparkles, CalendarPlus, ListTodo, BellRing } from "lucide-react";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Badge, Card, Input, Label, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingRows, useFmt, useNow } from "@/components/shared";
import type { AgentActionKind, AgentSuggestion } from "@/types/domain";
import { cn } from "@/lib/utils";

const RECENT_MS = 3 * 86400_000;
const KIND_ICON: Record<AgentActionKind, React.ComponentType<{ className?: string }>> = {
  SEND_DOCUMENTS: FileText, SEND_QUOTE: Receipt, SEND_MESSAGE: MessageSquare, PROPOSE_MEETING: CalendarPlus, CREATE_TASK: ListTodo, REMIND: BellRing,
};

export function AgentPanel({ meetingId, showRerun = false }: { meetingId?: string; showRerun?: boolean }) {
  const tx = useTx();
  const q = useOp("agent.list", meetingId ? { meetingId } : {}, { refetchInterval: 30_000 });
  const rerun = useMutate("agent.run", { success: tx({ ko: "미팅 내용을 다시 살펴봤습니다", en: "Looked at the meeting again" }) });
  const nowValue = useNow(60_000);
  const [showDone, setShowDone] = React.useState(false);
  if (q.isLoading) return <LoadingRows rows={2} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const all = q.data ?? [];
  const now = new Date(nowValue).getTime();
  const asks = all.filter((s) => s.status === "PROPOSED" || s.status === "FAILED");
  const done = all.filter((s) => s.status === "DONE" && (meetingId || now - new Date(s.updatedAt).getTime() < RECENT_MS)).slice(0, 6);
  if (!asks.length && !done.length && !showRerun) return null;
  return (
    <Card className="overflow-hidden" data-testid="agent-panel">
      <div className="flex items-center justify-between gap-2 border-b px-5 py-3.5">
        <h2 id="agent-title" className="flex items-center gap-2 text-[15px] font-semibold">
          <Sparkles className="size-4 text-primary" aria-hidden />
          {tx({ ko: "AI 비서가 준비한 일", en: "Your assistant prepared" })}
          {asks.length > 0 && <Badge tone="primary">{asks.length}</Badge>}
        </h2>
        {showRerun && meetingId && (
          <Button variant="ghost" size="sm" onClick={() => rerun.mutate({ meetingId })} disabled={rerun.isPending}>
            <RefreshCw />{tx({ ko: "다시 살펴보기", en: "Look again" })}
          </Button>
        )}
      </div>
      {asks.length > 0 && <ul className="divide-y">{asks.map((s) => <AskRow key={s.id} s={s} />)}</ul>}
      {!asks.length && !done.length && (
        <p className="px-5 py-6 text-sm text-muted-foreground">{tx({ ko: "회의록이 만들어지면 다음 할 일을 준비합니다.", en: "Next steps appear once the notes are ready." })}</p>
      )}
      {done.length > 0 && (
        <div className="border-t">
          <button type="button" onClick={() => setShowDone(!showDone)} aria-expanded={showDone}
            className="flex w-full items-center gap-2 px-5 py-3 text-left text-sm text-muted-foreground hover:bg-muted/50">
            <CheckCircle2 className="size-4 text-success" aria-hidden />
            <span className="flex-1">{tx({ ko: `처리함 ${done.length}건`, en: `${done.length} done`, ja: `処理済み ${done.length}件` })}</span>
            <ChevronDown className={cn("size-4 transition-transform", showDone && "rotate-180")} aria-hidden />
          </button>
          {showDone && (
            <ul className="space-y-2 px-5 pb-4">
              {done.map((s) => (
                <li key={s.id} className="text-sm">
                  <p className="font-medium">{s.needsConfirm && s.result ? tx(s.result) : tx(s.title)}</p>
                  {((s.payload as { checklist?: string[] }).checklist ?? []).length > 0 && (
                    <ul className="mt-0.5 list-disc pl-5 text-muted-foreground">{((s.payload as { checklist?: string[] }).checklist ?? []).map((c) => <li key={c}>{c}</li>)}</ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}

function AskRow({ s }: { s: AgentSuggestion }) {
  const tx = useTx();
  const f = useFmt();
  const p = s.payload as Record<string, unknown>;
  const [open, setOpen] = React.useState(false);
  const [messageEn, setMessageEn] = React.useState(String(p.messageEn ?? ""));
  const [unitPrice, setUnitPrice] = React.useState(p.unitPrice != null ? String(p.unitPrice) : "");
  const [quantity, setQuantity] = React.useState(p.quantity != null ? String(p.quantity) : "");
  const act = useMutate("agent.act", { success: tx({ ko: "보냈습니다", en: "Sent" }) });
  const dismiss = useMutate("agent.act");
  const priceMissing = s.kind === "SEND_QUOTE" && !(Number(unitPrice) > 0);
  const send = () => act.mutate({
    id: s.id, decision: "accept",
    edits: {
      messageEn: messageEn !== p.messageEn ? messageEn : undefined,
      ...(s.kind === "SEND_QUOTE" ? { unitPrice: Number(unitPrice) || undefined, quantity: Number(quantity) || undefined } : {}),
    },
  });
  const Icon = KIND_ICON[s.kind] ?? Sparkles;
  const idBase = `agent-${s.id}`;
  const summary = s.kind === "SEND_DOCUMENTS" ? ((p.fileNames as string[]) ?? []).join(", ")
    : s.kind === "SEND_QUOTE" ? `${tx({ ko: String(p.productName), en: String(p.productNameEn) })} · ${priceMissing ? tx({ ko: "단가 필요", en: "price needed" }) : `${unitPrice} ${String(p.currency)}`} × ${Number(quantity || 0).toLocaleString()}`
      : s.kind === "PROPOSE_MEETING" ? ((p.slots as string[]) ?? []).slice(0, 2).map((t) => f.dt(t)).join(" / ")
        : tx(s.reason);
  return (
    <li data-testid="agent-suggestion">
      <div className="flex items-center gap-4 px-5 py-3.5">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-4 text-left">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><Icon className="size-[18px]" /></span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="truncate text-[15px] font-medium">{tx(s.title)}</span>
              {s.status === "FAILED" && <Badge tone="danger">{tx({ ko: "보내지 못함", en: "Not sent" })}</Badge>}
            </span>
            <span className="block truncate text-sm text-muted-foreground">{summary}</span>
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
        </button>
        <Button size="sm" onClick={send} disabled={act.isPending || priceMissing} data-testid="agent-accept">
          {s.kind === "PROPOSE_MEETING" ? tx({ ko: "제안하기", en: "Propose" }) : tx({ ko: "보내기", en: "Send" })}
        </Button>
      </div>
      {open && (
        <div className="space-y-3 bg-muted/40 px-5 py-4 text-[15px]">
          {s.status === "FAILED" && s.result && <p className="text-sm text-danger">{tx(s.result)}</p>}
          {s.kind === "SEND_QUOTE" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label htmlFor={`${idBase}-price`}>{tx({ ko: `단가 (${String(p.currency)})`, en: `Unit price (${String(p.currency)})` })}</Label><Input id={`${idBase}-price`} inputMode="decimal" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} /></div>
              <div><Label htmlFor={`${idBase}-qty`}>{tx({ ko: "수량", en: "Quantity" })}</Label><Input id={`${idBase}-qty`} inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} /></div>
            </div>
          )}
          {s.kind === "PROPOSE_MEETING" && <p className="text-sm">{((p.slots as string[]) ?? []).map((t) => f.dt(t)).join(" / ")}</p>}
          {(messageEn || s.kind === "SEND_MESSAGE") && (
            <div>
              <Label htmlFor={`${idBase}-msg`}>{tx({ ko: "바이어에게 보낼 글", en: "Message to the buyer" })}</Label>
              <Textarea id={`${idBase}-msg`} rows={4} value={messageEn} onChange={(e) => setMessageEn(e.target.value)} />
              {p.messageKo ? <p className="mt-1 text-sm text-muted-foreground">{tx({ ko: `(뜻) ${String(p.messageKo)}`, en: "" })}</p> : null}
            </div>
          )}
          {s.evidence.quote && <p className="text-sm text-muted-foreground">“{s.evidence.quote}”</p>}
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => dismiss.mutate({ id: s.id, decision: "dismiss" })} disabled={dismiss.isPending}>{tx({ ko: "안 보낼래요", en: "Don't send" })}</Button>
          </div>
        </div>
      )}
    </li>
  );
}
