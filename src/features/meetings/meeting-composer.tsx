"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarClock, Check, Languages, Plus, ShieldCheck, X } from "lucide-react";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { LoadingRows, RawImg } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/primitives";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, COUNTRIES } from "@/config/catalog";
import { Block, ChoiceCards, Initial } from "@/features/onboarding/kit";
import { NoPhoto } from "@/features/partners/profile-cards";
import { cn } from "@/lib/utils";
import type { AppError } from "@/lib/errors";
import { Dialog, DialogContent } from "@/components/ui/overlay";
import { CompanyCheckCard } from "@/features/verification/company-check";

type Purpose = "INTRO" | "DISTRIBUTION" | "SAMPLE" | "OTHER";
const pad = (n: number) => String(n).padStart(2, "0");
function slotAt(daysAhead: number, hour: number) {
  const d = new Date(Date.now() + daysAhead * 86400_000);
  d.setHours(hour, 0, 0, 0);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hour)}:00`;
}

/**
 * A full meeting request: who, which products, why, a first message, times shown in both time zones,
 * and a final review. Nothing reaches the other side until the user ticks the confirmation and presses Send.
 */
export function MeetingComposer({ side, companyId, buyerId, candidates, onChangeTarget, onSent, footer }: {
  side: "EXPORTER" | "BUYER";
  companyId: string; buyerId: string;
  /** Other partners the user can switch to (id + display name). */
  candidates: { id: string; name: string }[];
  onChangeTarget: (id: string) => void;
  onSent: (meetingId: string) => void;
  footer?: React.ReactNode;
}) {
  const tx = useTx();
  const lang = tx({ ko: "ko", en: "en", ja: "ja" });
  const buyer = useOp("buyers.get", { id: buyerId });
  const company = useOp("companies.get", { id: companyId });
  const products = useOp("products.list", { companyId });
  const [picked, setProductIds] = React.useState<string[] | null>(null);
  const [purpose, setPurpose] = React.useState<Purpose>("INTRO");
  const [typed, setTyped] = React.useState<string | null>(null);
  const [slots, setSlots] = React.useState<string[]>([slotAt(3, 10), slotAt(4, 15)]);
  const [duration, setDuration] = React.useState(30);
  const [confirmed, setConfirmed] = React.useState(false);
  const [err, setErr] = React.useState<{ text: string; meetingId?: string } | null>(null);
  const send = useMutate("meetings.request", { silent: true, onSuccess: (m) => onSent(m.id) });
  // Company check: the request needs "business" and "you work there" at least in review (checked again on the server).
  const check = useOp("verification.me");
  const [checkOpen, setCheckOpen] = React.useState(false);
  const needsCheck = check.data ? !check.data.canRequest : false;

  const b = buyer.data; const c = company.data;
  const myTz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";
  const theirTz = side === "EXPORTER" ? b?.timezone ?? "UTC" : "Asia/Seoul";
  const partnerName = side === "EXPORTER" ? b?.companyName ?? "" : c?.brandName ?? "";
  const list = products.data ?? [];
  // The first product is picked until the user chooses; the first message is drafted until the user edits it.
  const productIds = picked ?? (list[0] ? [list[0].id] : []);
  const chosen = list.filter((p) => productIds.includes(p.id));

  const purposeText: Record<Purpose, { ko: string; en: string; ja: string }> = {
    INTRO: { ko: "브랜드와 제품 소개", en: "Introduce the brand and products", ja: "ブランドと製品の紹介" },
    DISTRIBUTION: { ko: "유통·공급 조건 논의", en: "Discuss distribution and supply terms", ja: "流通・供給条件の相談" },
    SAMPLE: { ko: "샘플 검토 논의", en: "Discuss a sample review", ja: "サンプル検討の相談" },
    OTHER: { ko: "기타 비즈니스 논의", en: "Other business topics", ja: "その他のビジネス相談" },
  };
  const draft = (() => {
    if (!b || !c) return "";
    const names = chosen.map((p) => p.nameEn).join(", ");
    return side === "EXPORTER"
      ? `Hello ${b.companyName} team,\n\nThis is ${c.nameEn || c.name} (${c.brandName}) from Korea. We'd like to meet to ${purposeText[purpose].en.toLowerCase()}${names ? ` — in particular ${names}` : ""}.\nWe saw that you work with ${b.preferredCategories.slice(0, 2).map((k) => CATEGORY_LABELS[k].en.toLowerCase()).join(" and ") || "beauty products"} and thought there could be a good fit.\n\nLooking forward to talking.`
      : lang !== "ko"
        ? `Hello ${c.brandName} team,\n\nThis is ${b.companyName} from ${tx(COUNTRIES[b.country] ?? { ko: b.country, en: b.country })}. We'd like to meet to ${purposeText[purpose].en.toLowerCase()}${names ? ` — we're particularly interested in ${names}` : ""}.\n\nLooking forward to talking.`
        : `안녕하세요, ${c.brandName} 담당자님.\n\n${b.companyName}(${tx(COUNTRIES[b.country] ?? { ko: b.country, en: b.country })})입니다. ${purposeText[purpose].ko} 미팅을 요청드립니다.${names ? ` 특히 ${names} 제품에 관심이 있습니다.` : ""}\n\n편하신 시간에 이야기 나누고 싶습니다.`;
  })();
  const message = typed ?? draft;

  const fmt = (v: string, tz: string) => {
    if (!v) return "";
    try { return new Intl.DateTimeFormat(lang === "ko" ? "ko-KR" : lang === "ja" ? "ja-JP" : "en-US", { month: "short", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(v)); } catch { return v; }
  };
  const submit = () => {
    setErr(null);
    const text = message.normalize("NFC").trim();
    if (!text) { setErr({ text: tx({ ko: "첫 메시지를 입력하세요.", en: "Write a first message.", ja: "最初のメッセージを入力してください。" }) }); return; }
    if (/[ㄱ-ㅎ][ㅏ-ㅣ]/.test(text)) { setErr({ text: tx({ ko: "한글이 자음과 모음으로 나뉘어 있습니다. 확인한 뒤 보내 주세요.", en: "Some Korean letters are split; please check the message.", ja: "ハングルが分かれています。確認してから送信してください。" }) }); return; }
    const proposals = slots.filter(Boolean).map((s) => ({ startsAt: new Date(s).toISOString(), durationMin: duration }));
    if (!proposals.length) { setErr({ text: tx({ ko: "희망 시간을 1개 이상 제안하세요.", en: "Propose at least one time.", ja: "候補日時を1つ以上提案してください。" }) }); return; }
    if (proposals.some((p) => new Date(p.startsAt) <= new Date())) { setErr({ text: tx({ ko: "미래 시간만 제안할 수 있습니다.", en: "Times must be in the future.", ja: "未来の日時のみ提案できます。" }) }); return; }
    send.mutate({ companyId, buyerId, productIds, message: text, proposals }, {
      onError: (e) => { const ae = e as AppError; if (ae.code === "VERIFICATION_REQUIRED") { setCheckOpen(true); return; } setErr({ text: ae.code === "CONFLICT" && (ae.details as { meetingId?: string } | undefined)?.meetingId ? tx({ ko: "이 상대와 진행 중인 미팅 요청이 이미 있습니다.", en: "You already have an open request with this partner.", ja: "この相手とのリクエストがすでにあります。" }) : ae.message, meetingId: (ae.details as { meetingId?: string } | undefined)?.meetingId }); },
    });
  };

  if (buyer.isLoading || company.isLoading) return <LoadingRows rows={5} />;
  if (!b || !c) return null;
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px] xl:gap-14">
      <div>
        {candidates.length > 1 && (
          <Block title={tx({ ko: "미팅 상대", en: "Meeting with", ja: "商談相手" })} required description={tx({ ko: "추천·저장한 상대 중에서 바꿀 수 있습니다.", en: "Switch to another recommended or saved partner.", ja: "推薦・保存した相手から変更できます。" })}>
            <Select className="h-12 w-full sm:max-w-[420px]" aria-label={tx({ ko: "다른 상대 선택", en: "Choose another partner", ja: "別の相手を選ぶ" })} value={side === "EXPORTER" ? buyerId : companyId} onChange={(e) => { setTyped(null); setProductIds(null); setConfirmed(false); onChangeTarget(e.target.value); }}>
              {candidates.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </Select>
          </Block>
        )}

        <Block title={side === "EXPORTER" ? tx({ ko: "소개할 제품", en: "Products to introduce", ja: "紹介する製品" }) : tx({ ko: "관심 있는 제품", en: "Products you're interested in", ja: "関心のある製品" })} description={tx({ ko: "여러 개를 고를 수 있습니다.", en: "You can pick more than one.", ja: "複数選べます。" })}>
          {products.isLoading ? <LoadingRows rows={2} /> : list.length === 0 ? <p className="text-[15px] text-muted-foreground">{tx({ ko: "등록된 제품이 없습니다. 제품 없이도 요청할 수 있습니다.", en: "No products yet — you can still send the request.", ja: "製品は未登録です。製品なしでも依頼できます。" })}</p> : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((p) => {
                const on = productIds.includes(p.id);
                return (
                  <button key={p.id} type="button" role="checkbox" aria-checked={on} onClick={() => setProductIds(on ? productIds.filter((x) => x !== p.id) : [...productIds, p.id])}
                    className={cn("flex items-center gap-3 rounded-xl border bg-card p-2.5 text-left", on ? "border-primary ring-1 ring-primary" : "hover:border-obsidian/30")}>
                    <span className="relative size-14 shrink-0 overflow-hidden rounded-lg">{p.images[0]?.url ? (<RawImg src={p.images[0].url} alt="" className="absolute inset-0 size-full object-cover" />) : <NoPhoto category={p.category} className="absolute inset-0 [&_span:last-child]:hidden" />}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold">{lang === "ko" ? p.name : p.nameEn}</span><span className="block text-[13px] text-muted-foreground">MOQ {p.moq.toLocaleString()}</span></span>
                    <span className={cn("flex size-5 shrink-0 items-center justify-center rounded border", on && "border-primary bg-primary text-primary-foreground")} aria-hidden>{on && <Check className="size-3.5" />}</span>
                  </button>
                );
              })}
            </div>
          )}
        </Block>

        <Block title={tx({ ko: "미팅 목적", en: "Purpose", ja: "商談の目的" })} required>
          <ChoiceCards columns={4} label={tx({ ko: "미팅 목적", en: "Purpose", ja: "商談の目的" })} value={[purpose]} onChange={(v) => { setPurpose(v[0] ?? "INTRO"); }}
            options={(Object.keys(purposeText) as Purpose[]).map((k) => ({ value: k, title: tx(purposeText[k]) }))} />
        </Block>

        <Block title={tx({ ko: "첫 메시지", en: "First message", ja: "最初のメッセージ" })} required description={side === "EXPORTER" ? tx({ ko: "바이어가 읽기 쉽게 영어 초안을 만들어 두었습니다. 자유롭게 고치세요. 메시지는 상대 언어로 번역해 볼 수 있습니다.", en: "We drafted it in English for the buyer. Edit freely.", ja: "バイヤー向けに英語で下書きしました。自由に編集できます。" }) : tx({ ko: "브랜드가 읽기 쉽게 초안을 만들어 두었습니다. 자유롭게 고치세요.", en: "We drafted it for the brand (in Korean). Edit freely — they can translate it.", ja: "ブランド向けに下書きしました。自由に編集できます。" })}>
          <Textarea id="composer-msg" rows={8} maxLength={2000} value={message} onChange={(e) => setTyped(e.target.value)} className="text-[15px] leading-relaxed" />
          <p className="mt-1.5 text-right text-[13px] text-subtle-foreground">{message.length}/2000</p>
        </Block>

        <Block title={tx({ ko: "희망 일정", en: "Proposed times", ja: "候補日時" })} required description={tx({ ko: "내 시간으로 입력하면 상대 나라 시간도 함께 보여 드립니다. 상대가 하나를 고르거나 다른 시간을 제안합니다.", en: "Enter times in your own time zone; we also show them in the partner's. They pick one or suggest another.", ja: "自分の時間で入力すると相手の国の時間も表示します。相手が選ぶか別の日時を提案します。" })}>
          <div className="space-y-3">
            {slots.map((s, i) => (
              <div key={i} className="flex flex-wrap items-center gap-3">
                <Input type="datetime-local" className="h-11 w-auto" value={s} aria-label={tx({ ko: `후보 ${i + 1}`, en: `Option ${i + 1}`, ja: `候補 ${i + 1}` })} onChange={(e) => setSlots(slots.map((x, j) => (j === i ? e.target.value : x)))} />
                <span className="text-[14px] text-muted-foreground">{tx({ ko: "상대 시간", en: "Their time", ja: "相手の時間" })} · <span className="font-medium text-foreground">{fmt(s, theirTz)}</span></span>
                {slots.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={() => setSlots(slots.filter((_, j) => j !== i))} aria-label={tx({ ko: "후보 삭제", en: "Remove option", ja: "候補を削除" })}><X /></Button>}
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-3">
              {slots.length < 3 && <Button type="button" variant="outline" size="sm" onClick={() => setSlots([...slots, slotAt(5, 10)])}><Plus />{tx({ ko: "후보 추가", en: "Add option", ja: "候補を追加" })}</Button>}
              <Select className="h-9 w-auto" aria-label={tx({ ko: "미팅 길이", en: "Length", ja: "所要時間" })} value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                {[30, 45, 60].map((m) => <option key={m} value={m}>{tx({ ko: `${m}분`, en: `${m} min`, ja: `${m}分` })}</option>)}
              </Select>
            </div>
          </div>
        </Block>

        <div className="flex gap-3 rounded-[12px] border bg-porcelain p-4 text-[14px] text-foreground">
          <Languages className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>{tx({ ko: "미팅은 TradeBridge 화상 미팅에서 진행되며, 양측이 동의하면 AI 통역 자막을 켤 수 있습니다. 수량·가격 같은 숫자는 다시 확인하도록 표시됩니다.", en: "The meeting runs in TradeBridge video. With both sides' consent, AI interpretation captions can be turned on; numbers like quantities and prices are flagged for a second check.", ja: "商談はTradeBridgeのビデオで行い、双方が同意するとAI通訳字幕を使えます。数量・価格などの数字は再確認できるよう表示します。" })}</p>
        </div>
      </div>

      {/* Black partner summary: who it goes to and exactly what they will receive. */}
      <aside className="on-dark self-start rounded-[16px] bg-obsidian p-6 lg:sticky lg:top-[calc(var(--ob-top,64px)+24px)]" aria-label={tx({ ko: "요청 내용 확인", en: "Review request", ja: "依頼内容の確認" })}>
        <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{tx({ ko: "미팅 상대", en: "Your partner", ja: "商談相手" })}</p>
        <div className="mt-4 flex items-center gap-4">
          <Initial name={partnerName} src={side === "EXPORTER" ? b.logoUrl : c.logoUrl} className="size-14 text-[20px]" />
          <div className="min-w-0">
            <p className="text-[20px] font-semibold leading-tight tracking-[-0.01em]" data-testid="composer-partner">{partnerName}</p>
            <p className="mt-1 text-[14px] text-muted-foreground">{side === "EXPORTER" ? `${tx(COUNTRIES[b.country] ?? { ko: b.country, en: b.country })} · ${tx(BUYER_TYPE_LABELS[b.buyerType])}` : `${lang === "ko" ? c.name : c.nameEn} · ${c.productCategories.slice(0, 2).map((k) => tx(CATEGORY_LABELS[k])).join(", ")}`}</p>
          </div>
        </div>
        <dl className="mt-6 divide-y border-y text-[14px]">
          <div className="flex gap-4 py-3"><dt className="w-16 shrink-0 text-muted-foreground">{tx({ ko: "제품", en: "Products", ja: "製品" })}</dt><dd className="min-w-0">{chosen.length ? chosen.map((p) => (lang === "ko" ? p.name : p.nameEn)).join(", ") : "—"}</dd></div>
          <div className="flex gap-4 py-3"><dt className="w-16 shrink-0 text-muted-foreground">{tx({ ko: "목적", en: "Purpose", ja: "目的" })}</dt><dd>{tx(purposeText[purpose])}</dd></div>
          <div className="flex gap-4 py-3"><dt className="w-16 shrink-0 text-muted-foreground">{tx({ ko: "일정", en: "Times", ja: "日時" })}</dt>
            <dd className="min-w-0"><ul className="space-y-2">{slots.filter(Boolean).map((s) => <li key={s} className="flex items-start gap-2"><CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden /><span>{fmt(s, myTz)} · {tx({ ko: `${duration}분`, en: `${duration} min`, ja: `${duration}分` })}<span className="block text-[13px] text-muted-foreground">{tx({ ko: "상대 시간", en: "Their time", ja: "相手の時間" })} {fmt(s, theirTz)}</span></span></li>)}</ul></dd></div>
        </dl>
        <p className="mt-4 text-[14px] text-muted-foreground">{tx({ ko: "이 신청에는 상대와의 사전 번역 채팅이 포함됩니다. 데모에서는 모의 결제로 진행하고, 운영에서는 결제 확인 후 요청과 채팅이 열립니다. 결제 안내는 운영팀이 별도로 드립니다.", en: "This request includes translated chat before the meeting. Demo uses simulated payment; live requests and chat open after payment verification. Our team sends payment instructions separately.", ja: "事前翻訳チャットが含まれます。デモは模擬決済、運用では決済確認後に依頼とチャットが開きます。" })}</p>
        {needsCheck && (
          <div className="mt-5 rounded-[10px] border p-3.5 text-[14px]" data-testid="composer-check-needed">
            <p className="font-semibold">{tx({ ko: "신청 전에 회사 확인이 필요합니다", en: "Confirm your company first", ja: "申し込み前に会社確認が必要です" })}</p>
            <p className="mt-1 text-muted-foreground">{tx({ ko: "사업자등록번호와 회사 메일로 1~2분이면 끝납니다. 상대도 같은 확인을 거친 회사입니다.", en: "Takes a minute or two with your registration number and work email. Partners go through the same check.", ja: "登録番号と会社メールで1〜2分で終わります。" })}</p>
            <Button type="button" variant="outline" className="mt-3 w-full" onClick={() => setCheckOpen(true)} data-testid="composer-check-open"><ShieldCheck className="size-4" aria-hidden />{tx({ ko: "회사 확인하기", en: "Confirm company", ja: "会社を確認する" })}</Button>
          </div>
        )}
        <label className="mt-5 flex cursor-pointer items-start gap-2.5 rounded-[10px] border p-3.5 text-[14px]">
          <input type="checkbox" className="mt-0.5 size-4 accent-white" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} data-testid="composer-confirm" />
          <span>{tx({ ko: "내용을 확인했고, 미팅·사전 채팅을 신청합니다.", en: "I reviewed this and request the meeting and pre-chat.", ja: "内容を確認し、商談と事前チャットを申し込みます。" })}</span>
        </label>
        {err && <p role="alert" className="mt-3 text-[14px] text-danger">{err.text} {err.meetingId && <Link className="font-medium underline" href={`/app/meetings/${err.meetingId}`}>{tx({ ko: "요청 보기", en: "Open it", ja: "依頼を見る" })}</Link>}</p>}
        <Button size="xl" className="mt-4 w-full" disabled={!confirmed || needsCheck} loading={send.isPending} onClick={submit} data-testid="composer-send">{tx({ ko: "미팅·사전 채팅 신청", en: "Request meeting and pre-chat", ja: "商談と事前チャットを申し込む" })}</Button>
        <p className="mt-3 flex items-start gap-1.5 text-[13px] text-muted-foreground"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />{tx({ ko: "확인하고 보내기 전까지 상대에게 아무것도 전달되지 않습니다.", en: "Nothing reaches them until you confirm and press Send.", ja: "確認して送信するまで相手には何も届きません。" })}</p>
        {footer && <div className="mt-4 border-t pt-4">{footer}</div>}
      </aside>
      <Dialog open={checkOpen} onOpenChange={setCheckOpen}>
        <DialogContent title={tx({ ko: "회사 확인", en: "Company check", ja: "会社確認" })} description={tx({ ko: "이미 가지고 있는 정보로 확인합니다. 끝나면 바로 신청할 수 있습니다.", en: "Uses details you already have. You can send the request right after.", ja: "お手元の情報で確認します。" })}>
          <CompanyCheckCard onReady={() => setCheckOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
