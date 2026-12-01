"use client";
import * as React from "react";
import Link from "next/link";
import { Columns3, List } from "lucide-react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Card, Select, Table, Td, Th } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { DealStageBadge, DemoBadge, LoadingRows, PageHeader, useFmt } from "@/components/shared";
import { DEAL_STAGES, DEAL_STAGE_LABELS } from "@/config/catalog";
import type { Deal, DealStage } from "@/types/domain";

export function DealBoardView() {
  const tx = useTx();
  const f = useFmt();
  const { actor } = useSession();
  const [view, setView] = React.useState<"board" | "list">("board");
  const deals = useOp("deals.list");
  const companies = useOp("companies.list");
  const buyers = useOp("buyers.list");
  const stage = useMutate("deals.stage", { success: tx({ ko: "거래 단계를 변경했습니다", en: "Stage updated" }) });
  const [drag, setDrag] = React.useState<string | null>(null);
  const counterpart = (d: Deal) => actor!.role === "EXPORTER" ? buyers.data?.find((b) => b.id === d.buyerId)?.companyName : actor!.role === "BUYER" ? companies.data?.find((c) => c.id === d.companyId)?.brandName : d.title;
  const move = (d: Deal, s: DealStage) => {
    if (s === d.stage) return;
    if (s === "CLOSED") { const r = window.prompt(tx({ ko: "종료 사유: WON 또는 LOST", en: "Close reason: WON or LOST" }), "WON")?.toUpperCase(); if (r !== "WON" && r !== "LOST") return; stage.mutate({ id: d.id, stage: s, closedReason: r }); return; }
    stage.mutate({ id: d.id, stage: s });
  };
  const canMove = actor!.role !== "ADMIN";
  return (
    <div>
      <PageHeader title={tx({ ko: "거래 진행", en: "Deals" })} description={tx({ ko: "바이어별로 견적·샘플·주문까지 어디쯤 왔는지 보여줍니다. 주문 확정은 양쪽이 모두 확인해야 기록됩니다.", en: "Where each deal stands, from quote to sample to order. An order is recorded only when both sides confirm." })}
        actions={<div className="flex rounded-md border bg-card p-0.5">
          <Button size="sm" variant={view === "board" ? "secondary" : "ghost"} onClick={() => setView("board")}><Columns3 />{tx({ ko: "칸반", en: "Kanban", ja: "カンバン" })}</Button>
          <Button size="sm" variant={view === "list" ? "secondary" : "ghost"} onClick={() => setView("list")}><List />{tx({ ko: "리스트", en: "List" })}</Button>
        </div>} />
      {deals.isLoading ? <LoadingRows /> : view === "board" ? (
        <div className="flex gap-3 overflow-x-auto pb-4" data-testid="kanban">
          {DEAL_STAGES.map((s) => {
            const col = (deals.data ?? []).filter((d) => d.stage === s);
            return (
              <div key={s} className="w-64 shrink-0 rounded-lg bg-muted/60 p-2" onDragOver={(e) => canMove && e.preventDefault()} onDrop={() => { const d = deals.data?.find((x) => x.id === drag); if (d && canMove) move(d, s); setDrag(null); }}>
                <p className="mb-2 flex items-center justify-between px-1 text-xs font-medium">{tx(DEAL_STAGE_LABELS[s])}<span className="text-muted-foreground">{col.length}</span></p>
                <div className="space-y-2">
                  {col.map((d) => (
                    <Card key={d.id} draggable={canMove} onDragStart={() => setDrag(d.id)} className="cursor-grab p-3 active:cursor-grabbing">
                      <Link href={`/app/deals/${d.id}`} className="text-sm font-medium hover:underline">{counterpart(d) ?? d.title}</Link>
                      <p className="mt-1 text-xs text-muted-foreground">{f.d(d.updatedAt)}{d.estimatedValueUsd ? ` · ~${f.money(d.estimatedValueUsd, "USD")}` : ""}</p>
                      <div className="mt-2 flex items-center justify-between"><DemoBadge show={d.isDemo} />
                        {canMove && <Select className="h-7 w-32 text-xs" aria-label={tx({ ko: "단계 변경", en: "Move stage", ja: "段階を変更" })} value={d.stage} onChange={(e) => move(d, e.target.value as DealStage)}>{DEAL_STAGES.map((x) => <option key={x} value={x}>{tx(DEAL_STAGE_LABELS[x])}</option>)}</Select>}
                      </div>
                      {d.stage !== "ORDER_CONFIRMED" && (d.orderConfirmedBy ?? []).length === 1 && <p className="mt-1 text-[10px] text-warning">{tx({ ko: "주문 확정 대기", en: "Order confirmation pending" })} ({d.orderConfirmedBy![0]} ✓)</p>}
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card><Table>
          <thead><tr><Th>{tx({ ko: "거래", en: "Deal" })}</Th><Th>{tx({ ko: "단계", en: "Stage" })}</Th><Th>{tx({ ko: "주요 조건", en: "Key terms" })}</Th><Th>{tx({ ko: "최근 업데이트", en: "Updated" })}</Th></tr></thead>
          <tbody>{(deals.data ?? []).map((d) => (
            <tr key={d.id}><Td><Link className="font-medium hover:underline" href={`/app/deals/${d.id}`}>{counterpart(d) ?? d.title}</Link></Td><Td><DealStageBadge stage={d.stage} /></Td>
              <Td className="text-xs text-muted-foreground">{Object.entries(d.keyTerms).map(([k, v]) => `${k}: ${v}`).join(" · ") || "-"}</Td><Td className="text-xs">{f.dt(d.updatedAt)}</Td></tr>
          ))}</tbody>
        </Table></Card>
      )}
    </div>
  );
}
