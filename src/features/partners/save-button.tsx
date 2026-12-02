"use client";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";

/** Save / unsave a counterpart (exporters save buyers, buyers save brands). */
export function SavePartnerButton({ kind, targetId, name, size = "sm" }: { kind: "BUYER" | "COMPANY"; targetId: string; name: string; size?: "sm" | "default" }) {
  const tx = useTx();
  const saved = useOp("saved.list");
  const toggle = useMutate("saved.toggle", { onSuccess: (r) => { if (r.saved) track("partner_saved", { kind }); } });
  const on = saved.data?.some((s) => s.targetId === targetId) ?? false;
  const label = on ? tx({ ko: "저장됨", en: "Saved", ja: "保存済み" }) : tx({ ko: "저장", en: "Save", ja: "保存" });
  return (
    <Button type="button" variant={on ? "secondary" : "outline"} size={size} aria-pressed={on} disabled={toggle.isPending || saved.isLoading}
      aria-label={`${label}: ${name}`} data-testid="save-partner" onClick={() => toggle.mutate({ kind, targetId })}>
      {on ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}{label}
    </Button>
  );
}
