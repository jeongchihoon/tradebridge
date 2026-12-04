"use client";

import { AlertCircle, Bookmark, CalendarDays, Check, ChevronRight, Languages, ShieldCheck } from "lucide-react";
import { Fragment } from "react";
import { useTx } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";

/**
 * Example screens for the brand panel, drawn in code with the app's own tokens (user directive 2026-12-04).
 * Not screenshots: each shows one idea at a readable size, in the viewer's language, with fictional data.
 * Text is always in the viewer's language, so a buyer never sees a Korean conversation they can't read.
 */
export type VisualId = "brandCard" | "brandList" | "compare" | "buyerCard" | "captions" | "agenda";

type T3 = { ko: string; en: string; ja: string };

function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("on-light w-full max-w-[500px] overflow-hidden rounded-[16px] bg-card text-[14px] text-foreground shadow-[0_2px_4px_rgba(0,0,0,0.06),0_32px_64px_-28px_rgba(0,0,0,0.55)] ring-1 ring-white/10", className)}>
      {children}
    </div>
  );
}

function Monogram({ letter, className }: { letter: string; className?: string }) {
  return <span className={cn("grid size-11 shrink-0 place-items-center rounded-[12px] bg-primary text-[17px] font-semibold text-primary-foreground", className)} aria-hidden>{letter}</span>;
}

function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "success" | "warning" }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-medium",
      tone === "success" && "bg-success-soft text-success", tone === "warning" && "bg-warning-soft text-warning", tone === "neutral" && "bg-muted text-muted-foreground")}>
      {children}
    </span>
  );
}

function FakeButton({ children, primary }: { children: React.ReactNode; primary?: boolean }) {
  return <span className={cn("inline-flex h-9 items-center gap-1.5 rounded-[10px] px-4 text-[13.5px] font-medium", primary ? "bg-primary text-primary-foreground" : "border bg-card text-foreground")}>{children}</span>;
}

/** What a buyer sees for a brand. */
function BrandCard() {
  const tx = useTx();
  const facts: [T3, T3][] = [
    [{ ko: "주요 시장", en: "Main markets", ja: "主な市場" }, { ko: "일본, 베트남", en: "Japan, Vietnam", ja: "日本、ベトナム" }],
    [{ ko: "인증", en: "Certifications", ja: "認証" }, { ko: "CGMP, ISO 22716", en: "CGMP, ISO 22716", ja: "CGMP、ISO 22716" }],
    [{ ko: "최소 주문", en: "Minimum order", ja: "最小注文" }, { ko: "500개부터", en: "From 500 units", ja: "500個から" }],
  ];
  return (
    <Frame>
      <div className="p-6">
        <div className="flex items-start gap-3.5">
          <Monogram letter="S" />
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-semibold">SEORIDAM</p>
            <p className="mt-0.5 text-muted-foreground">{tx({ ko: "스킨케어 · 서울", en: "Skincare · Seoul", ja: "スキンケア・ソウル" })}</p>
          </div>
          <Pill tone="success"><ShieldCheck className="size-3.5" aria-hidden />{tx({ ko: "기업 확인 완료", en: "Verified company", ja: "企業確認済み" })}</Pill>
        </div>
        <p className="mt-4 text-[15px] leading-relaxed">{tx({ ko: "제주 식물 원료로 만든 민감 피부용 스킨케어입니다.", en: "Sensitive-skin care made with Jeju botanicals.", ja: "済州の植物原料でつくる敏感肌向けスキンケアです。" })}</p>
      </div>
      <dl className="grid grid-cols-3 border-y">
        {facts.map(([k, v], i) => (
          <div key={i} className={cn("px-5 py-4", i > 0 && "border-l")}>
            <dt className="text-[12.5px] text-muted-foreground">{tx(k)}</dt>
            <dd className="mt-1 font-medium">{tx(v)}</dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center justify-between px-6 py-4">
        <span className="text-muted-foreground">{tx({ ko: "공개 제품 4개", en: "4 public products", ja: "公開製品 4件" })}</span>
        <FakeButton primary>{tx({ ko: "미팅 요청", en: "Request meeting", ja: "商談を依頼" })}</FakeButton>
      </div>
    </Frame>
  );
}

/** Products side by side, the way buyers compare them. */
function Compare() {
  const tx = useTx();
  const rows: { name: T3; brand: string; price: string; moq: string; cert: string; fit?: boolean }[] = [
    { name: { ko: "시카 진정 크림", en: "Cica Calming Cream", ja: "シカ鎮静クリーム" }, brand: "HANUL LAB", price: "US$4.20", moq: "1,000", cert: "CGMP", fit: true },
    { name: { ko: "인삼 아이크림", en: "Ginseng Eye Cream", ja: "高麗人参アイクリーム" }, brand: "SEORIDAM", price: "US$7.80", moq: "500", cert: "Halal", fit: true },
    { name: { ko: "키즈 선로션", en: "Kids Sun Lotion", ja: "キッズ日焼け止め" }, brand: "SUNDAY BRICK", price: "US$3.30", moq: "2,000", cert: "FDA" },
  ];
  return (
    <Frame>
      <div className="flex items-center justify-between px-6 pb-3 pt-5">
        <p className="text-[16px] font-semibold">{tx({ ko: "제품 비교", en: "Compare products", ja: "製品の比較" })}</p>
        <Pill>{tx({ ko: "스킨케어 · 3개", en: "Skincare · 3", ja: "スキンケア・3件" })}</Pill>
      </div>
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-y bg-muted text-[12.5px] text-muted-foreground">
            <th scope="col" className="px-6 py-2.5 font-medium">{tx({ ko: "제품", en: "Product", ja: "製品" })}</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">{tx({ ko: "공급가", en: "Price", ja: "価格" })}</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">MOQ</th>
            <th scope="col" className="py-2.5 pl-3 pr-6 font-medium">{tx({ ko: "인증", en: "Cert.", ja: "認証" })}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.brand} className="border-b last:border-b-0">
              <td className="py-3.5 pl-6 pr-3">
                <p className="font-medium">{tx(r.name)}</p>
                <p className="mt-0.5 text-[12.5px] text-muted-foreground">{r.brand}</p>
              </td>
              <td className="whitespace-nowrap px-3 py-3.5 text-right tabular-nums">{r.price}</td>
              <td className="whitespace-nowrap px-3 py-3.5 text-right tabular-nums">{r.moq}</td>
              <td className="whitespace-nowrap py-3.5 pl-3 pr-6">{r.fit ? <Pill tone="success"><Check className="size-3.5" aria-hidden />{r.cert}</Pill> : <Pill>{r.cert}</Pill>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Frame>
  );
}

/** A recommended buyer with the reasons, as a brand sees it. */
function BuyerCard() {
  const tx = useTx();
  const reasons: T3[] = [
    { ko: "찾는 제품군이 스킨케어입니다", en: "Sources skincare", ja: "スキンケアを仕入れています" },
    { ko: "희망 국가 캐나다와 일치합니다", en: "Sells in Canada, your target market", ja: "希望国のカナダで販売しています" },
    { ko: "희망 가격대 US$3~6에 맞습니다", en: "Fits your price range of US$3–6", ja: "希望価格帯 US$3〜6 に合います" },
  ];
  return (
    <Frame>
      <div className="flex items-start gap-3.5 p-6 pb-5">
        <Monogram letter="M" />
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-semibold">Maple Glow Distribution</p>
          <p className="mt-0.5 text-muted-foreground">{tx({ ko: "캐나다 · 유통사 · 드럭스토어 120곳", en: "Canada · Distributor · 120 drugstores", ja: "カナダ・卸売・ドラッグストア120店" })}</p>
        </div>
      </div>
      <div className="mx-6 rounded-[12px] bg-muted px-5 py-4">
        <p className="text-[13px] font-semibold">{tx({ ko: "추천 이유", en: "Why it fits", ja: "推薦の理由" })}</p>
        <ul className="mt-2.5 space-y-2">
          {reasons.map((r, i) => <li key={i} className="flex items-center gap-2"><Check className="size-4 shrink-0 text-success" aria-hidden />{tx(r)}</li>)}
          <li className="flex items-center gap-2 text-warning"><AlertCircle className="size-4 shrink-0" aria-hidden />{tx({ ko: "확인 필요: 첫 주문 수량", en: "To confirm: first order size", ja: "要確認：初回の注文数量" })}</li>
        </ul>
      </div>
      <div className="flex items-center justify-between px-6 py-5">
        <FakeButton><Bookmark className="size-4" aria-hidden />{tx({ ko: "저장", en: "Save", ja: "保存" })}</FakeButton>
        <FakeButton primary>{tx({ ko: "미팅 요청", en: "Request meeting", ja: "商談を依頼" })}</FakeButton>
      </div>
    </Frame>
  );
}

/** Recommended brands for a buyer, with what matched. */
function BrandList() {
  const tx = useTx();
  const rows: { letter: string; name: string; sub: T3; match: T3[] }[] = [
    { letter: "S", name: "SEORIDAM", sub: { ko: "스킨케어, 마스크팩", en: "Skincare, sheet masks", ja: "スキンケア、シートマスク" }, match: [{ ko: "판매 국가", en: "Your countries", ja: "販売国" }, { ko: "드럭스토어", en: "Drugstores", ja: "ドラッグストア" }] },
    { letter: "H", name: "HANUL LAB", sub: { ko: "민감 피부 스킨케어", en: "Sensitive-skin care", ja: "敏感肌スキンケア" }, match: [{ ko: "판매 국가", en: "Your countries", ja: "販売国" }, { ko: "가격대", en: "Price range", ja: "価格帯" }] },
    { letter: "B", name: "SUNDAY BRICK", sub: { ko: "선케어", en: "Sun care", ja: "日焼け止め" }, match: [{ ko: "온라인 채널", en: "Online channel", ja: "オンライン" }] },
  ];
  return (
    <Frame>
      <p className="px-6 pb-3 pt-5 text-[16px] font-semibold">{tx({ ko: "추천 브랜드", en: "Recommended brands", ja: "おすすめのブランド" })}</p>
      <ul className="border-t">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-3.5 border-b px-6 py-3.5 last:border-b-0">
            <Monogram letter={r.letter} className="size-10 text-[15px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate"><span className="font-semibold">{r.name}</span><span className="text-[13px] text-muted-foreground"> · {tx(r.sub)}</span></p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">{r.match.map((m, i) => <Pill key={i} tone="success"><Check className="size-3" aria-hidden />{tx(m)}</Pill>)}</div>
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </li>
        ))}
      </ul>
    </Frame>
  );
}

/** One moment of an interpreted call: the other side's words as a caption in the viewer's language. */
function Captions() {
  const tx = useTx();
  const from = tx({ ko: "영어 → 한국어", en: "Korean → English", ja: "韓国語 → 日本語" });
  return (
    <Frame className="bg-[#1b1c1f] text-white ring-white/15">
      <div className="relative grid h-[176px] place-items-center bg-[radial-gradient(120%_100%_at_50%_20%,#3a3d43_0%,#1b1c1f_75%)]">
        <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-[12.5px] font-medium text-white"><Languages className="size-3.5" aria-hidden />{tx({ ko: "AI 통역", en: "AI interpreting", ja: "AI通訳" })} · {from}</span>
        <span className="grid size-14 place-items-center rounded-full bg-white/10 text-[22px] font-semibold text-white" aria-hidden>{tx({ ko: "O", en: "J", ja: "J" })}</span>
        <span className="absolute bottom-3 left-4 rounded-[8px] bg-black/45 px-2.5 py-1 text-[12.5px] text-white">{tx({ ko: "Olivia · Maple Glow", en: "Jihyun · HANUL LAB", ja: "Jihyun・HANUL LAB" })}</span>
      </div>
      <div className="bg-black/60 px-5 py-4">
        <p className="text-[16px] font-medium leading-snug text-white"><Phrases text={tx({
          ko: "첫 주문은 1,500개로 하고 싶습니다.|단가는 3.20달러가 맞나요?",
          en: "Our minimum order is 1,500 units,|at US$3.20 each, FOB Busan.",
          ja: "最小注文数量は1,500個で、|単価はFOB釜山で3.20ドルです。",
        })} /></p>
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#fbf1e1] px-2.5 py-1 text-[12.5px] font-medium text-[#9a5b0b]"><AlertCircle className="size-3.5" aria-hidden />{tx({ ko: "숫자 확인: 1,500 · 3.20", en: "Check numbers: 1,500 · 3.20", ja: "数字を確認：1,500・3.20" })}</span>
      </div>
    </Frame>
  );
}

/** What waits after sign-in: upcoming meetings and things to do. */
function Agenda() {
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
    <Frame>
      <p className="px-6 pb-3 pt-5 text-[16px] font-semibold">{tx({ ko: "다가오는 미팅", en: "Upcoming meetings", ja: "今後の商談" })}</p>
      <ul className="border-t">
        {meetings.map((m) => (
          <li key={m.who} className="flex items-center gap-3.5 border-b px-6 py-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-[10px] border text-[13px] font-medium tabular-nums text-muted-foreground">{m.d}</span>
            <div className="min-w-0"><p className="font-medium">{m.who}</p><p className="mt-0.5 text-[13px] text-muted-foreground">{tx(m.when)}</p></div>
          </li>
        ))}
      </ul>
      <p className="px-6 pb-2 pt-4 text-[13px] font-semibold text-muted-foreground">{tx({ ko: "할 일", en: "To do", ja: "やること" })}</p>
      <ul className="px-6 pb-5">
        {todos.map((t, i) => <li key={i} className="flex items-center gap-2.5 py-1.5"><CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />{tx(t)}</li>)}
      </ul>
    </Frame>
  );
}

/** Text whose lines may break only between the phrases marked with "|" in scenes.ts. */
export function Phrases({ text }: { text: string }) {
  const parts = text.split("|");
  // Japanese has no spaces between words: phrases join directly (<wbr> still allows the break).
  const cjk = /[\u3040-\u30ff\u3400-\u9fff、。・]$/;
  return <>{parts.map((p, i) => <Fragment key={i}>{i > 0 && (cjk.test(parts[i - 1]) ? <wbr /> : " ")}<span className="inline-block">{p}</span></Fragment>)}</>;
}

export function PanelVisual({ id }: { id: VisualId }) {
  switch (id) {
    case "brandCard": return <BrandCard />;
    case "brandList": return <BrandList />;
    case "compare": return <Compare />;
    case "buyerCard": return <BuyerCard />;
    case "captions": return <Captions />;
    case "agenda": return <Agenda />;
  }
}
