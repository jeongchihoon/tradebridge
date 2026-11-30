"use client";
import * as React from "react";
import { CheckCircle2, CircleSlash, XCircle } from "lucide-react";
import { useOp, useTx } from "@/components/providers/app-providers";
import { Badge, Card, CardContent, CardHeader, CardTitle, Table, Td, Th } from "@/components/ui/primitives";
import { ErrorState, LoadingRows, PageHeader, useFmt } from "@/components/shared";

interface Health { mode: "demo" | "live"; checkedAt: string; integrations: { key: string; configured: boolean; missing: string[]; reachable: boolean | null; note?: string }[] }

export function IntegrationsView() {
  const tx = useTx();
  const f = useFmt();
  const [h, setH] = React.useState<Health | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const audit = useOp("admin.audit");
  React.useEffect(() => { fetch("/api/integrations/health").then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j?.error?.message); setH(j); }).catch((e) => setErr(e.message)); }, []);
  const NAMES: Record<string, string> = { supabase: "Supabase (Auth · DB · Storage)", livekit: "LiveKit (video)", openaiTranslation: "OpenAI Realtime Translation", openaiSummary: "OpenAI Responses (summary)", resend: "Resend (email)" };
  return (
    <div>
      <PageHeader title={tx({ ko: "API 연동 상태", en: "Integration status" })} description={tx({ ko: "키 값은 절대 표시하지 않으며, 설정 여부와 누락된 변수 이름만 보여줍니다.", en: "Key values are never shown — only whether each is configured and which variable names are missing." })} />
      {err && <ErrorState error={{ message: err }} />}
      {!h && !err && <LoadingRows />}
      {h && (
        <Card>
          <CardHeader><CardTitle>{tx({ ko: "현재 모드", en: "Mode" })}: <Badge tone={h.mode === "demo" ? "demo" : "primary"}>{h.mode.toUpperCase()}</Badge> <span className="text-xs font-normal text-muted-foreground">{f.dt(h.checkedAt)}</span></CardTitle></CardHeader>
          <Table>
            <thead><tr><Th>{tx({ ko: "서비스", en: "Service" })}</Th><Th>{tx({ ko: "설정", en: "Configured" })}</Th><Th>{tx({ ko: "연결 확인", en: "Reachable" })}</Th><Th>{tx({ ko: "누락 변수", en: "Missing variables" })}</Th></tr></thead>
            <tbody>{h.integrations.map((i) => (
              <tr key={i.key}><Td className="font-medium">{NAMES[i.key] ?? i.key}</Td>
                <Td>{i.configured ? <span className="flex items-center gap-1 text-success"><CheckCircle2 className="size-4" />yes</span> : <span className="flex items-center gap-1 text-danger"><XCircle className="size-4" />no</span>}</Td>
                <Td>{i.reachable == null ? <span className="flex items-center gap-1 text-muted-foreground"><CircleSlash className="size-4" />{tx({ ko: "미확인", en: "not checked" })}</span> : i.reachable ? "✓" : "✗"}{i.note && <span className="block text-xs text-muted-foreground">{i.note}</span>}</Td>
                <Td className="font-mono text-xs">{i.missing.join(", ") || "-"}</Td></tr>
            ))}</tbody>
          </Table>
          {h.mode === "demo" && <CardContent className="text-xs text-muted-foreground">{tx({ ko: "DEMO 모드에서는 외부 API를 호출하지 않습니다. APP_MODE=live와 키를 설정하면 실제 연동으로 전환됩니다 (README 참고).", en: "DEMO mode never calls external APIs. Set APP_MODE=live and the keys to switch (see README)." })}</CardContent>}
        </Card>
      )}
      <Card className="mt-6">
        <CardHeader><CardTitle>{tx({ ko: "최근 관리자 작업", en: "Recent admin actions" })}</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-xs">{(audit.data ?? []).slice(0, 5).map((a) => <p key={a.id}>{f.dt(a.createdAt)} · {a.action} · {a.targetType}</p>)}</CardContent>
      </Card>
    </div>
  );
}
