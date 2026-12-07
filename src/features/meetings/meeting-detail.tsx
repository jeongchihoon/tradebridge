"use client";
import * as React from "react";
import Link from "next/link";
import { CalendarCheck, CalendarX, Check, ChevronDown, Clock, Plus, ShieldCheck, Trash2, UserX, Video, X } from "lucide-react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card, CardContent, CardHeader, CardTitle, Field, Input, Textarea } from "@/components/ui/primitives";
import { countryName } from "@/config/catalog";
import { Dialog, DialogContent, DialogTrigger, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { DemoBadge, ErrorState, LoadingRows, MatchReasons, MeetingStatusBadge, useFmt, useNow, RoleName, PartyName } from "@/components/shared";
import { MeetingRequestDialog } from "./request-dialog";
import { PostMeetingPanels } from "./post-meeting";
import { MeetingMessagesCard } from "./messages-card";
import { FEEDBACK_STATUSES, MeetingFeedbackCard } from "./feedback-card";
import { PENDING_RESPONSE } from "./state-machine";
import { RequestMessage } from "./request-message";
import { awaitingBundlePayment, chatAvailable } from "./bundle";
import { CompanyCheckCard } from "@/features/verification/company-check";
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
  const meetingProducts = (products.data ?? []).filter((p) => m.productIds.includes(p.id));
  const pending = !awaitingBundlePayment(m) && (PENDING_RESPONSE.includes(m.status) || m.status === "ACCEPTED");
  const after = m.status === "IN_PROGRESS" || m.status === "COMPLETED";
  const when = m.scheduledAt ?? m.proposals.at(-1)?.startsAt;

  return (
    <div className="mx-auto max-w-6xl">
      {/* Who, when, state — and the one thing to do now */}
      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-[22px] font-semibold tracking-tight">{counterpart ?? "…"}</h1>
            {awaitingBundlePayment(m) && m.status === "REQUESTED" ? <Badge tone="warning">{tx({ ko: "결제 확인 대기", en: "Awaiting payment", ja: "お支払い確認待ち" })}</Badge> : <MeetingStatusBadge status={m.status} />}<DemoBadge show={m.isDemo} />
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
            <CalendarCheck className="size-4" aria-hidden />
            <span className="whitespace-nowrap">{when ? f.dt(when) : "-"}{m.scheduledAt ? "" : ` (${tx({ ko: "제안", en: "proposed", ja: "候補" })})`}</span>
            <span className="whitespace-nowrap">· {tx({ ko: `${m.durationMin}분`, en: `${m.durationMin} min`, ja: `${m.durationMin}分` })}</span>
            {meetingProducts.length > 0 && <span className="truncate">· {meetingProducts.map((p) => p.nameEn).join(", ")}</span>}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2"><Actions m={m} myRole={myRole} /></div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {awaitingBundlePayment(m) && m.status === "REQUESTED" && <Card className="p-5 text-[15px]" data-testid="payment-pending"><p className="font-semibold">{tx({ ko: "미팅·사전 번역 채팅 결제 확인 대기", en: "Meeting and pre-meeting chat: payment pending", ja: "商談と事前翻訳チャットのお支払い確認待ち" })}</p><p className="mt-2 text-muted-foreground">{tx({ ko: "운영팀이 외부 결제를 확인하면 상대에게 미팅 요청이 전달되고 채팅이 열립니다. 아직 상대에게 알림이 가지 않았습니다.", en: "After the team verifies your external payment, your request is sent and chat opens. The other party has not been notified yet.", ja: "運営チームが外部決済を確認した後、相手に依頼が届き、チャットが開きます。" })}</p></Card>}
          {actor!.role === "ADMIN" && awaitingBundlePayment(m) && m.status === "REQUESTED" && <PaymentConfirmation m={m} />}
          {pending && <TimesCard m={m} myRole={myRole} />}
          {after ? (
            <Tabs defaultValue="notes">
              <TabsList className="mb-4">
                <TabsTrigger value="notes">{tx({ ko: "회의록", en: "Notes" })}</TabsTrigger>
                {chatAvailable(m) && <TabsTrigger value="messages">{tx({ ko: "메시지", en: "Messages" })}</TabsTrigger>}
                <TabsTrigger value="request">{tx({ ko: "요청 내용", en: "Request" })}</TabsTrigger>
                {myRole && FEEDBACK_STATUSES.includes(m.status) && <TabsTrigger value="feedback">{tx({ ko: "미팅 평가", en: "Feedback" })}</TabsTrigger>}
              </TabsList>
              <TabsContent value="notes"><PostMeetingPanels meeting={m} /></TabsContent>
              {chatAvailable(m) && <TabsContent value="messages"><MeetingMessagesCard meeting={m} /></TabsContent>}
              <TabsContent value="request"><RequestCard m={m} /></TabsContent>
              {myRole && FEEDBACK_STATUSES.includes(m.status) && <TabsContent value="feedback"><MeetingFeedbackCard m={m} myRole={myRole} /></TabsContent>}
            </Tabs>
          ) : (
            <>
              <RequestCard m={m} />
              {chatAvailable(m) && <MeetingMessagesCard meeting={m} />}
              {myRole && FEEDBACK_STATUSES.includes(m.status) && <MeetingFeedbackCard m={m} myRole={myRole} />}
            </>
          )}
        </div>

        <aside className="space-y-6">
          <Card className="divide-y">
            <Info label={tx({ ko: "상대", en: "With" })}>{counterpart ?? "-"}</Info>
            {myRole === "EXPORTER" && buyer && <Info label={tx({ ko: "국가", en: "Country" })}>{countryName(buyer.country, f.locale)}</Info>}
            <Info label={tx({ ko: "일시", en: "When" })}>{when ? f.dt(when) : "-"}</Info>
            <Info label={tx({ ko: "길이", en: "Length", ja: "所要時間" })}>{tx({ ko: `${m.durationMin}분`, en: `${m.durationMin} min`, ja: `${m.durationMin}分` })}</Info>
            {meetingProducts.length > 0 && (
              <Info label={tx({ ko: "제품", en: "Products" })}>
                {meetingProducts.map((p) => <Link key={p.id} href={actor!.role === "BUYER" ? `/app/marketplace/${p.id}` : `/app/products/${p.id}`} className="block truncate text-accent hover:underline">{p.nameEn}</Link>)}
              </Info>
            )}
            <Info label={tx({ ko: "요청", en: "Requested", ja: "依頼日時" })}><span>{f.dt(m.createdAt)}</span><span className="block text-muted-foreground"><PartyName role={m.requestedBy} /></span></Info>
            {m.attendance && (m.status === "COMPLETED" || m.status === "NO_SHOW") && (
              <Info label={tx({ ko: "참석", en: "Attendance" })}>
                <span className="block"><RoleName role="EXPORTER" /> {m.attendance.exporter == null ? "?" : m.attendance.exporter ? "✓" : "✗"}</span>
                <span className="block"><RoleName role="BUYER" /> {m.attendance.buyer == null ? tx({ ko: "미확인", en: "unconfirmed" }) : m.attendance.buyer ? "✓" : "✗"}</span>
              </Info>
            )}
            {m.declineReason && <Info label={tx({ ko: "사유", en: "Reason" })}>{m.declineReason}</Info>}
          </Card>
          {myRole && ["ACCEPTED", "SCHEDULED", "IN_PROGRESS", "COMPLETED"].includes(m.status) && <ConsentCard m={m} myRole={myRole} />}
          {(m.status === "EXPIRED" || m.status === "DECLINED") && (actor!.role === "ADMIN" || myRole === "EXPORTER") && <Replacements m={m} />}
        </aside>
      </div>
    </div>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 px-4 py-3 text-sm">
      <span className="w-[5.5rem] shrink-0 text-muted-foreground">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function PaymentConfirmation({ m }: { m: Meeting }) {
  const tx = useTx();
  const [reference, setReference] = React.useState("");
  const confirm = useMutate("meetings.confirmPayment", { success: tx({ ko: "결제 확인을 기록하고 요청을 전달했습니다", en: "Payment verified and request released" }) });
  return <Card className="space-y-3 p-5">
    <p className="font-semibold">{tx({ ko: "운영팀: 외부 결제 확인", en: "Team: verify external payment" })}</p>
    <p className="text-sm text-muted-foreground">{tx({ ko: "실제 입금·결제 내역을 별도로 확인한 뒤 고유 거래번호를 입력하세요. 이 버튼은 결제를 실행하지 않습니다.", en: "Check the actual external payment first, then enter its unique reference. This button does not charge anyone." })}</p>
    <Field label={tx({ ko: "외부 거래번호", en: "External payment reference" })} htmlFor="payment-reference"><Input id="payment-reference" value={reference} onChange={(e) => setReference(e.target.value)} minLength={6} maxLength={120} /></Field>
    <Button type="button" disabled={confirm.isPending || reference.trim().length < 6} onClick={() => confirm.mutate({ id: m.id, reference: reference.trim() })}>{tx({ ko: "결제 확인 후 요청 전달", en: "Confirm payment and send request" })}</Button>
  </Card>;
}

/** Proposed times; the receiver picks one here. */
function TimesCard({ m, myRole }: { m: Meeting; myRole: Role | null }) {
  const tx = useTx();
  const f = useFmt();
  const lastProposer = m.proposals.at(-1)?.proposedBy ?? m.requestedBy;
  const iAmReceiver = !!myRole && myRole !== lastProposer && PENDING_RESPONSE.includes(m.status);
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b px-5 py-3.5">
        <h2 className="text-[15px] font-semibold">{iAmReceiver ? tx({ ko: "시간을 골라 주세요", en: "Pick a time", ja: "時間を選んでください" }) : tx({ ko: "제안한 시간", en: "Proposed times", ja: "候補の日時" })}</h2>
        {PENDING_RESPONSE.includes(m.status) && <span className="flex items-center gap-1.5 text-sm text-warning"><Clock className="size-4" />{tx({ ko: "응답 기한", en: "Respond by" })} {f.dt(m.respondBy)}</span>}
      </div>
      <ul className="divide-y">
        {m.proposals.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
            <span className="text-[15px]">{f.dt(p.startsAt)} <span className="text-sm text-muted-foreground">· {tx({ ko: `${p.durationMin}분`, en: `${p.durationMin} min`, ja: `${p.durationMin}分` })} · {p.proposedBy === myRole ? tx({ ko: "내 제안", en: "You proposed", ja: "自分が提案" }) : <><RoleName role={p.proposedBy} />{tx({ ko: " 제안", en: " proposed", ja: "が提案" })}</>}</span></span>
            {iAmReceiver && p.proposedBy === lastProposer && <AcceptButton m={m} proposalId={p.id} startsAt={p.startsAt} />}
            {m.scheduledAt === p.startsAt && !PENDING_RESPONSE.includes(m.status) && <Badge tone="success">{tx({ ko: "선택됨", en: "Selected" })}</Badge>}
          </li>
        ))}
      </ul>
      {m.status === "ACCEPTED" && <p className="border-t bg-warning-soft px-5 py-2.5 text-sm text-warning">{tx({ ko: "일정 확정을 기다리는 중입니다", en: "Waiting for the schedule to be confirmed", ja: "日程の確定を待っています" })}</p>}
    </Card>
  );
}

function RequestCard({ m }: { m: Meeting }) {
  const tx = useTx();
  return (
    <Card className="overflow-hidden">
      <h2 className="border-b px-5 py-3.5 text-[15px] font-semibold">{tx({ ko: "요청 내용", en: "Request" })}</h2>
      <div className="px-5 py-4 text-[15px]"><RequestMessage key={m.id} meeting={m} /></div>
    </Card>
  );
}

/**
 * A buyer accepts only after the company check (business + "works there") is at least in review — checked again on
 * the server. The check opens here, at the moment it matters, so sign-up stays short (user directive 2026-12-05).
 */
function AcceptButton({ m, proposalId, startsAt }: { m: Meeting; proposalId: string; startsAt: string }) {
  const tx = useTx();
  const { actor, demoScope } = useSession();
  const past = new Date(startsAt).getTime() <= useNow();
  const buyer = actor?.role === "BUYER";
  // Buyer trial: the brand side does not exist, so its schedule confirmation is simulated right after the accept.
  const simulateBrand = demoScope === "buyer";
  const check = useOp("verification.me", undefined, { enabled: buyer });
  const [checkOpen, setCheckOpen] = React.useState(false);
  const confirm = useMutate("meetings.act", { success: tx({ ko: "수락했습니다. 일정이 확정되었습니다(체험: 브랜드 확정은 시뮬레이션).", en: "Accepted. The meeting is scheduled (trial: the brand's confirmation is simulated).", ja: "承諾しました。日程が確定しました（体験：ブランドの確定はシミュレーション）。" }) });
  const act = useMutate("meetings.act", simulateBrand
    ? { onSuccess: () => confirm.mutate({ id: m.id, action: "confirm" }) }
    : { success: tx({ ko: "수락했습니다. 상대방이 일정을 확정합니다.", en: "Accepted. The other party will confirm.", ja: "承諾しました。相手が日程を確定します。" }) });
  const accept = () => act.mutate({ id: m.id, action: "accept", proposalId });
  const afterCheck = React.useRef(false); // the check card reports "ready" on every render once done: accept once
  const onClick = () => (buyer && check.data && !check.data.canRequest ? setCheckOpen(true) : accept());
  return (
    <>
      <Button size="sm" disabled={past || act.isPending} onClick={onClick} data-testid="accept-proposal"><Check />{past ? tx({ ko: "지난 시간", en: "Past", ja: "過去の時間" }) : tx({ ko: "이 시간으로 수락", en: "Accept this time", ja: "この時間で承諾" })}</Button>
      <Dialog open={checkOpen} onOpenChange={setCheckOpen}>
        <DialogContent title={tx({ ko: "회사 확인", en: "Company check", ja: "会社確認" })} description={tx({ ko: "수락 전에 회사와 담당자를 확인합니다. 가지고 있는 정보로 1~2분이면 끝납니다.", en: "Before accepting, confirm your company and that you work there. It takes a minute or two.", ja: "承諾の前に会社と担当者を確認します。1〜2分で終わります。" })}>
          <CompanyCheckCard onReady={() => { if (afterCheck.current) return; afterCheck.current = true; setCheckOpen(false); accept(); }} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function Actions({ m, myRole }: { m: Meeting; myRole: Role | null }) {
  const tx = useTx();
  const act = useMutate("meetings.act");
  const now = useNow();
  const lastProposer = m.proposals.at(-1)?.proposedBy ?? m.requestedBy;
  const receiver = !awaitingBundlePayment(m) && !!myRole && myRole !== lastProposer && PENDING_RESPONSE.includes(m.status);
  const scheduledPast = m.scheduledAt ? new Date(m.scheduledAt).getTime() + m.durationMin * 60_000 < now : false;
  const canCancel = ["REQUESTED", "RESCHEDULE_REQUESTED", "ACCEPTED", "SCHEDULED"].includes(m.status) && (myRole === lastProposer || ["ACCEPTED", "SCHEDULED"].includes(m.status) || !myRole);
  // Order: quiet actions first, the one main action last (rightmost).
  return (
    <>
      {canCancel && <ReasonDialog label={tx({ ko: "미팅 취소", en: "Cancel meeting" })} icon={<CalendarX />} variant="ghost" onSubmit={(reason) => act.mutate({ id: m.id, action: "cancel", reason })} />}
      {m.status === "SCHEDULED" && (scheduledPast || !myRole) && (
        <Button size="sm" variant="ghost" onClick={() => {
          const party = myRole ? (myRole === "EXPORTER" ? "BUYER" : "EXPORTER") : (window.prompt("No-show party: EXPORTER or BUYER", "BUYER")?.toUpperCase() as "EXPORTER" | "BUYER" | undefined);
          if (party === "EXPORTER" || party === "BUYER") act.mutate({ id: m.id, action: "noShow", noShowParty: party });
        }}><UserX />{tx({ ko: "노쇼 보고", en: "Report no-show" })}</Button>
      )}
      {receiver && <ReasonDialog label={tx({ ko: "거절", en: "Decline" })} icon={<X />} onSubmit={(reason) => act.mutate({ id: m.id, action: "decline", reason })} />}
      {myRole && (receiver || ["ACCEPTED", "SCHEDULED"].includes(m.status)) && <ProposeDialog m={m} />}
      {m.status === "IN_PROGRESS" && <Button size="sm" variant="outline" onClick={() => act.mutate({ id: m.id, action: "complete" })}>{tx({ ko: "미팅 완료 처리", en: "Mark completed" })}</Button>}
      {m.status === "ACCEPTED" && <Button onClick={() => act.mutate({ id: m.id, action: "confirm" })} data-testid="confirm-schedule"><CalendarCheck />{tx({ ko: "일정 확정", en: "Confirm schedule" })}</Button>}
      {myRole && (m.status === "SCHEDULED" || m.status === "IN_PROGRESS") && <Button asChild data-testid="join-room"><Link href={`/app/meetings/${m.id}/room`}><Video />{tx({ ko: "화상회의 입장", en: "Join video call" })}</Link></Button>}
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
          <Field label={tx({ ko: "사유(선택)", en: "Reason (optional)" })} htmlFor="reason"><Textarea id="reason" value={r} onChange={(e) => setR(e.target.value)} /></Field>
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
  const sim = useMutate("demo.simulateCounterpartConsent", { success: tx({ ko: "DEMO: 상대방 동의를 시뮬레이션했습니다", en: "Trial: the other side's consent is simulated" }) });
  const mine = q.data?.find((c) => c.role === myRole);
  const other = q.data?.find((c) => c.role !== myRole);
  if (q.isLoading) return null;
  return <ConsentForm key={mine?.updatedAt ?? "none"} m={m} mine={mine} other={other} onSave={(v) => set.mutate({ meetingId: m.id, ...v })} onSimulate={config.mode === "demo" ? () => sim.mutate({ meetingId: m.id }) : undefined} />;
}

/**
 * Consent for AI interpreting, stored captions and AI notes. Needed because meeting audio is processed by an
 * external AI service and captions are kept. One tap agrees to all three; "항목별로 고르기" sets them one by one.
 */
function ConsentForm({ mine, other, onSave, onSimulate }: { m: Meeting; mine?: MeetingConsent; other?: MeetingConsent; onSave: (v: { transcription: boolean; storeTranscript: boolean; aiSummary: boolean }) => void; onSimulate?: () => void }) {
  const tx = useTx();
  const [v, setV] = React.useState({ transcription: mine?.transcription ?? false, storeTranscript: mine?.storeTranscript ?? false, aiSummary: mine?.aiSummary ?? false });
  const [detail, setDetail] = React.useState(false);
  const items = [
    { k: "transcription" as const, l: tx({ ko: "음성 인식·자막·AI 통역 처리", en: "Speech recognition, subtitles and AI interpretation" }) },
    { k: "storeTranscript" as const, l: tx({ ko: "자막(텍스트) 저장", en: "Store transcript text" }) },
    { k: "aiSummary" as const, l: tx({ ko: "AI 회의록 생성", en: "Generate AI meeting notes" }) },
  ];
  const all = (c?: MeetingConsent) => !!c && c.transcription && c.storeTranscript && c.aiSummary;
  const some = (c?: MeetingConsent) => !!c && (c.transcription || c.storeTranscript || c.aiSummary);
  const state = (c?: MeetingConsent) => (all(c) ? tx({ ko: "동의함", en: "Agreed", ja: "同意済み" }) : some(c) ? tx({ ko: "일부 동의", en: "Partly", ja: "一部同意" }) : tx({ ko: "아직", en: "Not yet", ja: "未回答" }));
  return (
    <Card data-testid="consent-card" className="overflow-hidden">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <ShieldCheck className="size-4 text-primary" aria-hidden />
        <h2 className="flex-1 text-[15px] font-semibold">{tx({ ko: "AI 통역 동의", en: "AI interpreting consent", ja: "AI通訳への同意" })}</h2>
      </div>
      <div className="space-y-3 px-4 py-3 text-sm">
        <div className="grid grid-cols-2 gap-2">
          <Status label={tx({ ko: "나", en: "Me", ja: "自分" })} ok={all(mine)} text={state(mine)} />
          <Status label={tx({ ko: "상대방", en: "Other party" })} ok={all(other)} text={state(other)} demo={other?.userId === "demo-simulated-counterpart"} />
        </div>
        {!all(mine) && !detail && <p className="text-muted-foreground">{tx({ ko: "양쪽이 동의해야 AI 통역·자막·회의록을 쓸 수 있습니다. 녹음·녹화 파일은 저장하지 않습니다.", en: "Both sides must agree to use AI interpreting, captions and notes. No audio or video recordings are kept.", ja: "AI通訳・字幕・議事録の利用には双方の同意が必要です。録音・録画は保存しません。" })}</p>}
        {detail && items.map((i) => <label key={i.k} className="flex items-center justify-between gap-2"><span>{i.l}</span><Switch checked={v[i.k]} onCheckedChange={(c) => setV({ ...v, [i.k]: c })} aria-label={i.l} /></label>)}
        {(!all(mine) || detail) && (
          <Button className="w-full" onClick={() => { onSave(detail ? v : { transcription: true, storeTranscript: true, aiSummary: true }); setDetail(false); }} data-testid="save-consent">
            {detail ? tx({ ko: "저장", en: "Save" }) : tx({ ko: "동의하기", en: "Agree", ja: "同意する" })}
          </Button>
        )}
        <button type="button" onClick={() => setDetail(!detail)} aria-expanded={detail} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          {all(mine) && !detail ? tx({ ko: "동의 바꾸기", en: "Change", ja: "変更する" }) : tx({ ko: "항목별로 고르기", en: "Choose per item", ja: "項目ごとに選ぶ" })}
          <ChevronDown className={detail ? "size-4 rotate-180" : "size-4"} aria-hidden />
        </button>
        {onSimulate && !other && <Button size="sm" variant="outline" className="w-full" onClick={onSimulate} data-testid="simulate-consent" data-demo-mark>{tx({ ko: "DEMO: 상대방 동의 시뮬레이션", en: "Trial: simulate the other side's consent" })}</Button>}
      </div>
    </Card>
  );
}

function Status({ label, ok, text, demo }: { label: string; ok: boolean; text: string; demo?: boolean }) {
  return (
    <div className={ok ? "rounded-lg bg-success-soft px-3 py-2" : "rounded-lg bg-muted px-3 py-2"}>
      <p className="text-xs text-muted-foreground">{label}{demo && <Badge tone="demo" className="ml-1" data-demo-mark>SIMULATED</Badge>}</p>
      <p className={ok ? "flex items-center gap-1 font-medium text-success" : "font-medium"}>{ok && <Check className="size-4" aria-hidden />}{text}</p>
    </div>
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
              <div className="flex items-center justify-between gap-2"><Link href={`/app/buyers/${b.id}`} className="text-sm font-medium hover:underline">{b.companyName}</Link></div>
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
