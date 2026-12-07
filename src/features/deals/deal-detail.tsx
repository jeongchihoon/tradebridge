"use client";
import * as React from "react";
import Link from "next/link";
import { CheckCircle2, FileText } from "lucide-react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card, CardContent, CardHeader, CardTitle, Input, Select, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { DealStageBadge, DemoBadge, ErrorState, FileUpload, LoadingRows, MeetingStatusBadge, PageHeader, PartyName, useFmt, RoleName } from "@/components/shared";
import { DEAL_STAGES, DEAL_STAGE_LABELS, TRADE_TERM_LABELS } from "@/config/catalog";
import { UPLOAD_LIMITS } from "@/lib/validation/schemas";
import type { DealStage, TradeTermField } from "@/types/domain";

const QUOTE_STATUS_LABELS = {
  REQUESTED: { ko: "요청됨", en: "Requested", ja: "依頼済み" },
  QUOTED: { ko: "견적 도착", en: "Quoted", ja: "見積あり" },
  ACCEPTED: { ko: "수락함", en: "Accepted", ja: "承諾済み" },
  DECLINED: { ko: "거절됨", en: "Declined", ja: "辞退" },
} as const;
const SAMPLE_STATUS_LABELS = {
  REQUESTED: { ko: "요청됨", en: "Requested", ja: "依頼済み" },
  APPROVED: { ko: "승인됨", en: "Approved", ja: "承認済み" },
  SHIPPED: { ko: "발송됨", en: "Shipped", ja: "発送済み" },
  DELIVERED: { ko: "도착함", en: "Delivered", ja: "到着" },
  DECLINED: { ko: "거절됨", en: "Declined", ja: "辞退" },
} as const;

export function DealDetailView({ id }: { id: string }) {
  const tx = useTx();
  const f = useFmt();
  const { actor } = useSession();
  const q = useOp("deals.get", { id });
  const companies = useOp("companies.list");
  const buyers = useOp("buyers.list");
  const products = useOp("products.list", {});
  const meetings = useOp("meetings.list");
  const stage = useMutate("deals.stage", { success: tx({ ko: "단계를 변경했습니다", en: "Stage updated" }) });
  const terms = useMutate("deals.terms", { success: tx({ ko: "주요 조건을 저장했습니다", en: "Key terms saved" }) });
  const note = useMutate("deals.note");
  const createTask = useMutate("tasks.create");
  const updateTask = useMutate("tasks.update");
  const sampleStatus = useMutate("samples.status", { success: tx({ ko: "샘플 상태를 변경했습니다", en: "Sample updated" }) });
  const quoteRespond = useMutate("quotes.respond", { success: tx({ ko: "견적을 처리했습니다", en: "Quote updated" }) });
  const [noteText, setNoteText] = React.useState("");
  const [taskTitle, setTaskTitle] = React.useState("");
  const [taskDue, setTaskDue] = React.useState("");
  const [kt, setKt] = React.useState<Record<string, string> | null>(null);
  const [quotePrice, setQuotePrice] = React.useState<Record<string, string>>({});
  if (q.isLoading) return <LoadingRows />;
  if (!q.data) return <ErrorState error={q.error} />;
  const { deal: d, activities, tasks, samples, quotes } = q.data;
  const keyTerms = kt ?? (d.keyTerms as Record<string, string>);
  const company = companies.data?.find((c) => c.id === d.companyId);
  const buyer = buyers.data?.find((b) => b.id === d.buyerId);
  const isExporter = actor!.role === "EXPORTER";
  const isParty = actor!.role !== "ADMIN";
  const myConfirmed = (d.orderConfirmedBy ?? []).includes(actor!.role);
  const pname = (pid: string) => products.data?.find((p) => p.id === pid)?.nameEn ?? pid.slice(0, 8);
  const fields: TradeTermField[] = ["product", "unitPrice", "currency", "quantity", "moq", "incoterms", "deliveryDate", "leadTime", "paymentTerms", "requiredDocuments", "exclusivity"];

  return (
    <div>
      <PageHeader title={d.title} description={`${company?.nameEn ?? ""} ↔ ${buyer?.companyName ?? ""}`} actions={<>
        <DemoBadge show={d.isDemo} /><DealStageBadge stage={d.stage} />
        {isParty && <Select className="w-44" aria-label="stage" value={d.stage} onChange={(e) => {
          const s = e.target.value as DealStage;
          if (s === "CLOSED") { const r = window.prompt("WON / LOST", "WON")?.toUpperCase(); if (r === "WON" || r === "LOST") stage.mutate({ id: d.id, stage: s, closedReason: r }); return; }
          stage.mutate({ id: d.id, stage: s });
        }}>{DEAL_STAGES.map((s) => <option key={s} value={s}>{tx(DEAL_STAGE_LABELS[s])}</option>)}</Select>}
        {isParty && d.stage !== "ORDER_CONFIRMED" && d.stage !== "CLOSED" && <Button onClick={() => stage.mutate({ id: d.id, stage: "ORDER_CONFIRMED" })} disabled={myConfirmed} data-testid="confirm-order"><CheckCircle2 />{myConfirmed ? tx({ ko: "상대방 확인 대기", en: "Waiting for other party" }) : tx({ ko: "주문 확정 확인", en: "Confirm order" })}</Button>}
      </>} />
      <p className="mb-4 text-xs text-muted-foreground">{tx({ ko: "주문 확정 확인", en: "Order confirmed by" })}: <PartyName role="EXPORTER" /> {(d.orderConfirmedBy ?? []).includes("EXPORTER") ? "✓" : "–"} · <PartyName role="BUYER" /> {(d.orderConfirmedBy ?? []).includes("BUYER") ? "✓" : "–"} · {tx({ ko: "결제·통관·전자계약은 이 MVP 범위가 아닙니다.", en: "Payments, customs and e-contracts are not part of the service yet." })}</p>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between"><CardTitle>{tx({ ko: "주요 거래조건", en: "Key terms" })}</CardTitle>{isParty && kt && <Button size="sm" onClick={() => { terms.mutate({ id: d.id, keyTerms: Object.fromEntries(Object.entries(kt).filter(([, v]) => v)) }); setKt(null); }}>{tx({ ko: "저장", en: "Save" })}</Button>}</CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {fields.map((k) => (
                <label key={k} className="text-xs"><span className="text-muted-foreground">{tx(TRADE_TERM_LABELS[k])}</span>
                  <Input className="mt-1 h-8" disabled={!isParty} value={keyTerms[k] ?? ""} onChange={(e) => setKt({ ...keyTerms, [k]: e.target.value })} /></label>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "견적 요청", en: "Quotation requests" })}</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {quotes.length === 0 && <p className="text-muted-foreground">-</p>}
              {quotes.map((qq) => (
                <div key={qq.id} className="rounded-md border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{pname(qq.productId)} × {f.num(qq.quantity)} · {qq.incoterm} {qq.destination}</span><Badge tone={qq.status === "ACCEPTED" ? "success" : qq.status === "QUOTED" ? "primary" : qq.status === "DECLINED" ? "outline" : "warning"}>{tx(QUOTE_STATUS_LABELS[qq.status])}</Badge></div>
                  <p className="mt-1 text-xs text-muted-foreground">{tx({ ko: "희망가", en: "Target" })} {qq.targetPrice ? f.money(qq.targetPrice, qq.currency) : "-"}{qq.quotedUnitPrice ? ` · ${tx({ ko: "견적가", en: "Quoted" })} ${f.money(qq.quotedUnitPrice, qq.currency)}` : ""}{qq.quotedLeadTimeDays ? ` · ${qq.quotedLeadTimeDays}d` : ""}{qq.note ? ` · ${qq.note}` : ""}</p>
                  {isExporter && qq.status === "REQUESTED" && (
                    <div className="mt-2 flex gap-2"><Input className="h-8 w-32" type="number" step="0.01" placeholder={tx({ ko: "단가", en: "Unit price" })} value={quotePrice[qq.id] ?? ""} onChange={(e) => setQuotePrice({ ...quotePrice, [qq.id]: e.target.value })} aria-label="quote unit price" />
                      <Button size="sm" onClick={() => quoteRespond.mutate({ id: qq.id, status: "QUOTED", quotedUnitPrice: Number(quotePrice[qq.id]), quotedLeadTimeDays: 30 })} disabled={!quotePrice[qq.id]} data-testid="send-quote">{tx({ ko: "견적 전달", en: "Send quote" })}</Button></div>
                  )}
                  {actor!.role === "BUYER" && qq.status === "QUOTED" && <div className="mt-2 flex gap-2"><Button size="sm" onClick={() => quoteRespond.mutate({ id: qq.id, status: "ACCEPTED" })}>{tx({ ko: "수락", en: "Accept" })}</Button><Button size="sm" variant="outline" onClick={() => quoteRespond.mutate({ id: qq.id, status: "DECLINED" })}>{tx({ ko: "거절", en: "Decline" })}</Button></div>}
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "샘플 요청", en: "Sample requests" })}</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {samples.length === 0 && <p className="text-muted-foreground">-</p>}
              {samples.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
                  <span>{pname(s.productId)} × {s.quantity}<span className="block text-xs text-muted-foreground">{s.shippingAddress}{s.trackingNo ? ` · #${s.trackingNo}` : ""}</span></span>
                  <div className="flex items-center gap-2"><Badge tone={s.status === "DELIVERED" ? "success" : "primary"}>{tx(SAMPLE_STATUS_LABELS[s.status])}</Badge>
                    {isExporter && s.status === "REQUESTED" && <Button size="sm" variant="outline" onClick={() => sampleStatus.mutate({ id: s.id, status: "APPROVED" })}>{tx({ ko: "승인", en: "Approve" })}</Button>}
                    {isExporter && (s.status === "REQUESTED" || s.status === "APPROVED") && <Button size="sm" onClick={() => { const t = window.prompt(tx({ ko: "운송장 번호", en: "Tracking number" })) ?? ""; sampleStatus.mutate({ id: s.id, status: "SHIPPED", trackingNo: t }); }} data-testid="ship-sample">{tx({ ko: "발송 처리", en: "Mark shipped" })}</Button>}
                    {actor!.role === "BUYER" && s.status === "SHIPPED" && <Button size="sm" onClick={() => sampleStatus.mutate({ id: s.id, status: "DELIVERED" })}>{tx({ ko: "수령 확인", en: "Mark received" })}</Button>}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "상태 변경 이력", en: "Activity" })}</CardTitle></CardHeader>
            <CardContent>
              {isParty && <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (noteText.trim()) note.mutate({ id: d.id, body: noteText }, { onSuccess: () => setNoteText("") }); }}><Textarea rows={1} className="min-h-9" placeholder={tx({ ko: "메모 추가", en: "Add a note" })} value={noteText} onChange={(e) => setNoteText(e.target.value)} /><Button type="submit" size="sm">{tx({ ko: "추가", en: "Add" })}</Button></form>}
              <ol className="relative space-y-3 border-l pl-4">
                {activities.map((a) => (
                  <li key={a.id} className="text-sm"><span className="absolute -left-1.5 mt-1.5 size-3 rounded-full border-2 border-card bg-primary" />
                    <p>{a.body}{a.toStage && <span className="ml-2"><DealStageBadge stage={a.toStage} /></span>}</p>
                    <p className="text-xs text-muted-foreground">{a.actorName} (<RoleName role={a.actorRole} />) · {f.dt(a.createdAt)}</p></li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "거래 상대방 · 제품", en: "Parties & products" })}</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>{company?.brandName} <span className="text-xs text-muted-foreground">({company?.contact.name})</span></p>
              <p><Link href={`/app/buyers/${d.buyerId}`} className="hover:underline">{buyer?.companyName}</Link> <span className="text-xs text-muted-foreground">({buyer?.contact.name})</span></p>
              <div className="border-t pt-2">{d.productIds.map((p) => <p key={p} className="text-xs">• {pname(p)}</p>)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "미팅 이력", en: "Meetings" })}</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {(meetings.data ?? []).filter((m) => d.meetingIds.includes(m.id)).map((m) => <Link key={m.id} href={`/app/meetings/${m.id}`} className="flex items-center justify-between text-xs hover:underline"><span>{f.dt(m.scheduledAt ?? m.createdAt)}</span><MeetingStatusBadge status={m.status} /></Link>)}
              {d.meetingIds.length === 0 && <p className="text-xs text-muted-foreground">-</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "다음 할 일", en: "Next steps" })}</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {tasks.map((t) => <label key={t.id} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={t.done} disabled={!isParty} onChange={(e) => updateTask.mutate({ id: t.id, done: e.target.checked })} /><span className={t.done ? "line-through text-muted-foreground" : ""}>{t.title}<span className="block text-xs text-muted-foreground"><PartyName role={t.ownerRole} /> · {f.d(t.dueDate)}</span></span></label>)}
              {isParty && <form className="flex flex-col gap-2 border-t pt-2" onSubmit={(e) => { e.preventDefault(); if (taskTitle.trim()) createTask.mutate({ dealId: d.id, title: taskTitle, ownerRole: actor!.role as "EXPORTER", dueDate: taskDue ? new Date(taskDue).toISOString() : null }, { onSuccess: () => setTaskTitle("") }); }}>
                <Input placeholder={tx({ ko: "업무 추가(담당: 나)", en: "Add task (owner: me)" })} value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} />
                <div className="flex gap-2"><Input type="date" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} aria-label="due" /><Button size="sm" type="submit">{tx({ ko: "추가", en: "Add" })}</Button></div>
              </form>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "관련 파일", en: "Files" })}</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {d.files.map((fl) => <a key={fl.name + fl.size} href={fl.url} download={fl.name} className="flex items-center gap-2 text-xs text-accent hover:underline"><FileText className="size-4" />{fl.name}</a>)}
              {isParty && <FileUpload kind="document" accept={UPLOAD_LIMITS.docTypes} label={tx({ ko: "파일 첨부", en: "Attach file" })} onFile={(file) => note.mutate({ id: d.id, body: `File: ${file.name}`, file })} />}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
