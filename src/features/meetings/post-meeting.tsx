"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, Check, FileText, Pencil, Sparkles, X } from "lucide-react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card, CardContent, Input, Select, Textarea } from "@/components/ui/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { EmptyState, useFmt, RoleName } from "@/components/shared";
import { TRADE_TERM_LABELS } from "@/config/catalog";
import type { Locale, Meeting, MeetingSummary, SummaryItem, TradeTermField, TranscriptSegment, TranslationIssue } from "@/types/domain";
import { cn } from "@/lib/utils";
import { AgentPanel } from "@/features/agent/agent-panel";

export function PostMeetingPanels({ meeting }: { meeting: Meeting }) {
  const tx = useTx();
  const [tab, setTab] = React.useState("summary");
  const [highlight, setHighlight] = React.useState<string[]>([]);
  const jump = (ids: string[]) => { setHighlight(ids); setTab("transcript"); setTimeout(() => document.getElementById(`seg-${ids[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50); };
  const { actor } = useSession();
  return (
    <div className="space-y-4">
    {actor?.role === "EXPORTER" && <AgentPanel meetingId={meeting.id} showRerun />}
    <Card>
      <CardContent>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="max-w-full overflow-x-auto">
            <TabsTrigger value="summary">{tx({ ko: "AI 회의록", en: "AI notes" })}</TabsTrigger>
            <TabsTrigger value="transcript">{tx({ ko: "원문·번역 자막", en: "Transcript" })}</TabsTrigger>
            <TabsTrigger value="terms">{tx({ ko: "거래조건", en: "Trade terms" })}</TabsTrigger>
            <TabsTrigger value="tasks">{tx({ ko: "후속 업무", en: "Follow-ups" })}</TabsTrigger>
          </TabsList>
          <TabsContent value="summary"><SummaryPanel meeting={meeting} onJump={jump} /></TabsContent>
          <TabsContent value="transcript"><TranscriptPanel meetingId={meeting.id} highlight={highlight} /></TabsContent>
          <TabsContent value="terms"><TermsPanel meetingId={meeting.id} onJump={jump} /></TabsContent>
          <TabsContent value="tasks"><TasksPanel meeting={meeting} /></TabsContent>
        </Tabs>
      </CardContent>
    </Card>
    </div>
  );
}

function SummaryPanel({ meeting, onJump }: { meeting: Meeting; onJump: (ids: string[]) => void }) {
  const tx = useTx();
  const f = useFmt();
  const { actor } = useSession();
  // Notes are stored in Korean and English; Japanese screens start on the English version.
  const [lang, setLang] = React.useState<Locale>(f.locale === "ko" ? "ko" : "en");
  const [editing, setEditing] = React.useState(false);
  const q = useOp("summary.get", { meetingId: meeting.id });
  const gen = useMutate("summary.generate", { success: tx({ ko: "회의록 초안을 생성했습니다", en: "Draft notes generated" }) });
  const approve = useMutate("summary.approve", { success: tx({ ko: "회의록을 승인했습니다", en: "Notes approved" }) });
  const s = q.data;
  const party = actor!.role !== "ADMIN";
  if (!s) return (
    <EmptyState title={tx({ ko: "아직 회의록이 없습니다", en: "No notes yet" })} description={tx({ ko: "저장된 자막을 바탕으로 생성합니다. 양측의 자막 저장·AI 회의록 동의가 필요합니다.", en: "Generated from stored subtitles. Both parties must consent to the transcript and AI notes." })}
      action={party && <Button onClick={() => gen.mutate({ meetingId: meeting.id })} disabled={gen.isPending} data-testid="generate-summary"><Sparkles />{tx({ ko: "AI 회의록 생성", en: "Generate notes" })}</Button>} />
  );
  return (
    <div className="space-y-4 text-sm" data-testid="summary">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge tone={s.status === "APPROVED" ? "success" : "warning"}>{s.status === "APPROVED" ? tx({ ko: "양측 승인 완료", en: "Approved by both" }) : tx({ ko: "초안", en: "Draft" })}</Badge>
          <Badge tone="outline" data-demo-mark={s.provider === "OPENAI" ? undefined : ""}>{s.provider === "OPENAI" ? "OpenAI" : tx({ ko: "체험용 요약", en: "Trial summary" })}</Badge>
          <span className="flex gap-1 text-xs text-muted-foreground">
            {tx({ ko: "승인", en: "Approved by" })}:{" "}
            {s.approvedBy.length === 0 ? "–" : s.approvedBy.map((role, i) => <React.Fragment key={role}>{i > 0 && " · "}<RoleName role={role} /></React.Fragment>)}
          </span>
        </div>
        <div className="flex gap-1">
          <Button size="sm" variant={lang === "ko" ? "secondary" : "ghost"} onClick={() => setLang("ko")}>한국어</Button>
          <Button size="sm" variant={lang === "en" ? "secondary" : "ghost"} onClick={() => setLang("en")}>English</Button>
          {party && <Button size="sm" variant="outline" onClick={() => setEditing(!editing)}><Pencil />{tx({ ko: "수정", en: "Edit" })}</Button>}
          {party && <Button size="sm" variant="outline" onClick={() => gen.mutate({ meetingId: meeting.id })} disabled={gen.isPending}><Sparkles />{tx({ ko: "다시 생성", en: "Regenerate" })}</Button>}
          {party && !s.approvedBy.includes(actor!.role) && <Button size="sm" onClick={() => approve.mutate({ id: s.id })} data-testid="approve-summary"><Check />{tx({ ko: "승인", en: "Approve" })}</Button>}
        </div>
      </div>
      <p className="rounded-md bg-muted p-2 text-xs text-muted-foreground">{tx({ ko: "AI 회의록은 자막에 명시된 내용만 정리하며, 언급되지 않은 가격·수량·합의를 만들지 않습니다. 각 항목의 '출처'로 원문을 확인하세요.", en: "Notes only restate what the transcript says and never add prices, quantities or agreements. Use 'source' to check the original." })}</p>
      {editing ? <SummaryEditor s={s} lang={lang} onDone={() => setEditing(false)} /> : (
        <>
          <dl className="grid gap-2 sm:grid-cols-3">
            <div><dt className="text-xs text-muted-foreground">{tx({ ko: "참가자", en: "Participants" })}</dt><dd>{s.participants.join(", ")}</dd></div>
            <div><dt className="text-xs text-muted-foreground">{tx({ ko: "일시", en: "Held at" })}</dt><dd>{f.dt(s.heldAt)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">{tx({ ko: "상담 제품", en: "Products" })}</dt><dd>{s.products.join(", ") || "-"}</dd></div>
          </dl>
          <Section title={tx({ ko: "논의된 거래조건", en: "Terms discussed" })} items={Object.values(s.discussedTerms).filter(Boolean) as SummaryItem[]} lang={lang} onJump={onJump} />
          <Section title={tx({ ko: "합의한 조건(양측 확인)", en: "Agreed (confirmed by both)" })} items={s.agreed} lang={lang} onJump={onJump} empty={tx({ ko: "양측이 확인한 조건이 아직 없습니다.", en: "Nothing confirmed by both parties yet." })} />
          <Section title={tx({ ko: "미확정 조건", en: "Open items" })} items={s.open} lang={lang} onJump={onJump} />
          <Section title={tx({ ko: "바이어 관심사", en: "Buyer interests" })} items={s.buyerInterests} lang={lang} onJump={onJump} />
          <Section title={tx({ ko: "주요 질문과 답변", en: "Key Q&A" })} items={s.qa} lang={lang} onJump={onJump} />
          <div className="grid gap-2 sm:grid-cols-3">
            {[["샘플 요청", "Sample requested", s.sampleRequested], ["견적 요청", "Quote requested", s.quoteRequested], ["추가 미팅 필요", "Follow-up meeting", s.followUpMeetingNeeded]].map(([ko, en, v]) => (
              <div key={String(en)} className="rounded-md border p-2 text-xs"><p className="text-muted-foreground">{lang === "ko" ? ko : en}</p><p className="font-medium">{v === true ? tx({ ko: "예", en: "Yes" }) : v === false ? tx({ ko: "아니요", en: "No" }) : tx({ ko: "언급 없음", en: "Not mentioned" })}</p></div>
            ))}
          </div>
          <div>
            <h4 className="mb-1 text-xs font-semibold uppercase text-muted-foreground">{tx({ ko: "후속 업무", en: "Follow-ups" })}</h4>
            <ul className="list-inside list-disc">{s.followUps.map((x, i) => <li key={i}>{x.text[lang]} <span className="text-xs text-muted-foreground">(<RoleName role={x.owner} />{x.dueDate ? ` · ${f.d(x.dueDate)}` : ""})</span></li>)}</ul>
          </div>
        </>
      )}
    </div>
  );
}

function Section({ title, items, lang, onJump, empty }: { title: string; items: SummaryItem[]; lang: Locale; onJump: (ids: string[]) => void; empty?: string }) {
  const tx = useTx();
  return (
    <div>
      <h4 className="mb-1 text-xs font-semibold uppercase text-muted-foreground">{title}</h4>
      {items.length === 0 ? <p className="text-xs text-muted-foreground">{empty ?? "-"}</p> : (
        <ul className="space-y-1">{items.map((it, i) => (
          <li key={i} className="flex items-start justify-between gap-2 whitespace-pre-wrap">
            <span>{it.text[lang]}</span>
            {it.segmentIds.length > 0 && <button type="button" className="shrink-0 text-xs text-accent hover:underline" onClick={() => onJump(it.segmentIds)}>{tx({ ko: "출처", en: "source" })}</button>}
          </li>
        ))}</ul>
      )}
    </div>
  );
}

function SummaryEditor({ s, lang, onDone }: { s: MeetingSummary; lang: Locale; onDone: () => void }) {
  const tx = useTx();
  const keys = ["open", "buyerInterests", "qa"] as const;
  const [draft, setDraft] = React.useState(() => Object.fromEntries(keys.map((k) => [k, s[k].map((i) => i.text[lang]).join("\n---\n")])) as Record<(typeof keys)[number], string>);
  const [follow, setFollow] = React.useState(s.followUps.map((f) => f.text[lang]).join("\n"));
  const upd = useMutate("summary.update", { success: tx({ ko: "회의록을 수정했습니다(승인 초기화)", en: "Notes updated (approvals reset)" }), onSuccess: onDone });
  const save = () => {
    const patch: Record<string, unknown> = {};
    for (const k of keys) {
      const parts = draft[k].split("\n---\n").map((x) => x.trim()).filter(Boolean);
      patch[k] = parts.map((p, i) => ({ text: { ...(s[k][i]?.text ?? { ko: p, en: p }), [lang]: p }, segmentIds: s[k][i]?.segmentIds ?? [] }));
    }
    patch.followUps = follow.split("\n").map((x) => x.trim()).filter(Boolean).map((p, i) => ({ ...(s.followUps[i] ?? { owner: "EXPORTER", dueDate: null }), text: { ...(s.followUps[i]?.text ?? { ko: p, en: p }), [lang]: p } }));
    upd.mutate({ id: s.id, patch });
  };
  const labels = { open: tx({ ko: "미확정 조건", en: "Open items" }), buyerInterests: tx({ ko: "바이어 관심사", en: "Buyer interests" }), qa: "Q&A" };
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">{tx({ ko: `${lang === "ko" ? "한국어" : "영어"} 텍스트를 수정합니다. 항목은 '---' 줄로 구분합니다. 수정 시 기존 승인은 초기화됩니다.`, en: `Editing the ${lang === "ko" ? "Korean" : "English"} text. Separate items with a '---' line. Editing resets approvals.`, ja: `${lang === "ko" ? "韓国語" : "英語"}のテキストを編集します。項目は「---」の行で区切ります。編集すると承認はリセットされます。` })}</p>
      {keys.map((k) => <div key={k}><p className="mb-1 text-xs font-medium">{labels[k]}</p><Textarea rows={4} value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} /></div>)}
      <div><p className="mb-1 text-xs font-medium">{tx({ ko: "후속 업무(줄바꿈 구분)", en: "Follow-ups (one per line)" })}</p><Textarea rows={3} value={follow} onChange={(e) => setFollow(e.target.value)} /></div>
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onDone}>{tx({ ko: "취소", en: "Cancel" })}</Button><Button onClick={save} disabled={upd.isPending}>{tx({ ko: "저장", en: "Save" })}</Button></div>
    </div>
  );
}

export function SegmentRow({ seg, issues, highlight, onIssue }: { seg: TranscriptSegment; issues: TranslationIssue[]; highlight?: boolean; onIssue?: (id: string, status: TranslationIssue["status"]) => void }) {
  const tx = useTx();
  return (
    <div id={`seg-${seg.id}`} className={cn("rounded-md border p-3", highlight && "border-accent bg-primary-soft/40", issues.some((i) => i.status !== "DISMISSED") && "border-danger/40")} data-testid="segment">
      <div className="mb-1 flex items-center gap-2 text-[11px] text-muted-foreground"><Badge tone={seg.speakerRole === "EXPORTER" ? "primary" : "default"}><RoleName role={seg.speakerRole} /></Badge>{seg.sourceLang.toUpperCase()} → {seg.targetLang.toUpperCase()}<span>{Math.round(seg.offsetMs / 1000)}s</span></div>
      <p className="text-sm text-muted-foreground">{seg.sourceText}</p>
      <p className={cn("mt-1 text-sm font-medium", seg.correctedText && "line-through decoration-danger/60 opacity-70")}>{seg.translatedText}</p>
      {seg.correctedText && <p className="mt-1 text-sm font-medium text-success">✓ {seg.correctedText} <span className="text-[10px] font-normal">({tx({ ko: "용어 정정 자막", en: "glossary-corrected" })})</span></p>}
      {issues.map((i) => (
        <div key={i.id} className={cn("mt-2 flex items-start gap-2 rounded bg-danger-soft p-2 text-xs text-danger", i.status === "DISMISSED" && "opacity-50")} data-testid="issue">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          <div className="flex-1"><p className="font-medium">{tx(i.message)}</p><p className="text-danger/80">{tx({ ko: "원문", en: "Source" })}: {i.sourceValue} · {tx({ ko: "번역", en: "Translation" })}: {i.translatedValue}{i.suggestion ? ` · ${tx({ ko: "제안", en: "Suggest" })}: ${i.suggestion}` : ""}</p>
            <p className="mt-0.5 text-[10px] text-danger/70">{tx({ ko: "오류 후보입니다. 확정된 사실이 아니므로 당사자 재확인이 필요합니다.", en: "Candidate only. Confirm it with the other party." })}</p></div>
          {onIssue && i.status === "OPEN" && <div className="flex gap-1"><Button size="sm" variant="outline" className="h-6 px-2 text-[10px]" onClick={() => onIssue(i.id, "CONFIRMED_ERROR")}>{tx({ ko: "오역 확인", en: "Is error" })}</Button><Button size="sm" variant="ghost" className="h-6 px-2 text-[10px]" onClick={() => onIssue(i.id, "DISMISSED")}>{tx({ ko: "무시", en: "Dismiss" })}</Button></div>}
          {i.status !== "OPEN" && <Badge tone="outline">{i.status === "CONFIRMED_ERROR" ? tx({ ko: "오역 확인됨", en: "Confirmed error", ja: "誤訳と確認" }) : tx({ ko: "문제 없음", en: "Dismissed", ja: "問題なし" })}</Badge>}
        </div>
      ))}
    </div>
  );
}

function TranscriptPanel({ meetingId, highlight }: { meetingId: string; highlight: string[] }) {
  const tx = useTx();
  const segs = useOp("transcripts.list", { meetingId });
  const issues = useOp("issues.list", { meetingId });
  const setIssue = useMutate("issues.setStatus");
  const { actor } = useSession();
  if (!segs.data?.length) return <EmptyState title={tx({ ko: "저장된 자막이 없습니다", en: "No stored transcript" })} description={tx({ ko: "양측이 자막 저장에 동의한 경우에만 저장됩니다.", en: "Stored only when both parties consent." })} />;
  const open = (issues.data ?? []).filter((i) => i.status !== "DISMISSED").length;
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground"><FileText className="mr-1 inline size-3.5" />{segs.data.length} {tx({ ko: "개 발화", en: "segments" })} · {tx({ ko: "오류 후보", en: "issue candidates" })} {open}</p>
      {segs.data.map((s) => <SegmentRow key={s.id} seg={s} issues={(issues.data ?? []).filter((i) => i.segmentId === s.id)} highlight={highlight.includes(s.id)} onIssue={actor!.role !== "ADMIN" ? (id, status) => setIssue.mutate({ id, status }) : undefined} />)}
    </div>
  );
}

export function TermsPanel({ meetingId, onJump, compact }: { meetingId: string; onJump?: (ids: string[]) => void; compact?: boolean }) {
  const tx = useTx();
  const { actor } = useSession();
  const q = useOp("terms.list", { meetingId });
  const extract = useMutate("terms.extract", { success: tx({ ko: "거래조건을 추출했습니다", en: "Terms extracted" }) });
  const confirm = useMutate("terms.confirm");
  const [editing, setEditing] = React.useState<string | null>(null);
  const [val, setVal] = React.useState("");
  const party = actor!.role !== "ADMIN";
  const mine = actor!.role === "EXPORTER" ? "exporter" : "buyer";
  const grouped = (q.data ?? []).filter((t) => t.status !== "REJECTED").sort((a, b) => a.field.localeCompare(b.field));
  return (
    <div className="space-y-2" data-testid="terms">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{tx({ ko: "AI가 추출한 후보입니다. 계약 조건으로 자동 확정되지 않으며, 양측이 모두 확인해야 '확정'됩니다.", en: "Candidates extracted by AI. Nothing is final until both parties confirm." })}</p>
        {party && !compact && <Button size="sm" variant="outline" onClick={() => extract.mutate({ meetingId })}><Sparkles />{tx({ ko: "다시 추출", en: "Re-extract" })}</Button>}
      </div>
      {grouped.length === 0 && <EmptyState title={tx({ ko: "추출된 조건이 없습니다", en: "No terms yet" })} />}
      {grouped.map((t) => (
        <div key={t.id} className="flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm">
          <Badge tone="outline" className="w-28 justify-center">{tx(TRADE_TERM_LABELS[t.field as TradeTermField])}</Badge>
          {editing === t.id ? <Input className="h-8 w-40" value={val} onChange={(e) => setVal(e.target.value)} /> : <span className="font-medium">{t.value}</span>}
          <span className="text-[11px] text-muted-foreground">EXP {t.confirmation.exporter ? "✓" : "–"} · BUY {t.confirmation.buyer ? "✓" : "–"}</span>
          {t.status === "CONFIRMED" ? <Badge tone="success">{tx({ ko: "양측 확인", en: "Confirmed" })}</Badge> : <Badge tone="warning">{tx({ ko: "후보", en: "Candidate" })}</Badge>}
          {onJump && <button type="button" className="text-xs text-accent hover:underline" onClick={() => onJump(t.segmentIds)}>{tx({ ko: "원문", en: "source" })}</button>}
          {party && (
            <span className="ml-auto flex gap-1">
              {editing === t.id
                ? <Button size="sm" className="h-7" onClick={() => { confirm.mutate({ id: t.id, accept: true, value: val }); setEditing(null); }}>{tx({ ko: "수정 확인", en: "Save & confirm" })}</Button>
                : <Button size="sm" variant="ghost" className="h-7" onClick={() => { setEditing(t.id); setVal(t.value); }}><Pencil /></Button>}
              {!t.confirmation[mine] && <Button size="sm" variant="outline" className="h-7" onClick={() => confirm.mutate({ id: t.id, accept: true })} aria-label="confirm"><Check /></Button>}
              <Button size="sm" variant="ghost" className="h-7" onClick={() => confirm.mutate({ id: t.id, accept: false })} aria-label="reject"><X /></Button>
            </span>
          )}
          {!compact && <p className="w-full text-xs text-muted-foreground">“{t.sourceQuote}”</p>}
        </div>
      ))}
    </div>
  );
}

function TasksPanel({ meeting }: { meeting: Meeting }) {
  const tx = useTx();
  const f = useFmt();
  const { actor } = useSession();
  const q = useOp("tasks.list");
  const create = useMutate("tasks.create");
  const update = useMutate("tasks.update");
  const roleLabel = useTranslations("roles");
  const [title, setTitle] = React.useState("");
  const [owner, setOwner] = React.useState<"EXPORTER" | "BUYER">(actor!.role === "BUYER" ? "BUYER" : "EXPORTER");
  const [due, setDue] = React.useState("");
  const list = (q.data ?? []).filter((t) => t.meetingId === meeting.id);
  return (
    <div className="space-y-2">
      {list.map((t) => (
        <label key={t.id} className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={t.done} onChange={(e) => update.mutate({ id: t.id, done: e.target.checked })} disabled={actor!.role === "ADMIN"} />
          <span className={cn("flex-1", t.done && "line-through text-muted-foreground")}>{t.title}</span>
          <Badge tone="outline"><RoleName role={t.ownerRole} /></Badge><span className="text-xs text-muted-foreground">{f.d(t.dueDate)}</span>
        </label>
      ))}
      {list.length === 0 && <p className="text-sm text-muted-foreground">-</p>}
      {actor!.role !== "ADMIN" && (
        <form className="flex flex-wrap gap-2 border-t pt-3" onSubmit={(e) => { e.preventDefault(); if (title.trim()) create.mutate({ meetingId: meeting.id, title, ownerRole: owner, dueDate: due ? new Date(due).toISOString() : null }, { onSuccess: () => setTitle("") }); }}>
          <Input className="flex-1" placeholder={tx({ ko: "업무 추가", en: "Add task" })} value={title} onChange={(e) => setTitle(e.target.value)} />
          <Select className="w-auto" value={owner} onChange={(e) => setOwner(e.target.value as "EXPORTER")} aria-label={tx({ ko: "담당", en: "Owner", ja: "担当" })}><option value="EXPORTER">{roleLabel("EXPORTER")}</option><option value="BUYER">{roleLabel("BUYER")}</option></Select>
          <Input type="date" className="w-44" value={due} onChange={(e) => setDue(e.target.value)} aria-label={tx({ ko: "마감일", en: "Due date", ja: "期限" })} />
          <Button type="submit" size="sm">{tx({ ko: "추가", en: "Add" })}</Button>
        </form>
      )}
    </div>
  );
}
