"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, Trash2 } from "lucide-react";
import { useMutate, useSession, useTx } from "@/components/providers/app-providers";
import { Card, CardContent, CardHeader, CardTitle, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { Switch } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { ChipSelect, FileUpload, PageHeader, ProductImage, TagInput, useInvalidNotice } from "@/components/shared";
import { CATEGORY_LABELS, COUNTRIES, label } from "@/config/catalog";
import { productInputSchema, type ProductInput, UPLOAD_LIMITS } from "@/lib/validation/schemas";
import type { Incoterm, Product, ProductCategory } from "@/types/domain";
import { PRODUCT_PREFILL_KEY } from "@/features/profiles/autofill-dialog";
import type { ExtractedProduct } from "@/features/profiles/extraction";

export const emptyProduct = (brand: string): ProductInput => ({
  name: "", nameEn: "", brand, category: "SKINCARE", description: "", descriptionEn: "", keyIngredients: [], fullIngredients: "", differentiators: [], volume: "",
  unitPrice: null, priceNegotiable: false, currency: "USD", moq: 1000, trialSupply: null, trialMinimum: null, leadTimeDays: 30, sampleAvailable: true, targetCountries: [], certifications: [], documents: [],
  tradeTerms: { incoterms: ["FOB"], paymentTerms: "" }, images: [], isPublic: true,
});

export const productToInput = (p: Product): ProductInput => ({
  name: p.name, nameEn: p.nameEn, brand: p.brand, category: p.category, description: p.description, descriptionEn: p.descriptionEn ?? "", keyIngredients: p.keyIngredients,
  fullIngredients: p.fullIngredients ?? "", differentiators: p.differentiators, volume: p.volume, unitPrice: p.unitPrice ?? null, priceNegotiable: p.priceNegotiable, currency: p.currency,
  moq: p.moq, trialSupply: p.trialSupply ?? null, trialMinimum: p.trialMinimum ?? null, leadTimeDays: p.leadTimeDays, sampleAvailable: p.sampleAvailable, targetCountries: p.targetCountries, certifications: p.certifications, documents: p.documents,
  tradeTerms: { incoterms: p.tradeTerms.incoterms, paymentTerms: p.tradeTerms.paymentTerms ?? "" }, images: p.images, isPublic: p.isPublic,
});

const num = (v: unknown) => (v === "" || v == null ? null : Number(v));

export function ProductForm({ product, brand }: { product?: Product; brand: string }) {
  const tx = useTx();
  const locale = tx({ ko: "ko", en: "en", ja: "ja" });
  const router = useRouter();
  const { actor } = useSession();
  const { register, control, handleSubmit, setValue, reset, formState: { errors } } = useForm<ProductInput>({
    resolver: zodResolver(productInputSchema), defaultValues: product ? productToInput(product) : emptyProduct(brand),
  });
  // A product found by "Fill from documents" opens this form pre-filled (as a private draft to review).
  React.useEffect(() => {
    if (product) return;
    let raw: string | null = null;
    try { raw = sessionStorage.getItem(PRODUCT_PREFILL_KEY); sessionStorage.removeItem(PRODUCT_PREFILL_KEY); } catch { return; }
    if (!raw) return;
    try {
      const p = JSON.parse(raw) as ExtractedProduct;
      const base = emptyProduct(brand);
      reset({
        ...base, name: p.name, nameEn: p.nameEn, category: (p.category as ProductCategory) ?? base.category,
        keyIngredients: p.keyIngredients, differentiators: p.differentiators, volume: p.volume ?? "",
        unitPrice: p.unitPrice, priceNegotiable: p.unitPrice == null, currency: (p.currency as ProductInput["currency"]) ?? base.currency,
        moq: p.moq ?? base.moq, isPublic: false,
      });
    } catch { /* ignore malformed prefill */ }
  }, [product, brand, reset]);
  const create = useMutate("products.create", { success: tx({ ko: "제품을 등록했습니다", en: "Product created" }), onSuccess: () => router.push("/app/products") });
  const update = useMutate("products.update", { success: tx({ ko: "제품을 수정했습니다", en: "Product updated" }), onSuccess: () => router.push("/app/products") });
  const del = useMutate("products.delete", { success: tx({ ko: "제품을 삭제했습니다", en: "Product deleted" }), onSuccess: () => router.push("/app/products") });
  const images = useWatch({ control, name: "images" });
  const docs = useWatch({ control, name: "documents" });
  const negotiable = useWatch({ control, name: "priceNegotiable" });
  const trialSupply = useWatch({ control, name: "trialSupply" });
  const invalid = useInvalidNotice();
  const busy = create.isPending || update.isPending;
  const onSubmit = (v: ProductInput) => {
    const payload = { ...v, unitPrice: v.priceNegotiable ? null : v.unitPrice, trialMinimum: v.trialSupply === "AVAILABLE" ? v.trialMinimum : null };
    if (product) update.mutate({ ...payload, id: product.id }); else create.mutate(payload);
  };
  void actor;

  return (
    <form onSubmit={handleSubmit(onSubmit, invalid)} noValidate>
      <PageHeader title={product ? tx({ ko: "제품 수정", en: "Edit product" }) : tx({ ko: "신규 제품 등록", en: "New product" })}
        actions={<>
          {product && <Button type="button" variant="outline" onClick={() => { if (window.confirm(tx({ ko: "이 제품을 삭제할까요? 관심 제품 목록에서도 제거됩니다.", en: "Delete this product? It is also removed from buyers' saved lists." }))) del.mutate({ id: product.id }); }}><Trash2 />{tx({ ko: "삭제", en: "Delete" })}</Button>}
          <Button type="button" variant="ghost" onClick={() => router.back()}>{tx({ ko: "취소", en: "Cancel" })}</Button>
          <Button type="submit" disabled={busy} data-testid="save-product">{busy ? tx({ ko: "저장 중…", en: "Saving…" }) : tx({ ko: "저장", en: "Save" })}</Button>
        </>} />
      {Object.keys(errors).length > 0 && <p role="alert" className="mb-4 rounded-md bg-danger-soft p-3 text-sm text-danger">{tx({ ko: "빨간색으로 표시된 항목을 확인해 주세요.", en: "Please check the fields marked in red." })}</p>}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>{tx({ ko: "제품 정보", en: "Product information" })}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label={tx({ ko: "제품명", en: "Name (Korean)" })} htmlFor="pname" error={errors.name?.message}><Input id="pname" {...register("name")} /></Field>
            <Field label={tx({ ko: "영문 제품명", en: "Name (English)" })} htmlFor="pnameEn" error={errors.nameEn?.message}><Input id="pnameEn" {...register("nameEn")} /></Field>
            <Field label={tx({ ko: "브랜드", en: "Brand" })} htmlFor="brand"><Input id="brand" {...register("brand")} /></Field>
            <Field label={tx({ ko: "카테고리", en: "Category" })} htmlFor="category">
              <Select id="category" {...register("category")}>{(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((k) => <option key={k} value={k}>{label(CATEGORY_LABELS[k], locale)}</option>)}</Select>
            </Field>
            <Field className="sm:col-span-2" label={tx({ ko: "상세 설명", en: "Description" })} htmlFor="desc" error={errors.description?.message}><Textarea id="desc" rows={3} {...register("description")} /></Field>
            <Field className="sm:col-span-2" label={tx({ ko: "영문 상세 설명", en: "Description (English)" })} htmlFor="descEn"><Textarea id="descEn" rows={2} {...register("descriptionEn")} /></Field>
            <Field label={tx({ ko: "핵심 성분", en: "Key ingredients" })}><Controller control={control} name="keyIngredients" render={({ field }) => <TagInput value={field.value} onChange={field.onChange} placeholder="Niacinamide…" />} /></Field>
            <Field label={tx({ ko: "제품의 차별점", en: "Differentiators" })}><Controller control={control} name="differentiators" render={({ field }) => <TagInput value={field.value} onChange={field.onChange} />} /></Field>
            <Field className="sm:col-span-2" label={tx({ ko: "전성분(INCI)", en: "Full ingredients (INCI)" })} htmlFor="inci"><Textarea id="inci" rows={2} {...register("fullIngredients")} /></Field>
            <Field label={tx({ ko: "용량", en: "Volume" })} htmlFor="vol" error={errors.volume?.message}><Input id="vol" placeholder="50ml" {...register("volume")} /></Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{tx({ ko: "이미지 · 서류 · 공개", en: "Images, documents, visibility" })}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {images.map((img, i) => (
                <div key={i} className="relative">
                  <ProductImage src={img.url} alt={img.name} className="aspect-square w-full rounded border" />
                  <button type="button" aria-label="Remove image" className="absolute right-1 top-1 rounded bg-card/90 px-1 text-xs" onClick={() => setValue("images", images.filter((_, j) => j !== i))}>×</button>
                </div>
              ))}
            </div>
            {images.length < 6 && <FileUpload kind="image" accept={UPLOAD_LIMITS.imageTypes} label={tx({ ko: "제품 이미지", en: "Product image" })} onFile={(f) => setValue("images", [...images, f])} />}
            <div className="space-y-1">
              {docs.map((d, i) => <p key={i} className="flex items-center gap-2 text-xs"><FileText className="size-4" />{d.name}<button type="button" className="text-danger" onClick={() => setValue("documents", docs.filter((_, j) => j !== i))}>×</button></p>)}
              <FileUpload kind="document" accept={UPLOAD_LIMITS.docTypes} label={tx({ ko: "인증·관련 서류", en: "Certificates and documents" })} onFile={(f) => setValue("documents", [...docs, f])} />
            </div>
            <Controller control={control} name="isPublic" render={({ field }) => (
              <label className="flex items-center justify-between gap-2 text-sm">{tx({ ko: "바이어에게 공개", en: "Visible to buyers" })}<Switch checked={field.value} onCheckedChange={field.onChange} aria-label="public" /></label>
            )} />
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>{tx({ ko: "공급 조건", en: "Supply terms" })}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Controller control={control} name="priceNegotiable" render={({ field }) => (
              <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-4"><Switch checked={field.value} onCheckedChange={field.onChange} aria-label="negotiable" />{tx({ ko: "공급가 협의 필요(가격 비공개)", en: "Price on request (hidden)" })}</label>
            )} />
            <Field label={tx({ ko: "공급 단가", en: "Unit price" })} htmlFor="price" error={errors.unitPrice?.message}><Input id="price" type="number" step="0.01" disabled={negotiable} {...register("unitPrice", { setValueAs: num })} /></Field>
            <Field label={tx({ ko: "통화", en: "Currency" })} htmlFor="cur"><Select id="cur" {...register("currency")}>{["USD", "KRW", "JPY", "EUR", "CAD", "AED", "VND"].map((c) => <option key={c}>{c}</option>)}</Select></Field>
            <Field label="MOQ" htmlFor="moq" error={errors.moq?.message}><Input id="moq" type="number" {...register("moq", { setValueAs: (v) => Number(v) })} /></Field>
            <Field label={tx({ ko: "소량 시험 주문", en: "Small trial orders" })} htmlFor="trial-supply"><Select id="trial-supply" {...register("trialSupply", { setValueAs: (v) => v || null })}><option value="">{tx({ ko: "아직 미정", en: "Not decided" })}</option><option value="AVAILABLE">{tx({ ko: "가능", en: "Available" })}</option><option value="NEGOTIABLE">{tx({ ko: "수량 협의", en: "Quantity negotiable" })}</option><option value="UNAVAILABLE">{tx({ ko: "불가", en: "Unavailable" })}</option></Select></Field>
            {trialSupply === "AVAILABLE" && <Field label={tx({ ko: "시험 주문 최소 수량(선택)", en: "Trial minimum (optional)" })} htmlFor="trial-min"><Input id="trial-min" type="number" min={1} {...register("trialMinimum", { setValueAs: num })} /></Field>}
            <Field label={tx({ ko: "생산·납기(일)", en: "Lead time (days)" })} htmlFor="lead" error={errors.leadTimeDays?.message}><Input id="lead" type="number" {...register("leadTimeDays", { setValueAs: (v) => Number(v) })} /></Field>
            <Controller control={control} name="sampleAvailable" render={({ field }) => (
              <label className="flex items-center gap-2 text-sm"><Switch checked={field.value} onCheckedChange={field.onChange} aria-label="sample" />{tx({ ko: "샘플 제공 가능", en: "Samples available" })}</label>
            )} />
            <Field className="sm:col-span-2 lg:col-span-3" label={tx({ ko: "결제 등 거래조건", en: "Payment / trade terms" })} htmlFor="pay"><Input id="pay" {...register("tradeTerms.paymentTerms")} placeholder="T/T 30% deposit…" /></Field>
            <Field className="sm:col-span-2" label={tx({ ko: "인코텀즈", en: "Incoterms" })}><Controller control={control} name="tradeTerms.incoterms" render={({ field }) => <ChipSelect<Incoterm> label="incoterms" value={field.value} onChange={field.onChange} options={(["EXW", "FOB", "CIF", "DDP", "DAP", "CFR"] as Incoterm[]).map((v) => ({ value: v, label: v }))} />} /></Field>
            <Field className="sm:col-span-2" label={tx({ ko: "보유 인증", en: "Certifications" })}><Controller control={control} name="certifications" render={({ field }) => <TagInput value={field.value} onChange={field.onChange} placeholder="CPNP, Vegan…" />} /></Field>
            <Field className="sm:col-span-2 lg:col-span-4" label={tx({ ko: "희망 수출 국가", en: "Target countries" })}><Controller control={control} name="targetCountries" render={({ field }) => <ChipSelect label="targets" value={field.value} onChange={field.onChange} options={Object.entries(COUNTRIES).filter(([k]) => k !== "KR").map(([value, l]) => ({ value, label: label(l, locale) }))} />} /></Field>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
