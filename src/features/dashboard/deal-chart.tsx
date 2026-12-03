"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DEAL_STAGES, DEAL_STAGE_LABELS } from "@/config/catalog";
import { useTx } from "@/components/providers/app-providers";
import type { Deal } from "@/types/domain";

export function DealStageChart({ deals }: { deals: Deal[] }) {
  const tx = useTx();
  const data = DEAL_STAGES.map((s) => ({ stage: tx(DEAL_STAGE_LABELS[s]), count: deals.filter((d) => d.stage === s).length }));
  return (
    <div className="h-56 w-full" role="img" aria-label={tx({ ko: "거래 단계별 건수", en: "Deals by stage" })}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--lavender-border)" />
          <XAxis dataKey="stage" tick={{ fontSize: 10 }} interval={0} angle={-25} textAnchor="end" height={50} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip cursor={{ fill: "var(--pearl-lavender)" }} />
          <Bar dataKey="count" fill="var(--iris)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
