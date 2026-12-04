"use client";
import Link from "next/link";
import { Building2, CheckCircle2, Gift, Handshake, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useOp, useTx } from "@/components/providers/app-providers";
import { Card, CardContent, CardHeader, CardTitle, Table, Td, Th } from "@/components/ui/primitives";
import { LoadingRows, PageHeader, StatCard, useFmt } from "@/components/shared";
import { DealStageChart } from "@/features/dashboard/deal-chart";
import { MEETING_STATUS_LABELS } from "@/config/catalog";
import type { MeetingStatus } from "@/types/domain";

export function AdminDashboard() {
  const tx = useTx();
  const f = useFmt();
  const s = useOp("admin.stats");
  const deals = useOp("deals.list");
  if (s.isLoading || !s.data) return <LoadingRows rows={6} />;
  const d = s.data;
  const pctLabel = (v: number | null) => (v == null ? tx({ ko: "데이터 없음", en: "No data" }) : `${v}%`);
  const money = (r: Record<string, number>) => Object.entries(r).map(([c, v]) => f.money(v, c)).join(" + ") || f.money(0, "USD");
  const rates = [
    ["responseRate", tx({ ko: "응답률", en: "Response rate" })],
    ["meetingRate", tx({ ko: "미팅 성사율", en: "Meeting conversion" })],
    ["attendanceRate", tx({ ko: "미팅 참석률", en: "Attendance rate" })],
    ["sampleRate", tx({ ko: "샘플 요청률", en: "Sample request rate" })],
    ["quoteRate", tx({ ko: "견적 요청률", en: "Quote request rate" })],
  ] as const;
  const meetingData = Object.entries(d.meetingsByStatus).map(([k, v]) => ({ status: tx(MEETING_STATUS_LABELS[k as MeetingStatus]), count: v }));
  return (
    <div>
      <PageHeader title={tx({ ko: "운영 대시보드", en: "Operations dashboard" })} description={tx({ ko: "모든 지표는 저장된 데이터로 계산되며, 분모가 0이면 '데이터 없음'으로 표시합니다.", en: "All metrics are computed from stored data; a zero denominator shows 'No data'." })} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <StatCard label={tx({ ko: "등록 기업", en: "Companies" })} value={d.counts.companies} hint={tx({ ko: `승인 대기 ${d.counts.companiesPending}`, en: `${d.counts.companiesPending} pending` })} icon={Building2} />
        <StatCard label={tx({ ko: "등록 바이어", en: "Buyers" })} value={d.counts.buyers} hint={tx({ ko: `협력 ${d.counts.buyersPartner}`, en: `${d.counts.buyersPartner} partners` })} icon={Users} />
        <StatCard label={tx({ ko: "검증된 바이어", en: "Verified buyers" })} value={d.counts.buyersVerified} icon={CheckCircle2} />
        <StatCard label={tx({ ko: "매칭(미팅) 요청", en: "Meeting requests" })} value={d.counts.meetingRequests} hint={tx({ ko: `미응답 ${d.counts.unanswered} · 만료 ${d.counts.expired}`, en: `${d.counts.unanswered} open · ${d.counts.expired} expired` })} />
        <StatCard label={tx({ ko: "주문 확정", en: "Confirmed orders" })} value={d.counts.ordersConfirmed} hint={tx({ ko: "양측 확인 기준", en: "Both parties confirmed" })} icon={Handshake} />
        <StatCard label={tx({ ko: "보상 지급 예정", en: "Rewards pending" })} value={money(d.rewardsPending)} hint={`${tx({ ko: "지급 완료", en: "Paid" })} ${money(d.rewardsPaid)}`} icon={Gift} />
      </div>
      <Card className="mt-6">
        <CardHeader><CardTitle>{tx({ ko: "전환 지표와 계산 기준", en: "Conversion metrics & definitions" })}</CardTitle></CardHeader>
        <Table>
          <thead><tr><Th>{tx({ ko: "지표", en: "Metric" })}</Th><Th>{tx({ ko: "값", en: "Value" })}</Th><Th>{tx({ ko: "분자 / 분모", en: "Num / Den" })}</Th><Th>{tx({ ko: "정의", en: "Definition" })}</Th></tr></thead>
          <tbody>{rates.map(([k, label]) => { const r = d.rates[k]; return (
            <tr key={k}><Td className="font-medium">{label}</Td><Td className="tabular-nums">{pctLabel(r.value)}</Td><Td className="tabular-nums text-xs">{r.numerator} / {r.denominator}</Td><Td className="text-xs text-muted-foreground">{tx(r.definition)}</Td></tr>
          ); })}</tbody>
        </Table>
      </Card>
      <Card className="mt-6" data-testid="validation-metrics">
        <CardHeader>
          <CardTitle>{tx({ ko: "서비스 검증 지표", en: "Service validation metrics" })}</CardTitle>
          <p className="text-sm text-muted-foreground">{tx({ ko: "표본이 적으면 참고용입니다. 운영비는 미팅 관리에서 미팅별로 입력합니다.", en: "Small samples are indicative only. Enter the operating cost per meeting in Meeting oversight." })}</p>
        </CardHeader>
        <Table>
          <thead><tr><Th>{tx({ ko: "지표", en: "Metric" })}</Th><Th>{tx({ ko: "값", en: "Value" })}</Th><Th>{tx({ ko: "표본", en: "Sample" })}</Th><Th>{tx({ ko: "정의", en: "Definition" })}</Th></tr></thead>
          <tbody>
            {([
              ["signupToProfileHours", tx({ ko: "가입 소요 시간", en: "Sign-up to profile" })],
              ["requestToConfirmHours", tx({ ko: "미팅 확정 소요 시간", en: "Time to confirm" })],
              ["requestToCompletion", tx({ ko: "신청 대비 완료율", en: "Request → completion" })],
              ["matchSatisfaction", tx({ ko: "매칭 만족도", en: "Match satisfaction" })],
              ["translationRating", tx({ ko: "AI 통역 평가", en: "Interpreting rating" })],
              ["costPerMeeting", tx({ ko: "미팅당 운영 비용", en: "Ops cost per meeting" })],
              ["rearranged", tx({ ko: "재주선 미팅", en: "Re-arranged meetings" })],
              ["activeDemands", tx({ ko: "활성 구매 수요", en: "Active buyer demand" })],
              ["verifiedItems", tx({ ko: "검증 완료 항목", en: "Verified items" })],
              ["feedbackWithTranslationProblems", tx({ ko: "통역 문제 신고", en: "Interpreting problem reports" })],
            ] as const).map(([k, label]) => {
              const m = d.validation[k] as { value: number | null; definition: { ko: string; en: string }; numerator?: number; denominator?: number; unit?: string; sample?: number };
              const isRate = m.numerator !== undefined;
              const value = isRate ? pctLabel(m.value) : m.value == null ? tx({ ko: "데이터 없음", en: "No data" }) : `${m.value}${m.unit === "h" ? tx({ ko: "시간", en: "h" }) : m.unit === "USD" ? " USD" : m.unit ?? ""}`;
              const sample = isRate ? `${m.numerator} / ${m.denominator}` : String(m.sample ?? 0);
              return <tr key={k}><Td className="font-medium">{label}</Td><Td className="tabular-nums">{value}</Td><Td className="tabular-nums text-xs">{sample}</Td><Td className="text-xs text-muted-foreground">{tx(m.definition)}</Td></tr>;
            })}
          </tbody>
        </Table>
      </Card>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card><CardHeader><CardTitle>{tx({ ko: "미팅 상태 분포", en: "Meetings by status" })}</CardTitle></CardHeader><CardContent>
          <div className="h-56"><ResponsiveContainer><BarChart data={meetingData} layout="vertical" margin={{ left: 30 }}><CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--light-divider)" /><XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="status" tick={{ fontSize: 10 }} width={90} /><Tooltip /><Bar dataKey="count" fill="var(--primary-ink)" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>{tx({ ko: "거래 현황", en: "Deal pipeline" })}</CardTitle></CardHeader><CardContent>{deals.data && <DealStageChart deals={deals.data} />}</CardContent></Card>
        <Card><CardHeader><CardTitle>{tx({ ko: "API 사용량", en: "API usage" })}</CardTitle></CardHeader><CardContent className="space-y-1 text-sm">
          {Object.entries(d.usage).length === 0 && <p className="text-muted-foreground">{tx({ ko: "데이터 없음", en: "No data" })}</p>}
          {Object.entries(d.usage).map(([k, v]) => <p key={k} className="flex justify-between"><span className="text-xs">{k}</span><span className="tabular-nums">{v}</span></p>)}
          <Link href="/app/admin/integrations" className="block pt-2 text-xs text-accent hover:underline">{tx({ ko: "연동 상태 보기", en: "View integrations" })}</Link>
        </CardContent></Card>
      </div>
    </div>
  );
}
