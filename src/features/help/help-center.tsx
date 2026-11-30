"use client";
import Link from "next/link";
import { useLocale } from "next-intl";
import { ArrowRight, BookOpen, ChevronLeft, CircleHelp } from "lucide-react";
import { useSession, useTx } from "@/components/providers/app-providers";
import { Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/shared";
import { GuideView, useHelp } from "./help-panel";
import { guideById, guidesFor, pick } from "./guides";

export function HelpCenter() {
  const tx = useTx();
  const locale = useLocale();
  const { actor } = useSession();
  const help = useHelp();
  const guides = guidesFor(actor!.role);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader help={false} title={tx({ ko: "사용법·도움말", en: "Help & guides" })}
        description={tx({ ko: "처음 쓰시는 분도 혼자 따라 할 수 있도록 순서대로 정리했습니다. 찾는 내용이 없으면 도우미에게 물어보세요.", en: "Step-by-step guides for first-time users. Can't find it? Ask the helper." })}
        actions={<Button onClick={() => help.open({ tab: "ask" })}><CircleHelp />{tx({ ko: "도우미에게 묻기", en: "Ask the helper" })}</Button>} />
      <Card className="divide-y overflow-hidden">
        {guides.map((g, i) => (
          <Link key={g.id} href={`/app/help/${g.id}`} className="flex items-start gap-4 px-6 py-5 hover:bg-muted/50">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[15px] font-semibold text-primary">{i + 1}</span>
            <span className="flex-1">
              <span className="block text-[17px] font-semibold tracking-tight">{pick(g.title, locale)}</span>
              <span className="mt-1 block text-[15px] text-muted-foreground">{pick(g.summary, locale)}</span>
            </span>
            <ArrowRight className="mt-1.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        ))}
      </Card>
    </div>
  );
}

export function HelpGuidePage({ id }: { id: string }) {
  const tx = useTx();
  const help = useHelp();
  const guide = guideById(id);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/app/help" className="mb-4 inline-flex items-center gap-1 text-[15px] text-accent hover:underline"><ChevronLeft className="size-4" />{tx({ ko: "전체 사용법", en: "All guides" })}</Link>
      {guide ? (
        <Card className="p-6 sm:p-8">
          <GuideView guide={guide} />
          <div className="mt-8 flex flex-wrap items-center gap-3 border-t pt-6">
            <BookOpen className="size-5 text-muted-foreground" aria-hidden />
            <p className="flex-1 text-[15px] text-muted-foreground">{tx({ ko: "따라 하다 막히셨나요?", en: "Stuck somewhere?" })}</p>
            <Button variant="outline" onClick={() => help.open({ tab: "ask" })}><CircleHelp />{tx({ ko: "도우미에게 묻기", en: "Ask the helper" })}</Button>
          </div>
        </Card>
      ) : <EmptyState title={tx({ ko: "안내를 찾을 수 없습니다", en: "Guide not found" })} />}
    </div>
  );
}
