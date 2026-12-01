"use client";
import Link from "next/link";
import { Check, CircleHelp } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useHelp } from "./help-panel";

interface Step { done: boolean; title: { ko: string; en: string }; desc: { ko: string; en: string }; href: string; cta: { ko: string; en: string }; guide: string }

/** "시작하기" checklist: progress computed from real stored data, one clear next action. */
export function GettingStarted() {
  const { actor } = useSession();
  return actor?.role === "EXPORTER" ? <ExporterSteps /> : actor?.role === "BUYER" ? <BuyerSteps /> : null;
}

function ExporterSteps() {
  const { actor } = useSession();
  const company = useOp("companies.get", { id: actor!.companyId! }, { enabled: !!actor?.companyId });
  const products = useOp("products.list", { companyId: actor!.companyId! }, { enabled: !!actor?.companyId });
  const meetings = useOp("meetings.list");
  const deals = useOp("deals.list");
  if (!company.data || !products.data || !meetings.data || !deals.data) return null;
  const c = company.data;
  const ms = meetings.data;
  const steps: Step[] = [
    { done: !!c.description?.trim() && c.targetCountries.length > 0 && c.productCategories.length > 0, guide: "company", href: "/app/company",
      title: { ko: "회사 정보 입력", en: "Enter company info" }, desc: { ko: "회사 소개, 수출 희망 국가, 제품군을 적어 주세요.", en: "Description, target countries and categories." }, cta: { ko: "회사 정보 입력하기", en: "Fill in company info" } },
    { done: products.data.length > 0, guide: "product", href: "/app/products/new",
      title: { ko: "제품 1개 이상 등록", en: "Add at least one product" }, desc: { ko: "MOQ와 공급 단가를 꼭 넣어 주세요. 바이어 추천에 쓰입니다.", en: "Include MOQ and unit price — they drive matching." }, cta: { ko: "제품 등록하기", en: "Add a product" } },
    { done: ms.length > 0, guide: "buyers", href: "/app/buyers",
      title: { ko: "바이어에게 미팅 요청", en: "Request a meeting" }, desc: { ko: "점수가 높은 바이어부터 가능한 시간을 보내 보세요.", en: "Send times to your best-matching buyers." }, cta: { ko: "바이어 찾기", en: "Find buyers" } },
    { done: ms.some((m) => ["IN_PROGRESS", "COMPLETED"].includes(m.status)), guide: "meeting-room", href: "/app/meetings",
      title: { ko: "AI 통역 화상회의 진행", en: "Hold an interpreted video meeting" }, desc: { ko: "일정이 확정되면 시간에 맞춰 '화상회의 입장'을 누르세요.", en: "Once scheduled, press Join video meeting on time." }, cta: { ko: "미팅 일정 보기", en: "View meetings" } },
    { done: deals.data.some((d) => d.stage !== "MEETING_DONE"), guide: "deals", href: "/app/deals",
      title: { ko: "견적·샘플로 거래 진행", en: "Move the deal forward" }, desc: { ko: "회의록을 확인하고 견적이나 샘플을 보내세요.", en: "Check the minutes and send a quote or sample." }, cta: { ko: "거래 진행 보기", en: "View deals" } },
  ];
  return <Checklist steps={steps} />;
}

function BuyerSteps() {
  const { actor } = useSession();
  const buyer = useOp("buyers.get", { id: actor!.buyerId! }, { enabled: !!actor?.buyerId });
  const favs = useOp("favorites.list");
  const meetings = useOp("meetings.list");
  if (!buyer.data || !favs.data || !meetings.data) return null;
  const b = buyer.data;
  const ms = meetings.data;
  const steps: Step[] = [
    { done: b.preferredCategories.length > 0 && (b.priceRange.min != null || b.priceRange.max != null), guide: "buyer-profile", href: "/app/profile",
      title: { ko: "Complete your sourcing profile", en: "Complete your sourcing profile" }, desc: { ko: "Categories, price range and must-have certifications.", en: "Categories, price range and must-have certifications." }, cta: { ko: "Open profile", en: "Open profile" } },
    { done: favs.data.length > 0, guide: "browse", href: "/app/marketplace",
      title: { ko: "Save a product you like", en: "Save a product you like" }, desc: { ko: "Browse Korean brands and press the heart icon.", en: "Browse Korean brands and press the heart icon." }, cta: { ko: "Browse products", en: "Browse products" } },
    { done: ms.some((m) => !["REQUESTED", "RESCHEDULE_REQUESTED"].includes(m.status)), guide: "respond", href: "/app/meetings",
      title: { ko: "Answer a meeting request", en: "Answer a meeting request" }, desc: { ko: "Pick a time that works for you.", en: "Pick a time that works for you." }, cta: { ko: "View meetings", en: "View meetings" } },
    { done: ms.some((m) => ["IN_PROGRESS", "COMPLETED"].includes(m.status)), guide: "meeting-room", href: "/app/meetings",
      title: { ko: "Join an interpreted meeting", en: "Join an interpreted meeting" }, desc: { ko: "Press Join video meeting at the scheduled time.", en: "Press Join video meeting at the scheduled time." }, cta: { ko: "View meetings", en: "View meetings" } },
  ];
  return <Checklist steps={steps} />;
}

function Checklist({ steps }: { steps: Step[] }) {
  const tx = useTx();
  const help = useHelp();
  const doneCount = steps.filter((s) => s.done).length;
  const next = steps.findIndex((s) => !s.done);
  if (next === -1) return null;
  return (
    <Card className="mb-6 overflow-hidden" data-testid="getting-started">
      <div className="flex flex-col gap-1 px-6 pb-3 pt-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[19px] font-semibold tracking-tight">{tx({ ko: "시작하기", en: "Getting started" })}</h2>
          <p className="mt-0.5 text-[15px] text-muted-foreground">{tx({ ko: "위에서부터 하나씩 하면 됩니다. 언제든 오른쪽 아래 '도움말'을 눌러 물어보세요.", en: "Go top to bottom. Press Help at the bottom right any time." })}</p>
        </div>
        <p className="text-sm font-medium text-muted-foreground">{tx({ ko: `${steps.length}단계 중 ${doneCount}단계 완료`, en: `${doneCount} of ${steps.length} done`, ja: `${steps.length}件中 ${doneCount}件完了` })}</p>
      </div>
      <div className="mx-6 mb-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-primary" style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>
      <ol className="divide-y">
        {steps.map((s, i) => {
          const isNext = i === next;
          return (
            <li key={i} className={cn("flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center", isNext && "bg-primary-soft/50")}>
              <div className="flex flex-1 items-start gap-3">
                <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold", s.done ? "bg-success text-white" : isNext ? "bg-primary text-primary-foreground" : "border-2 border-input text-muted-foreground")}>
                  {s.done ? <Check className="size-4" aria-label={tx({ ko: "완료", en: "Done" })} /> : i + 1}
                </span>
                <div>
                  <p className={cn("text-[15px] font-semibold", s.done && "text-muted-foreground line-through decoration-1")}>{tx(s.title)}</p>
                  {!s.done && <p className="mt-0.5 text-sm text-muted-foreground">{tx(s.desc)}</p>}
                </div>
              </div>
              {!s.done && (
                <div className="flex gap-2 pl-10 sm:pl-0">
                  <Button variant="ghost" size="sm" onClick={() => help.open({ guideId: s.guide })}><CircleHelp />{tx({ ko: "방법 보기", en: "How?" })}</Button>
                  <Button size="sm" variant={isNext ? "default" : "outline"} asChild><Link href={s.href}>{tx(s.cta)}</Link></Button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
