"use client";
import { use } from "react";
import { BuyerDetailView } from "@/features/buyers/buyer-detail";
export default function Page({ params }: { params: Promise<{ id: string }> }) { return <BuyerDetailView id={use(params).id} />; }
