"use client";
import Link from "next/link";
import { BookOpen, ChevronLeft, CircleHelp } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared";
import { GuideView, useHelp } from "./help-panel";
import { guideById } from "./guides";

export function HelpGuidePage({ id }: { id: string }) {
  const tx = useTx();
  const help = useHelp();
  const guide = guideById(id);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/app/settings" className="mb-4 inline-flex items-center gap-1 text-[15px] text-accent hover:underline"><ChevronLeft className="size-4" />{tx({ ko: "사용법", en: "How to", ja: "使い方" })}</Link>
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
