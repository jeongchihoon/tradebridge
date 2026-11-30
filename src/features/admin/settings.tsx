"use client";
import * as React from "react";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Card, CardContent, CardHeader, CardTitle, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { Switch } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { LoadingRows, PageHeader } from "@/components/shared";
import { DEFAULT_MATCHING_WEIGHTS } from "@/config/matching";
import type { MatchingWeights, PlatformSettings } from "@/types/domain";

const LABELS: Record<keyof MatchingWeights, { ko: string; en: string }> = {
  category: { ko: "제품군 일치", en: "Category fit" }, country: { ko: "수출 희망 국가 일치", en: "Target country" }, priceMoq: { ko: "가격·MOQ 적합성", en: "Price & MOQ" },
  channel: { ko: "유통채널 적합성", en: "Channel fit" }, engagement: { ko: "응답·참여 이력", en: "Engagement history" }, certification: { ko: "인증·요구조건", en: "Certifications" },
};

export function SettingsView() {
  const q = useOp("settings.get");
  if (!q.data) return <LoadingRows />;
  return <SettingsForm s={q.data} />;
}

function SettingsForm({ s }: { s: PlatformSettings }) {
  const tx = useTx();
  const [w, setW] = React.useState(s.matchingWeights);
  const [r, setR] = React.useState(s.rewardPolicy);
  const [hours, setHours] = React.useState(s.defaultResponseHours);
  const [g, setG] = React.useState(s.meetingGuarantee ?? { enabled: false, windowDays: null, maxRearrangements: null, refundPolicy: "" });
  const optNum = (v: string) => (v.trim() === "" ? null : Number(v));
  const save = useMutate("settings.update", { success: tx({ ko: "설정을 저장했습니다 (감사 로그)", en: "Settings saved (audited)" }) });
  const sum = Object.values(w).reduce((a, b) => a + b, 0);
  return (
    <div>
      <PageHeader title={tx({ ko: "플랫폼 설정", en: "Platform settings" })} actions={<Button onClick={() => save.mutate({ matchingWeights: w, rewardPolicy: r, defaultResponseHours: hours, meetingGuarantee: g })} disabled={save.isPending} data-testid="save-settings">{tx({ ko: "저장", en: "Save" })}</Button>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{tx({ ko: "매칭 가중치", en: "Matching weights" })}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {(Object.keys(LABELS) as (keyof MatchingWeights)[]).map((k) => (
              <label key={k} className="block text-sm">
                <span className="flex justify-between"><span>{tx(LABELS[k])}</span><span className="tabular-nums">{w[k]}</span></span>
                <input type="range" min={0} max={50} value={w[k]} onChange={(e) => setW({ ...w, [k]: Number(e.target.value) })} className="w-full" aria-label={LABELS[k].en} />
              </label>
            ))}
            <p className={sum === 100 ? "text-xs text-success" : "text-xs text-warning"}>{tx({ ko: `합계 ${sum} — 100이 아니면 비율대로 100점 만점으로 환산됩니다.`, en: `Total ${sum} — if not 100, weights are scaled proportionally to 100.` })}</p>
            <Button variant="outline" size="sm" onClick={() => setW(DEFAULT_MATCHING_WEIGHTS)}>{tx({ ko: "기본값 (30/20/20/15/10/5)", en: "Defaults (30/20/20/15/10/5)" })}</Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{tx({ ko: "미팅 보상 정책", en: "Meeting reward policy" })}</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-sm">
            <label className="flex items-center justify-between">{tx({ ko: "보상 활성화", en: "Enable rewards" })}<Switch checked={r.enabled} onCheckedChange={(v) => setR({ ...r, enabled: v })} /></label>
            <div className="grid grid-cols-2 gap-3">
              <Field label={tx({ ko: "미팅당 금액", en: "Amount per meeting" })} htmlFor="amt"><Input id="amt" type="number" value={r.amountPerMeeting} onChange={(e) => setR({ ...r, amountPerMeeting: Number(e.target.value) })} /></Field>
              <Field label={tx({ ko: "통화", en: "Currency" })} htmlFor="rc"><Select id="rc" value={r.currency} onChange={(e) => setR({ ...r, currency: e.target.value as "USD" })}>{["USD", "KRW", "EUR", "JPY"].map((c) => <option key={c}>{c}</option>)}</Select></Field>
            </div>
            <label className="flex items-center justify-between">{tx({ ko: "양측 참석 확인 시에만 지급 대상", en: "Eligible only when both attended" })}<Switch checked={r.requireBothAttendance} onCheckedChange={(v) => setR({ ...r, requireBothAttendance: v })} /></label>
            <label className="flex items-center justify-between">{tx({ ko: "응답·미팅 보장 표시", en: "Show response/meeting guarantee" })}<Switch checked={r.responseGuaranteeEnabled} onCheckedChange={(v) => setR({ ...r, responseGuaranteeEnabled: v })} /></label>
            <p className="text-xs text-warning">{tx({ ko: "보장 표시는 실제 협력 약정과 운영 능력이 확보된 경우에만 켜세요.", en: "Only enable guarantees once real partner agreements and ops capacity exist." })}</p>
            <Field label={tx({ ko: "기본 응답 기한 (시간)", en: "Default response window (hours)" })} htmlFor="rh"><Input id="rh" type="number" min={12} max={336} value={hours} onChange={(e) => setHours(Number(e.target.value))} /></Field>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2" data-testid="guarantee-policy">
          <CardHeader>
            <CardTitle>{tx({ ko: "미팅 보장 정책", en: "Meeting guarantee policy" })}</CardTitle>
            <p className="text-sm text-muted-foreground">{tx({ ko: "보장 기간·재주선 횟수·환불 조건은 사업 정책이 정해지면 입력합니다. 비워 두면 '미정'으로 저장되고 고객 화면에 보장 문구가 나가지 않습니다.", en: "Fill in once the business policy is decided. Empty values are saved as 'not defined' and no guarantee is shown to customers." })}</p>
          </CardHeader>
          <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
            <label className="flex items-center justify-between sm:col-span-3">{tx({ ko: "보장 정책 사용", en: "Use guarantee policy" })}<Switch checked={g.enabled} onCheckedChange={(v) => setG({ ...g, enabled: v })} /></label>
            <Field label={tx({ ko: "보장 기간 (일)", en: "Guarantee window (days)" })} htmlFor="gw"><Input id="gw" type="number" min={1} value={g.windowDays ?? ""} placeholder={tx({ ko: "미정", en: "Not defined" })} onChange={(e) => setG({ ...g, windowDays: optNum(e.target.value) })} /></Field>
            <Field label={tx({ ko: "최대 재주선 횟수", en: "Max re-arrangements" })} htmlFor="gr"><Input id="gr" type="number" min={0} value={g.maxRearrangements ?? ""} placeholder={tx({ ko: "미정", en: "Not defined" })} onChange={(e) => setG({ ...g, maxRearrangements: optNum(e.target.value) })} /></Field>
            <Field className="sm:col-span-3" label={tx({ ko: "환불 조건", en: "Refund terms" })} htmlFor="gp"><Textarea id="gp" rows={2} value={g.refundPolicy} placeholder={tx({ ko: "미정", en: "Not defined" })} onChange={(e) => setG({ ...g, refundPolicy: e.target.value })} /></Field>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
