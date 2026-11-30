"use client";
import { useOp, useSession } from "@/components/providers/app-providers";
import { ProductForm } from "@/features/products/product-form";
import { LoadingRows } from "@/components/shared";
export default function Page() {
  const { actor } = useSession();
  const c = useOp("companies.get", { id: actor!.companyId! });
  if (!c.data) return <LoadingRows />;
  return <ProductForm brand={c.data.brandName} />;
}
