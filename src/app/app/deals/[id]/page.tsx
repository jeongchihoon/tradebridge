"use client";
import { use } from "react";
import { DealDetailView } from "@/features/deals/deal-detail";
export default function Page({ params }: { params: Promise<{ id: string }> }) { return <DealDetailView id={use(params).id} />; }
