"use client";
import { use } from "react";
import { BrandDetailView } from "@/features/partners/brand-detail";
export default function Page({ params }: { params: Promise<{ id: string }> }) { return <BrandDetailView id={use(params).id} />; }
