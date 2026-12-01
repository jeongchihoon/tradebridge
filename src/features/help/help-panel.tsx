"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import { Dialog as D } from "radix-ui";
import { ArrowRight, BookOpen, ChevronLeft, CircleHelp, Lightbulb, Send, X } from "lucide-react";
import { useSession, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { guideById, guidesForPath, pick, type Guide } from "./guides";
import { isUiLocale } from "@/i18n/locales";

type Tab = "ask" | "guide";
interface HelpState { open: (opts?: { guideId?: string; tab?: Tab }) => void }
const HelpCtx = React.createContext<HelpState>({ open: () => {} });
export const useHelp = () => React.useContext(HelpCtx);

interface Msg { role: "user" | "assistant"; text: string; guides?: { id: string; title: string }[] }

/** App-wide help: a "도움말" button (always visible) opening a side panel with page guides + an AI helper. */
export function HelpProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState<Tab>("guide");
  const [guideId, setGuideId] = React.useState<string | null>(null);
  const open = React.useCallback((opts?: { guideId?: string; tab?: Tab }) => {
    setGuideId(opts?.guideId ?? null);
    setTab(opts?.tab ?? (opts?.guideId ? "guide" : "guide"));
    setOpen(true);
  }, []);
  const value = React.useMemo(() => ({ open }), [open]);
  return (
    <HelpCtx.Provider value={value}>
      {children}
      <HelpLauncher onOpen={() => open()} />
      <D.Root open={isOpen} onOpenChange={setOpen}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-black/20" />
          <D.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l bg-card shadow-xl outline-none" aria-describedby={undefined}>
            <HelpPanelBody tab={tab} setTab={setTab} guideId={guideId} setGuideId={setGuideId} />
          </D.Content>
        </D.Portal>
      </D.Root>
    </HelpCtx.Provider>
  );
}

function HelpLauncher({ onOpen }: { onOpen: () => void }) {
  const tx = useTx();
  return (
    <button type="button" onClick={onOpen} data-testid="help-launcher"
      className="fixed bottom-5 right-5 z-40 inline-flex h-12 items-center gap-2 rounded-full border bg-card px-5 text-[15px] font-medium text-foreground shadow-lg hover:bg-muted">
      <CircleHelp className="size-5 text-primary" aria-hidden />{tx({ ko: "도움말", en: "Help" })}
    </button>
  );
}

function HelpPanelBody({ tab, setTab, guideId, setGuideId }: { tab: Tab; setTab: (t: Tab) => void; guideId: string | null; setGuideId: (id: string | null) => void }) {
  const tx = useTx();
  const { actor } = useSession();
  const path = usePathname();
  const pageGuides = guidesForPath(path, actor!.role);
  const guide = guideId ? guideById(guideId) : null;
  return (
    <>
      <div className="flex items-center justify-between border-b px-5 py-4">
        <D.Title className="text-lg font-semibold tracking-tight">{tx({ ko: "도움말", en: "Help" })}</D.Title>
        <D.Close className="rounded-md p-1.5 text-muted-foreground hover:bg-muted" aria-label={tx({ ko: "닫기", en: "Close" })}><X className="size-5" /></D.Close>
      </div>
      <div className="grid grid-cols-2 gap-1 border-b bg-muted/50 p-1.5" role="tablist">
        {([["guide", tx({ ko: "이 화면 사용법", en: "This page" })], ["ask", tx({ ko: "도우미에게 묻기", en: "Ask the helper" })]] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={cn("h-10 rounded-md text-[15px] font-medium", tab === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{label}</button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "guide" ? (
          guide ? (
            <div className="p-5">
              <button onClick={() => setGuideId(null)} className="mb-3 inline-flex items-center gap-1 text-sm text-accent hover:underline"><ChevronLeft className="size-4" />{tx({ ko: "목록으로", en: "Back" })}</button>
              <GuideView guide={guide} compact />
            </div>
          ) : (
            <GuideList guides={pageGuides} onPick={setGuideId} onAsk={() => setTab("ask")} />
          )
        ) : (
          <AskHelper onOpenGuide={(id) => { setGuideId(id); setTab("guide"); }} />
        )}
      </div>
      <div className="border-t px-5 py-3">
        <D.Close asChild>
          <Link href="/app/help" className="inline-flex items-center gap-1.5 text-[15px] font-medium text-accent hover:underline"><BookOpen className="size-4" />{tx({ ko: "전체 사용법 보기", en: "All guides" })}</Link>
        </D.Close>
      </div>
    </>
  );
}

function GuideList({ guides, onPick, onAsk }: { guides: Guide[]; onPick: (id: string) => void; onAsk: () => void }) {
  const tx = useTx();
  const locale = useLocale();
  return (
    <div className="space-y-3 p-5">
      {guides.length === 0 && <p className="text-[15px] text-muted-foreground">{tx({ ko: "이 화면에 대한 안내가 아직 없습니다. 도우미에게 물어보시거나 전체 사용법을 확인해 주세요.", en: "No guide for this page yet. Ask the helper or open all guides." })}</p>}
      {guides.map((g) => (
        <button key={g.id} onClick={() => onPick(g.id)} className="flex w-full items-start gap-3 rounded-lg border p-4 text-left hover:bg-muted/60">
          <BookOpen className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <span className="flex-1"><span className="block text-[15px] font-semibold">{pick(g.title, locale)}</span><span className="mt-1 block text-sm text-muted-foreground">{pick(g.summary, locale)}</span></span>
          <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      ))}
      <button onClick={onAsk} className="flex w-full items-center gap-3 rounded-lg bg-primary-soft p-4 text-left text-primary">
        <CircleHelp className="size-5 shrink-0" aria-hidden />
        <span className="text-[15px] font-medium">{tx({ ko: "궁금한 걸 직접 물어보기", en: "Ask your own question" })}</span>
      </button>
    </div>
  );
}

export function GuideView({ guide, compact }: { guide: Guide; compact?: boolean }) {
  const tx = useTx();
  const locale = useLocale();
  const videoPath = guide.video?.replace(/\.webm$/, "");
  return (
    <article>
      <h2 className={cn("font-semibold tracking-tight", compact ? "text-lg" : "text-[22px]")}>{pick(guide.title, locale)}</h2>
      <p className="mt-2 text-[15px] text-muted-foreground">{pick(guide.summary, locale)}</p>
      {videoPath && (
        <figure className="mt-5 space-y-2">
          <video aria-label={pick(guide.title, locale)} controls playsInline preload="metadata" className="aspect-[8/5] w-full rounded-lg bg-muted">
            <source src={guide.video} type="video/webm" />
            <track kind="captions" src={`${videoPath}.ko.vtt`} srcLang="ko" label="한국어" default={locale === "ko"} />
            <track kind="captions" src={`${videoPath}.en.vtt`} srcLang="en" label="English" default={locale !== "ko"} />
          </video>
          <figcaption className="text-sm text-muted-foreground">{tx({ ko: "예시 화면으로 녹화한 영상입니다. 소리 없이 자막으로 안내합니다.", en: "This recording uses a sample account and is silent. Turn on captions for instructions." })}</figcaption>
        </figure>
      )}
      <ol className="mt-5 space-y-4">
        {guide.steps.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{i + 1}</span>
            <div className="flex-1 pt-0.5">
              <p className="text-[15px] font-semibold">{pick(s.title, locale)}</p>
              <p className="mt-1 text-[15px] leading-relaxed text-foreground/80">{pick(s.body, locale)}</p>
              {s.href && s.action && (() => {
                const link = <Link href={s.href} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">{pick(s.action, locale)}<ArrowRight className="size-3.5" /></Link>;
                return compact ? <D.Close asChild>{link}</D.Close> : link;
              })()}
            </div>
          </li>
        ))}
      </ol>
      {guide.tips?.length ? (
        <div className="mt-5 rounded-lg bg-warning-soft p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-warning"><Lightbulb className="size-4" />{tx({ ko: "알아두면 좋아요", en: "Good to know" })}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">{guide.tips.map((t, i) => <li key={i}>{pick(t, locale)}</li>)}</ul>
        </div>
      ) : null}
    </article>
  );
}

const SUGGESTED: Record<string, { ko: string; en: string }[]> = {
  EXPORTER: [
    { ko: "처음인데 무엇부터 하면 되나요?", en: "I'm new. Where do I start?" },
    { ko: "제품은 어떻게 등록하나요?", en: "How do I add a product?" },
    { ko: "바이어 점수는 무슨 뜻인가요?", en: "What does the buyer score mean?" },
    { ko: "화상회의에서 통역이 안 들려요", en: "I can't hear the interpreter in the meeting" },
  ],
  BUYER: [
    { ko: "처음인데 무엇부터 하면 되나요?", en: "I'm new. Where do I start?" },
    { ko: "미팅 요청에 어떻게 답하나요?", en: "How do I answer a meeting request?" },
    { ko: "견적이나 샘플은 어떻게 요청하나요?", en: "How do I request a quote or sample?" },
  ],
  ADMIN: [{ ko: "수출기업은 처음에 무엇을 하나요?", en: "What does an exporter do first?" }],
};

function AskHelper({ onOpenGuide }: { onOpenGuide: (id: string) => void }) {
  const tx = useTx();
  const locale = useLocale();
  const { client, actor } = useSession();
  const path = usePathname();
  const [msgs, setMsgs] = React.useState<Msg[]>([]);
  const [q, setQ] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const endRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { const el = endRef.current?.parentElement?.parentElement; if (el) el.scrollTop = el.scrollHeight; }, [msgs, busy]);

  async function ask(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const history = msgs.map((m) => ({ role: m.role, text: m.text })).slice(-6);
    setMsgs((m) => [...m, { role: "user", text: question }]);
    setQ("");
    setBusy(true);
    try {
      const r = await client.call("assistant.ask", { question, page: path, history, uiLocale: isUiLocale(locale) ? locale : undefined });
      setMsgs((m) => [...m, { role: "assistant", text: r.answer, guides: r.guides }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "assistant", text: tx({ ko: "지금은 답변을 가져오지 못했어요. 잠시 후 다시 시도하시거나 '이 화면 사용법'을 확인해 주세요.", en: "I couldn't get an answer right now. Try again shortly or check 'This page'." }) + `\n(${(e as Error).message})` }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1 space-y-4 p-5">
        <div className="rounded-lg bg-muted p-4 text-[15px]">
          {tx({ ko: "사용 방법이 궁금하면 편하게 물어보세요. 버튼 위치와 순서를 차근차근 알려드려요.", en: "Ask anything about using the service. I'll walk you through the buttons step by step." })}
        </div>
        {msgs.length === 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{tx({ ko: "이런 걸 물어볼 수 있어요", en: "You could ask" })}</p>
            {(SUGGESTED[actor!.role] ?? []).map((s, i) => (
              <button key={i} onClick={() => ask(tx(s))} className="block w-full rounded-lg border px-4 py-3 text-left text-[15px] hover:bg-muted/60">{tx(s)}</button>
            ))}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <div className={cn("max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-[15px] leading-relaxed", m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted")}>
              {m.text}
              {m.guides && m.guides.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-black/10 pt-3">
                  {m.guides.map((g) => <button key={g.id} onClick={() => onOpenGuide(g.id)} className="rounded-full bg-card px-3 py-1 text-sm font-medium text-accent hover:underline">{g.title}</button>)}
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && <p className="text-sm text-muted-foreground" aria-live="polite">{tx({ ko: "답변을 준비하고 있어요…", en: "Preparing an answer…" })}</p>}
        <div ref={endRef} />
      </div>
      <form className="sticky bottom-0 flex items-end gap-2 border-t bg-card p-4" onSubmit={(e) => { e.preventDefault(); void ask(q); }}>
        <Textarea value={q} onChange={(e) => setQ(e.target.value)} rows={2} className="min-h-12 resize-none"
          aria-label={tx({ ko: "질문 입력", en: "Your question" })} placeholder={tx({ ko: "예: 견적은 어디서 보내나요?", en: "e.g. Where do I send a quote?" })}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void ask(q); } }} />
        <Button type="submit" size="icon" disabled={busy || !q.trim()} aria-label={tx({ ko: "보내기", en: "Send" })}><Send /></Button>
      </form>
    </div>
  );
}
