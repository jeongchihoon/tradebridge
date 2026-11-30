"use client";
import { use } from "react";
import { useOp } from "@/components/providers/app-providers";
import { ProductForm } from "@/features/products/product-form";
import { ErrorState, LoadingRows } from "@/components/shared";
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const p = useOp("products.get", { id });
  if (p.isLoading) return <LoadingRows />;
  if (!p.data) return <ErrorState error={p.error} />;
  return <ProductForm product={p.data} brand={p.data.brand} />;
}
