"use client";
import { Sparkles } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";

/** "AI picks" vs "All" switch used on both discovery screens. */
export function DiscoverTabs({ tab, onChange }: { tab: "ai" | "all"; onChange: (t: "ai" | "all") => void }) {
  const tx = useTx();
  const items = [
    { key: "ai" as const, label: tx({ ko: "AI 추천", en: "AI picks", ja: "AI推薦" }) },
    { key: "all" as const, label: tx({ ko: "전체", en: "All", ja: "すべて" }) },
  ];
  return (
    <div role="tablist" aria-label={tx({ ko: "보기 방식", en: "View", ja: "表示" })} className="inline-flex rounded-lg border bg-card p-1">
      {items.map((i) => (
        <button key={i.key} type="button" role="tab" aria-selected={tab === i.key} data-testid={`discover-tab-${i.key}`} onClick={() => onChange(i.key)}
          className={cn("inline-flex h-9 items-center gap-1.5 rounded-md px-4 text-[15px] font-medium", tab === i.key ? "bg-obsidian text-white" : "text-muted-foreground hover:bg-muted")}>
          {i.key === "ai" && <Sparkles className="size-4" aria-hidden />}{i.label}
        </button>
      ))}
    </div>
  );
}
