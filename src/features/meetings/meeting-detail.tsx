"use client";
import * as React from "react";
import Link from "next/link";
import { CalendarCheck, CalendarX, Check, Clock, Plus, ShieldCheck, Trash2, Video, X } from "lucide-react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card, CardContent, CardHeader, CardTitle, Field, Input, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogContent, DialogTrigger, Switch } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { DemoBadge, ErrorState, LoadingRows, MatchReasons, MeetingStatusBadge, PageHeader, ScorePill, useFmt, useNow, RoleName } from "@/components/shared";
import { MeetingRequestDialog } from "./request-dialog";
import { PostMeetingPanels } from "./post-meeting";
import { MeetingMessagesCard } from "./messages-card";
import { FEEDBACK_STATUSES, MeetingFeedbackCard } from "./feedback-card";
import { PENDING_RESPONSE } from "./state-machine";
import { RequestMessage } from "./request-message";
import type { Meeting, MeetingConsent, Role } from "@/types/domain";

export function MeetingDetailView({ id }: { id: string }) {
  const tx = useTx();
  const f = useFmt();
  const { actor } = useSession();
  const q = useOp("meetings.get", { id });
  const companies = useOp("companies.list");
  const buyers = useOp("buyers.list");
  const products = useOp("products.list", { companyId: q.data?.companyId }, { enabled: !!q.data });
  if (q.isLoading) return <LoadingRows />;
  if (!q.data) return <ErrorState error={q.error} />;
  const m = q.data;
  const company = companies.data?.find((c) => c.id === m.companyId);
  const buyer = buyers.data?.find((b) => b.id === m.buyerId);
  const myRole: Role | null = actor!.role === "ADMIN" ? null : actor!.role;
  const counterpart = myRole === "EXPORTER" ? buyer?.companyName : myRole === "BUYER" ? company?.brandName : `${company?.brandName} × ${buyer?.companyName}`;
  const lastProposer = m.proposals.at(-1)?.proposedBy ?? m.requestedBy;
  const iAmReceiver = !!myRole && myRole !== lastProposer && PENDING_RESPONSE.includes(m.status);
  const meetingProducts = (products.data ?? []).filter((p) => m.productIds.includes(p.id));

  return (
    <div>
      <PageHeader title={counterpart ?? "…"} description={tx({ ko: `미팅 상세 · 시간은 내 지역(${f.tz}) 기준입니다.`, en: `Meeting details · times in your time zone (${f.tz}).`, ja: `商談の詳細 · 時間はお客様のタイムゾーン（${f.tz}）で表示されます。` })}
        actions={<><DemoBadge show={m.isDemo} /><MeetingStatusBadge status={m.status} /><Actions m={m} myRole={myRole} /></>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "일정", en: "Schedule" })}</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {m.scheduledAt && <p className="flex items-center gap-2 font-medium"><CalendarCheck className="size-4 text-success" />{f.dt(m.scheduledAt)} · {tx({ ko: `${m.durationMin}분`, en: `${m.durationMin} min`, ja: `${m.durationMin}分` })} {m.status === "ACCEPTED" && <Badge tone="warning">{tx({ ko: "확정 대기", en: "Awaiting confirmation" })}</Badge>}</p>}
              {PENDING_RESPONSE.includes(m.status) && <p className="flex items-center gap-2 text-xs text-warning"><Clock className="size-3.5" />{tx({ ko: "응답 기한", en: "Respond by" })} {f.dt(m.respondBy)}</p>}
              <ul className="divide-y rounded-md border">
                {m.proposals.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span>{f.dt(p.startsAt)} · {tx({ ko: `${p.durationMin}분`, en: `${p.durationMin} min`, ja: `${p.durationMin}分` })} <span className="text-xs text-muted-foreground">(<RoleName role={p.proposedBy} />{tx({ ko: " 제안", en: " proposed", ja: "が提案" })})</span></span>
                    {iAmReceiver && p.proposedBy === lastProposer && <AcceptButton m={m} proposalId={p.id} startsAt={p.startsAt} />}
                    {m.scheduledAt === p.startsAt && !PENDING_RESPONSE.includes(m.status) && <Badge tone="success">{tx({ ko: "선택됨", en: "Selected" })}</Badge>}
                  </li>
                ))}
              </ul>
              {m.declineReason && <p className="text-xs text-muted-foreground">{tx({ ko: "사유", en: "Reason" })}: {m.declineReason}</p>}
            </CardContent>
          </Card>
          {m.status === "COMPLETED" && <MeetingMessagesCard meeting={m} />}
          {(m.status === "IN_PROGRESS" || m.status === "COMPLETED") && <PostMeetingPanels meeting={m} />}
          {myRole && FEEDBACK_STATUSES.includes(m.status) && <MeetingFeedbackCard m={m} myRole={myRole} />}
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "요청 내용", en: "Request" })}</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <RequestMessage key={m.id} meeting={m} />
              <div className="space-y-1">{meetingProducts.map((p) => <Link key={p.id} href={actor!.role === "BUYER" ? `/app/marketplace/${p.id}` : `/app/products/${p.id}`} className="block text-xs text-accent hover:underline">{p.nameEn}</Link>)}</div>
              <p className="text-xs text-muted-foreground">{tx({ ko: "요청", en: "Requested", ja: "依頼日時" })}: {f.dt(m.createdAt)} · <RoleName role={m.requestedBy} /></p>
              {m.attendance && (m.status === "COMPLETED" || m.status === "NO_SHOW") && (
                <p className="text-xs">{tx({ ko: "참석", en: "Attendance" })}: <RoleName role="EXPORTER" /> {m.attendance.exporter == null ? "?" : m.attendance.exporter ? "✓" : "✗"} · <RoleName role="BUYER" /> {m.attendance.buyer == null ? tx({ ko: "미확인", en: "unconfirmed" }) : m.attendance.buyer ? "✓" : "✗"}</p>
              )}
            </CardContent>
          </Card>
          {myRole && ["ACCEPTED", "SCHEDULED", "IN_PROGRESS", "COMPLETED"].includes(m.status) && <ConsentCard m={m} myRole={myRole} />}
          {(m.status === "EXPIRED" || m.status === "DECLINED") && (actor!.role === "ADMIN" || myRole === "EXPORTER") && <Replacements m={m} />}
        </div>
      </div>
    </div>
  );
}

function AcceptButton({ m, proposalId, startsAt }: { m: Meeting; proposalId: string; startsAt: string }) {
  const tx = useTx();
  const past = new Date(startsAt).getTime() <= useNow();
  const act = useMutate("meetings.act", { success: tx({ ko: "수락했습니다. 상대방이 일정을 확정합니다.", en: "Accepted. The other party will confirm." }) });
  return <Button size="sm" disabled={past || act.isPending} onClick={() => act.mutate({ id: m.id, action: "accept", proposalId })} data-testid="accept-proposal"><Check />{past ? tx({ ko: "지난 시간", en: "Past" }) : tx({ ko: "이 시간으로 수락", en: "Accept this time" })}</Button>;
}

function Actions({ m, myRole }: { m: Meeting; myRole: Role | null }) {
  const tx = useTx();
  const act = useMutate("meetings.act");
  const now = useNow();
  const lastProposer = m.proposals.at(-1)?.proposedBy ?? m.requestedBy;
  const receiver = !!myRole && myRole !== lastProposer && PENDING_RESPONSE.includes(m.status);
  const scheduledPast = m.scheduledAt ? new Date(m.scheduledAt).getTime() + m.durationMin * 60_000 < now : false;
  return (
    <>
      {receiver && <ReasonDialog label={tx({ ko: "거절", en: "Decline" })} icon={<X />} onSubmit={(reason) => act.mutate({ id: m.id, action: "decline", reason })} />}
      {myRole && (receiver || ["ACCEPTED", "SCHEDULED"].includes(m.status)) && <ProposeDialog m={m} />}
      {m.status === "ACCEPTED" && <Button size="sm" onClick={() => act.mutate({ id: m.id, action: "confirm" })} data-testid="confirm-schedule"><CalendarCheck />{tx({ ko: "일정 확정", en: "Confirm schedule" })}</Button>}
      {myRole && (m.status === "SCHEDULED" || m.status === "IN_PROGRESS") && <Button size="sm" asChild data-testid="join-room"><Link href={`/app/meetings/${m.id}/room`}><Video />{tx({ ko: "화상회의 입장", en: "Join video call" })}</Link></Button>}
      {m.status === "IN_PROGRESS" && <Button size="sm" variant="outline" onClick={() => act.mutate({ id: m.id, action: "complete" })}>{tx({ ko: "미팅 완료 처리", en: "Mark completed" })}</Button>}
      {m.status === "SCHEDULED" && (scheduledPast || !myRole) && (
        <Button size="sm" variant="outline" onClick={() => {
          const party = myRole ? (myRole === "EXPORTER" ? "BUYER" : "EXPORTER") : (window.prompt("No-show party: EXPORTER or BUYER", "BUYER")?.toUpperCase() as "EXPORTER" | "BUYER" | undefined);
          if (party === "EXPORTER" || party === "BUYER") act.mutate({ id: m.id, action: "noShow", noShowParty: party });
        }}>{tx({ ko: "노쇼 보고", en: "Report no-show" })}</Button>
      )}
      {["REQUESTED", "RESCHEDULE_REQUESTED", "ACCEPTED", "SCHEDULED"].includes(m.status) && (myRole === lastProposer || ["ACCEPTED", "SCHEDULED"].includes(m.status) || !myRole) && (
        <ReasonDialog label={tx({ ko: "미팅 취소", en: "Cancel meeting" })} icon={<CalendarX />} variant="ghost" onSubmit={(reason) => act.mutate({ id: m.id, action: "cancel", reason })} />
      )}
    </>
  );
}

function ReasonDialog({ label, icon, onSubmit, variant = "outline" }: { label: string; icon: React.ReactNode; onSubmit: (r: string) => void; variant?: "outline" | "ghost" }) {
  const tx = useTx();
  const [open, setOpen] = React.useState(false);
  const [r, setR] = React.useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant={variant}>{icon}{label}</Button></DialogTrigger>
      <DialogContent title={label}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSubmit(r); setOpen(false); }}>
          <Field label={tx({ ko: "사유 (선택)", en: "Reason (optional)" })} htmlFor="reason"><Textarea id="reason" value={r} onChange={(e) => setR(e.target.value)} /></Field>
          <div className="flex justify-end"><Button type="submit" variant="destructive">{label}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ProposeDialog({ m }: { m: Meeting }) {
  const tx = useTx();
  const [open, setOpen] = React.useState(false);
  const [slots, setSlots] = React.useState<string[]>([""]);
  const act = useMutate("meetings.act", { success: tx({ ko: "다른 시간을 제안했습니다", en: "New time proposed" }), onSuccess: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline"><Clock />{tx({ ko: "다른 시간 제안", en: "Propose another time" })}</Button></DialogTrigger>
      <DialogContent title={tx({ ko: "다른 시간 제안", en: "Propose another time" })} description={tx({ ko: "브라우저 시간대 기준으로 입력합니다.", en: "Entered in your browser's time zone." })}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ id: m.id, action: "propose", proposals: slots.filter(Boolean).map((s) => ({ startsAt: new Date(s).toISOString(), durationMin: m.durationMin })) }); }}>
          {slots.map((s, i) => <div key={i} className="flex gap-2"><Input type="datetime-local" required value={s} onChange={(e) => setSlots(slots.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`slot ${i + 1}`} /><Button type="button" size="icon" variant="ghost" onClick={() => setSlots(slots.filter((_, j) => j !== i))} disabled={slots.length === 1} aria-label="Remove"><Trash2 /></Button></div>)}
          {slots.length < 3 && <Button type="button" size="sm" variant="outline" onClick={() => setSlots([...slots, ""])}><Plus />{tx({ ko: "추가", en: "Add" })}</Button>}
          <div className="flex justify-end"><Button type="submit" disabled={act.isPending}>{tx({ ko: "제안 보내기", en: "Send proposal" })}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ConsentCard({ m, myRole }: { m: Meeting; myRole: Role }) {
  const tx = useTx();
  const { config } = useSession();
  const q = useOp("consents.list", { meetingId: m.id });
  const set = useMutate("consents.set", { success: tx({ ko: "동의 설정을 저장했습니다", en: "Consent saved" }) });
  const sim = useMutate("demo.simulateCounterpartConsent", { success: tx({ ko: "DEMO: 상대방 동의를 시뮬레이션했습니다", en: "DEMO: counterpart consent simulated" }) });
  const mine = q.data?.find((c) => c.role === myRole);
  const other = q.data?.find((c) => c.role !== myRole);
  if (q.isLoading) return null;
  return <ConsentForm key={mine?.updatedAt ?? "none"} m={m} mine={mine} other={other} onSave={(v) => set.mutate({ meetingId: m.id, ...v })} onSimulate={config.mode === "demo" ? () => sim.mutate({ meetingId: m.id }) : undefined} />;
}

function ConsentForm({ mine, other, onSave, onSimulate }: { m: Meeting; mine?: MeetingConsent; other?: MeetingConsent; onSave: (v: { transcription: boolean; storeTranscript: boolean; aiSummary: boolean }) => void; onSimulate?: () => void }) {
  const tx = useTx();
  const [v, setV] = React.useState({ transcription: mine?.transcription ?? false, storeTranscript: mine?.storeTranscript ?? false, aiSummary: mine?.aiSummary ?? false });
  const items = [
    { k: "transcription" as const, l: tx({ ko: "음성 인식·자막·AI 통역 처리", en: "Speech recognition, subtitles & AI interpretation" }) },
    { k: "storeTranscript" as const, l: tx({ ko: "자막(텍스트) 저장", en: "Store transcript text" }) },
    { k: "aiSummary" as const, l: tx({ ko: "AI 회의록 생성", en: "Generate AI meeting notes" }) },
  ];
  return (
    <Card data-testid="consent-card">
      <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4" />{tx({ ko: "회의 처리 동의", en: "Processing consent" })}</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-xs text-muted-foreground">{tx({ ko: "양측이 모두 동의해야 통역·자막·회의록이 활성화됩니다. 음성·영상 녹화 파일은 저장하지 않습니다.", en: "Interpretation, transcripts and notes require BOTH parties' consent. Audio/video recordings are never stored." })}</p>
        {items.map((i) => <label key={i.k} className="flex items-center justify-between gap-2"><span>{i.l}</span><Switch checked={v[i.k]} onCheckedChange={(c) => setV({ ...v, [i.k]: c })} aria-label={i.l} /></label>)}
        <Button size="sm" className="w-full" onClick={() => onSave(v)} data-testid="save-consent">{tx({ ko: "동의 저장", en: "Save consent" })}</Button>
        <div className="rounded-md bg-muted p-2 text-xs">
          {tx({ ko: "상대방", en: "Other party" })}: {other ? items.map((i) => `${other[i.k] ? "✓" : "✗"}`).join(" ") : tx({ ko: "아직 응답 없음", en: "not answered yet" })}
          {other?.userId === "demo-simulated-counterpart" && <Badge tone="demo" className="ml-1">SIMULATED</Badge>}
        </div>
        {onSimulate && !other && <Button size="sm" variant="outline" className="w-full" onClick={onSimulate} data-testid="simulate-consent">{tx({ ko: "DEMO: 상대방 동의 시뮬레이션", en: "DEMO: simulate counterpart consent" })}</Button>}
      </CardContent>
    </Card>
  );
}

function Replacements({ m }: { m: Meeting }) {
  const tx = useTx();
  const { actor } = useSession();
  const q = useOp("meetings.replacements", { id: m.id });
  const buyers = useOp("buyers.list");
  return (
    <Card>
      <CardHeader><CardTitle>{tx({ ko: "대체 바이어 추천", en: "Alternative buyers" })}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {(q.data ?? []).map((r) => {
          const b = buyers.data?.find((x) => x.id === r.buyerId);
          if (!b) return null;
          return (
            <div key={r.buyerId} className="rounded-md border p-2">
              <div className="flex items-center justify-between gap-2"><Link href={`/app/buyers/${b.id}`} className="text-sm font-medium hover:underline">{b.companyName}</Link><ScorePill score={r.score} eligible={r.eligible} /></div>
              <div className="mt-1"><MatchReasons reasons={r.reasons.filter((x) => x.kind === "match")} limit={2} /></div>
              {actor!.role === "EXPORTER" && <div className="mt-2"><MeetingRequestDialog companyId={m.companyId} buyerId={b.id} counterpartName={b.companyName} defaultProductIds={m.productIds} replacementForMeetingId={m.id} trigger={<Button size="sm" variant="outline">{tx({ ko: "이 바이어에게 요청", en: "Request this buyer" })}</Button>} /></div>}
            </div>
          );
        })}
        {q.data?.length === 0 && <p className="text-sm text-muted-foreground">-</p>}
      </CardContent>
    </Card>
  );
}
