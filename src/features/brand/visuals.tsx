"use client";

import * as React from "react";
import Image from "next/image";
import { CalendarDays } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";

/**
 * The moving photo stack (brand panel, home hero) and the static example screen. Photos and words: ./photos.ts.
 */
import { CARD_SETS, photoSrc, type Card, type VisualId } from "./photos";

export type { VisualId } from "./photos";
type T3 = { ko: string; en: string; ja: string };

/* ───────────── Photo stack ───────────── */

/**
 * Design size (the panel's Fit scales it down on narrow windows). The photo is 2/3 of the old two-card row
 * (2 × 290 + 16 = 596 → about 400 px wide), 3:2 like the photos themselves; the stack spans STAGE_W.
 */
export const STAGE_W = 560;
const PHOTO_W = 402, PHOTO_H = 268;

/**
 * State s (0…n-1): photos 0…s are on the stage, photo k at k/(n-1) of the free width, each new one on top.
 * Moving to s+1: the next photo starts exactly over the current top photo and slides one step right while it
 * fades in, so the earlier ones stay visible as edges ("넘어오는"). After the last one the stack starts again:
 * the upper photos fade out and the first one is alone at the left.
 */
const REDUCE = "(prefers-reduced-motion: reduce)";
const subscribeReduce = (cb: () => void) => { const m = window.matchMedia(REDUCE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
/**
 * The device's reduced-motion setting. Read through useSyncExternalStore so the first client render matches the
 * server's (no setting known) and React then re-renders with the real value; reading it during hydration instead
 * left the server's stack state in the DOM (React does not patch mismatched attributes).
 */
function useReduce() {
  return React.useSyncExternalStore(subscribeReduce, () => window.matchMedia(REDUCE).matches, () => false);
}

function PhotoStack({ cards, every = 3200 }: { cards: Card[]; every?: number }) {
  const tx = useTx();
  const reduce = useReduce();
  const n = cards.length;
  const [auto, setAuto] = React.useState(0);
  const [picked, setPicked] = React.useState<number | null>(null);
  const [hold, setHold] = React.useState(false);
  // Reduced motion: no timer and no transitions; the full stack is shown (the dots still switch photos).
  const s = reduce ? (picked ?? n - 1) : auto;
  const still = hold || !!reduce;
  React.useEffect(() => {
    if (still || n < 2) return;
    const id = window.setInterval(() => setAuto((x) => (x + 1) % n), every);
    return () => window.clearInterval(id);
  }, [still, n, every]);
  const step = n > 1 ? (STAGE_W - PHOTO_W) / (n - 1) : 0;

  return (
    <div onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocusCapture={() => setHold(true)} onBlurCapture={() => setHold(false)}>
      <div className="relative" style={{ width: STAGE_W, height: PHOTO_H }} aria-hidden data-testid="photo-stack" data-state={s}>
        {cards.map((c, k) => {
          const on = k <= s;
          const top = k === s;
          // Photos above the current top wait, invisible, over the top photo, ready to slide in.
          const x = on ? k * step : Math.max(0, s) * step;
          return (
            <div key={c.slot} data-slot={c.slot} data-on={on || undefined}
              className={cn("absolute left-0 top-0", !reduce && "transition-[transform,opacity] duration-[700ms] ease-[var(--ease-obsidian)]")}
              style={{ width: PHOTO_W, height: PHOTO_H, zIndex: k + 1, transform: `translateX(${x}px)`, opacity: on ? 1 : 0 }}>
              <PhotoCard card={c} top={top} priority={k === 0} />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-center" data-testid="visual-dots">
        {cards.map((c, k) => (
          <button key={c.slot} type="button" onClick={() => { setAuto(k); setPicked(k); }} aria-current={k === s}
            aria-label={tx({ ko: `사진 ${k + 1}/${n}: ${plain(tx(c.title))}`, en: `Photo ${k + 1} of ${n}: ${plain(tx(c.title))}`, ja: `写真 ${k + 1}/${n}：${plain(tx(c.title))}` })}
            className="group grid h-9 min-w-9 place-items-center">
            <span className={cn("block h-1.5 rounded-full transition-[width,background-color] duration-300", k === s ? "w-6 bg-white" : "w-1.5 bg-white/35 group-hover:bg-white/60")} />
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * One photo. Its words show only while it is on top (covered photos would otherwise show cut-off text at their edge);
 * covered photos are shaded a little so the stack reads as layers of metal-framed prints.
 * The shade under the words is gunmetal-950 and strong enough for white text on any photo (≥ 4.5:1 at the kicker).
 */
function PhotoCard({ card, top, priority }: { card: Card; top: boolean; priority?: boolean }) {
  const tx = useTx();
  return (
    <div className="relative h-full w-full overflow-hidden rounded-[16px] bg-gunmetal-800 text-white shadow-photo ring-1 ring-[var(--metallic-border)]">
      <Image src={photoSrc(card.photo)} alt="" fill sizes="420px" priority={priority} className="object-cover" />
      <div className={cn("absolute inset-0 bg-gunmetal-950 transition-opacity duration-500", top ? "opacity-0" : "opacity-25")} />
      <div className={cn("absolute inset-0 bg-[linear-gradient(180deg,rgba(35,42,51,0)_28%,rgba(35,42,51,0.5)_46%,rgba(35,42,51,0.78)_62%,rgba(35,42,51,0.92)_100%)] transition-opacity duration-500", top ? "opacity-100" : "opacity-0")} />
      {/* A thin specular edge on top of the print: the "metal" finish, static. */}
      <div className="pointer-events-none absolute inset-0 rounded-[16px] shadow-[var(--metallic-edge)]" />
      <div className={cn("absolute inset-x-0 bottom-0 px-5 pb-5 transition-opacity duration-500", top ? "opacity-100 delay-200" : "opacity-0")}>
        <p className="text-[13px] font-medium text-white/85">{tx(card.kicker)}</p>
        <p className="mt-1 font-display text-[21px] font-semibold leading-[1.28] tracking-[-0.02em] text-white"><Phrases text={tx(card.title)} /></p>
      </div>
    </div>
  );
}

const plain = (s: string) => s.replace(/\|/g, " ").replace(/\s+/g, " ").trim();

/* ───────────── Example screen (home page call-to-action only) ───────────── */

/** A static example of the home screen after sign-in: fictional companies, no photos. */
export function AgendaExample() {
  const tx = useTx();
  const meetings: { d: string; who: string; when: T3 }[] = [
    { d: "12/5", who: "Saigon Glow Co.", when: { ko: "목 오후 10:00 · 화상 미팅", en: "Thu 10:00 PM · Video meeting", ja: "木 22:00・ビデオ商談" } },
    { d: "12/6", who: "Lion City Beauty Hub", when: { ko: "금 오전 10:00 · 화상 미팅", en: "Fri 10:00 AM · Video meeting", ja: "金 10:00・ビデオ商談" } },
  ];
  const todos: T3[] = [
    { ko: "견적서 보내기 · Maple Glow", en: "Send a quote · Maple Glow", ja: "見積書を送る・Maple Glow" },
    { ko: "샘플 배송 정보 입력", en: "Add sample shipping details", ja: "サンプルの発送情報を入力" },
  ];
  return (
    <div className="on-light w-full max-w-[500px] overflow-hidden rounded-[18px] bg-card text-[14px] text-foreground shadow-photo ring-1 ring-[var(--metallic-border)]">
      <p className="px-6 pb-3 pt-5 text-[16px] font-semibold">{tx({ ko: "다가오는 미팅", en: "Upcoming meetings", ja: "今後の商談" })}</p>
      <ul className="border-t">
        {meetings.map((m) => (
          <li key={m.who} className="flex items-center gap-3.5 border-b px-6 py-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-primary text-[17px] font-semibold text-primary-foreground" aria-hidden>{m.who[0]}</span>
            <div className="min-w-0 flex-1"><p className="font-medium">{m.who}</p><p className="mt-0.5 text-[13px] text-muted-foreground">{tx(m.when)}</p></div>
            <span className="rounded-[8px] border px-2 py-1 text-[12.5px] font-medium tabular-nums text-muted-foreground">{m.d}</span>
          </li>
        ))}
      </ul>
      <p className="px-6 pb-2 pt-4 text-[13px] font-semibold text-muted-foreground">{tx({ ko: "할 일", en: "To do", ja: "やること" })}</p>
      <ul className="px-6 pb-5">
        {todos.map((t, i) => <li key={i} className="flex items-center gap-2.5 py-1.5"><CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />{tx(t)}</li>)}
      </ul>
      <p className="border-t px-6 py-2.5 text-[12px] text-subtle-foreground">{tx({ ko: "화면 예시 · 가상 데이터", en: "Example screen · fictional data", ja: "画面例・架空のデータ" })}</p>
    </div>
  );
}

/** Text whose lines may break only between the phrases marked with "|". */
export function Phrases({ text }: { text: string }) {
  const parts = text.split("|");
  // Japanese has no spaces between words: phrases join directly (<wbr> still allows the break).
  const cjk = /[぀-ヿ㐀-鿿、。・]$/;
  return <>{parts.map((p, i) => <React.Fragment key={i}>{i > 0 && (cjk.test(parts[i - 1]) ? <wbr /> : " ")}<span className="inline-block">{p}</span></React.Fragment>)}</>;
}

/** Home page hero: the platform photos, scaled down to fit narrow screens (the stage is laid out at STAGE_W). */
export function HomeCards() {
  const box = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState(1);
  React.useLayoutEffect(() => {
    const b = box.current;
    if (!b) return;
    const update = () => setScale(Math.min(1, b.clientWidth / STAGE_W));
    const ro = new ResizeObserver(update);
    ro.observe(b);
    update();
    return () => ro.disconnect();
  }, []);
  return (
    // The stage is positioned absolutely so it never widens the page on phones; only its scaled size takes space.
    <div ref={box} className="relative mx-auto w-full" style={{ maxWidth: STAGE_W, height: (PHOTO_H + 44) * scale }}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: STAGE_W, transform: `scale(${scale})` }}><PhotoStack cards={CARD_SETS.home} /></div>
    </div>
  );
}

/** The photo stack for one step. The pictures are decorative; the dots carry the words for screen readers. */
export function PanelVisual({ id }: { id: VisualId }) {
  return <PhotoStack cards={CARD_SETS[id]} />;
}
