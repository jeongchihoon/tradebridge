"use client";
/**
 * Operator data export (admin only — the server rejects everyone else).
 * One CSV per table (opens in Excel, Korean text kept) or everything as one JSON file. Each download is audited.
 */
import * as React from "react";
import { Download, FileJson } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { PageHeader, QueryState } from "@/components/shared";
import type { CollectionName } from "@/types/domain";
import { toast } from "sonner";

const NAMES: Partial<Record<CollectionName, { ko: string; en: string }>> = {
  profiles: { ko: "회원", en: "Users" }, companies: { ko: "수출기업", en: "Exporters" }, buyers: { ko: "바이어", en: "Buyers" },
  products: { ko: "제품", en: "Products" }, meetings: { ko: "미팅", en: "Meetings" }, meeting_messages: { ko: "미팅 메시지", en: "Meeting messages" },
  meeting_consents: { ko: "통역 동의", en: "Consents" }, transcripts: { ko: "자막(대본)", en: "Transcripts" }, meeting_summaries: { ko: "회의록", en: "Meeting notes" },
  extracted_trade_terms: { ko: "거래조건 후보", en: "Trade terms" }, deals: { ko: "거래", en: "Deals" }, deal_activities: { ko: "거래 기록", en: "Deal activity" },
  quotation_requests: { ko: "견적", en: "Quotes" }, sample_requests: { ko: "샘플", en: "Samples" }, tasks: { ko: "할 일", en: "Tasks" },
  rewards: { ko: "미팅 보상", en: "Rewards" }, notifications: { ko: "알림", en: "Notifications" }, buyer_demands: { ko: "구매 수요", en: "Sourcing needs" },
  verification_records: { ko: "검증 기록", en: "Verification" }, meeting_feedback: { ko: "미팅 평가", en: "Feedback" }, agent_suggestions: { ko: "AI 비서 제안", en: "Assistant drafts" }, onboarding_progress: { ko: "가입 설정 진행", en: "Setup progress" }, saved_partners: { ko: "저장한 상대", en: "Saved partners" },
  favorites: { ko: "관심 제품", en: "Saved products" }, matches: { ko: "운영팀 추천", en: "Introductions" }, audit_logs: { ko: "감사 기록", en: "Audit log" },
  usage_logs: { ko: "AI 사용량", en: "AI usage" }, glossary_terms: { ko: "용어집", en: "Glossary" },
};

function toCsv(rows: Record<string, unknown>[]): string {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const cell = (v: unknown) => {
    const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n");
}

function save(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DataExport() {
  const tx = useTx();
  const { client } = useSession();
  const q = useOp("admin.exportSummary");
  const [busy, setBusy] = React.useState<string | null>(null);
  const day = new Date().toISOString().slice(0, 10);
  const one = async (table: CollectionName) => {
    setBusy(table);
    try {
      const r = await client.call("admin.exportTable", { table });
      save(`tradebridge-${table}-${day}.csv`, toCsv(r.rows), "text/csv;charset=utf-8");
      if (r.truncated) toast.warning(tx({ ko: "행이 많아 일부만 내보냈습니다", en: "Only part of the rows were exported" }));
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  };
  const all = async () => {
    setBusy("ALL");
    try {
      const tables = (q.data ?? []).map((x) => x.table);
      const out: Record<string, unknown> = { exportedAt: new Date().toISOString() };
      for (const t of tables) out[t] = (await client.call("admin.exportTable", { table: t })).rows;
      save(`tradebridge-all-${day}.json`, JSON.stringify(out, null, 1), "application/json");
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  };
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={tx({ ko: "데이터 내보내기", en: "Data export" })}
        actions={<Button onClick={all} disabled={!!busy || !q.data} data-testid="export-all"><FileJson />{busy === "ALL" ? tx({ ko: "모으는 중…", en: "Collecting…" }) : tx({ ko: "전체 내려받기 (JSON)", en: "Download all (JSON)" })}</Button>} />
      <p className="mb-4 text-sm text-muted-foreground">{tx({ ko: "관리자만 쓸 수 있습니다. 내려받을 때마다 감사 기록에 남습니다.", en: "Admins only. Every download is recorded in the audit log." })}</p>
      <QueryState q={q}>
        {(rows) => (
          <Card className="divide-y overflow-hidden">
            {rows.map((r) => (
              <div key={r.table} className="flex items-center gap-4 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium">{NAMES[r.table] ? tx(NAMES[r.table]!) : r.table}</p>
                  <p className="text-sm text-muted-foreground">{r.table} · {r.rows.toLocaleString()}{tx({ ko: "건", en: " rows" })}</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => one(r.table)} disabled={!!busy || r.rows === 0} data-testid={`export-${r.table}`}>
                  <Download />{busy === r.table ? tx({ ko: "내려받는 중…", en: "Downloading…" }) : "CSV"}
                </Button>
              </div>
            ))}
          </Card>
        )}
      </QueryState>
    </div>
  );
}
