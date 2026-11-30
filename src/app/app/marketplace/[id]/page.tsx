"use client";
import { use } from "react";
import { ProductDetailView } from "@/features/marketplace/product-detail";
export default function Page({ params }: { params: Promise<{ id: string }> }) { return <ProductDetailView id={use(params).id} />; }
