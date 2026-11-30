"use client";
import * as React from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileText } from "lucide-react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card, CardContent, CardHeader, CardTitle, Field, Input, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { ChipSelect, DemoBadge, ErrorState, FileUpload, LoadingRows, PageHeader, ProductImage, TagInput } from "@/components/shared";
import { CATEGORY_LABELS, CHANNEL_LABELS, COUNTRIES, CERTIFICATIONS } from "@/config/catalog";
import { companyUpdateSchema, type CompanyUpdateInput, UPLOAD_LIMITS } from "@/lib/validation/schemas";
import type { Channel, Company, ProductCategory } from "@/types/domain";

const pick = (c: Company): CompanyUpdateInput => ({
  name: c.name, nameEn: c.nameEn, brandName: c.brandName, logoUrl: c.logoUrl ?? null, description: c.description, descriptionEn: c.descriptionEn ?? "",
  location: c.location, foundedYear: c.foundedYear ?? null, website: c.website ?? "", contact: { name: c.contact.name, title: c.contact.title ?? "", email: c.contact.email, phone: c.contact.phone ?? "" },
  productCategories: c.productCategories, currentExportCountries: c.currentExportCountries, targetCountries: c.targetCountries, targetChannels: c.targetChannels,
  monthlyCapacityUnits: c.monthlyCapacityUnits ?? null, certifications: c.certifications, catalogFile: c.catalogFile ?? null,
});

export function CompanyProfileView() {
  const tx = useTx();
  const { actor } = useSession();
  const q = useOp("companies.get", { id: actor!.companyId! }, { enabled: !!actor?.companyId });
  if (!actor?.companyId) return <ErrorState error={{ message: tx({ ko: "연결된 기업 정보가 없습니다.", en: "No company linked to this account." }) }} />;
  if (q.isLoading) return <LoadingRows rows={6} />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return <CompanyForm company={q.data} />;
}

function CompanyForm({ company }: { company: Company }) {
  const tx = useTx();
  const locale = tx({ ko: "ko", en: "en" }) as "ko" | "en";
  const form = useForm<CompanyUpdateInput>({ resolver: zodResolver(companyUpdateSchema), defaultValues: pick(company) });
  const { register, control, handleSubmit, formState: { errors, isDirty }, setValue, reset } = form;
  const save = useMutate("companies.update", { success: tx({ ko: "기업 정보를 저장했습니다", en: "Company profile saved" }), onSuccess: (c) => reset(pick(c)) });
  const countryOpts = Object.entries(COUNTRIES).filter(([k]) => k !== "KR").map(([value, l]) => ({ value, label: l[locale] }));
  const catalog = useWatch({ control, name: "catalogFile" });
  const logo = useWatch({ control, name: "logoUrl" });

  return (
    <form onSubmit={handleSubmit((v) => save.mutate({ ...v, id: company.id }))} noValidate>
      <PageHeader title={tx({ ko: "회사 정보", en: "Company info" })} description={tx({ ko: "바이어가 가장 먼저 보는 정보입니다. 빈칸 없이 채울수록 잘 맞는 바이어가 추천됩니다.", en: "The first thing buyers see. The more complete, the better your matches." })}
        actions={<><Badge tone={company.approvalStatus === "APPROVED" ? "success" : "warning"}>{company.approvalStatus}</Badge><DemoBadge show={company.isDemo} /><Button type="submit" disabled={save.isPending || !isDirty} data-testid="save-company">{save.isPending ? tx({ ko: "저장 중…", en: "Saving…" }) : tx({ ko: "저장", en: "Save" })}</Button></>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>{tx({ ko: "기본 정보", en: "Basics" })}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label={tx({ ko: "기업명", en: "Company name (KR)" })} htmlFor="name" error={errors.name?.message}><Input id="name" {...register("name")} /></Field>
            <Field label={tx({ ko: "영문 기업명", en: "Company name (EN)" })} htmlFor="nameEn" error={errors.nameEn?.message}><Input id="nameEn" {...register("nameEn")} /></Field>
            <Field label={tx({ ko: "브랜드명", en: "Brand" })} htmlFor="brandName" error={errors.brandName?.message}><Input id="brandName" {...register("brandName")} /></Field>
            <Field label={tx({ ko: "소재지", en: "Location" })} htmlFor="location"><Input id="location" {...register("location")} /></Field>
            <Field label={tx({ ko: "설립연도", en: "Founded" })} htmlFor="foundedYear" error={errors.foundedYear?.message}><Input id="foundedYear" type="number" {...register("foundedYear", { setValueAs: (v) => (v === "" || v == null ? null : Number(v)) })} /></Field>
            <Field label={tx({ ko: "공식 홈페이지", en: "Website" })} htmlFor="website" error={errors.website?.message}><Input id="website" placeholder="https://" {...register("website")} /></Field>
            <Field className="sm:col-span-2" label={tx({ ko: "회사 소개", en: "About (KR)" })} htmlFor="description"><Textarea id="description" rows={3} {...register("description")} /></Field>
            <Field className="sm:col-span-2" label={tx({ ko: "영문 회사 소개", en: "About (EN)" })} htmlFor="descriptionEn"><Textarea id="descriptionEn" rows={3} {...register("descriptionEn")} /></Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{tx({ ko: "담당자 · 로고 · 카탈로그", en: "Contact, logo, catalog" })}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Field label={tx({ ko: "담당자 이름", en: "Contact name" })} htmlFor="cname" error={errors.contact?.name?.message}><Input id="cname" {...register("contact.name")} /></Field>
            <Field label={tx({ ko: "직함", en: "Title" })} htmlFor="ctitle"><Input id="ctitle" {...register("contact.title")} /></Field>
            <Field label={tx({ ko: "이메일", en: "Email" })} htmlFor="cemail" error={errors.contact?.email?.message}><Input id="cemail" type="email" {...register("contact.email")} /></Field>
            <Field label={tx({ ko: "전화", en: "Phone" })} htmlFor="cphone"><Input id="cphone" {...register("contact.phone")} /></Field>
            <Field label={tx({ ko: "기업 로고", en: "Logo" })}>
              {logo && <ProductImage src={logo} alt="logo" className="mb-2 size-16 rounded border object-contain" />}
              <FileUpload kind="image" accept={UPLOAD_LIMITS.imageTypes} label={tx({ ko: "로고 업로드", en: "Upload logo" })} onFile={(f) => setValue("logoUrl", f.url, { shouldDirty: true })} />
            </Field>
            <Field label={tx({ ko: "영문 카탈로그", en: "English catalog" })}>
              {catalog && <p className="mb-2 flex items-center gap-2 text-xs"><FileText className="size-4" />{catalog.name} ({Math.round(catalog.size / 1024)}KB) <button type="button" className="text-danger" onClick={() => setValue("catalogFile", null, { shouldDirty: true })}>×</button></p>}
              <FileUpload kind="document" accept={UPLOAD_LIMITS.docTypes} label={tx({ ko: "PDF 업로드", en: "Upload PDF" })} onFile={(f) => setValue("catalogFile", f, { shouldDirty: true })} />
            </Field>
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>{tx({ ko: "수출 정보", en: "Export profile" })}</CardTitle></CardHeader>
          <CardContent className="grid gap-5 md:grid-cols-2">
            <Field label={tx({ ko: "주요 제품군", en: "Product categories" })}><Controller control={control} name="productCategories" render={({ field }) => <ChipSelect label="categories" value={field.value} onChange={field.onChange} options={(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((k) => ({ value: k, label: CATEGORY_LABELS[k][locale] }))} />} /></Field>
            <Field label={tx({ ko: "희망 유통채널", en: "Target channels" })}><Controller control={control} name="targetChannels" render={({ field }) => <ChipSelect label="channels" value={field.value} onChange={field.onChange} options={(Object.keys(CHANNEL_LABELS) as Channel[]).map((k) => ({ value: k, label: CHANNEL_LABELS[k][locale] }))} />} /></Field>
            <Field label={tx({ ko: "현재 수출 국가", en: "Current export countries" })}><Controller control={control} name="currentExportCountries" render={({ field }) => <ChipSelect label="current" value={field.value} onChange={field.onChange} options={countryOpts} />} /></Field>
            <Field label={tx({ ko: "희망 수출 국가", en: "Target countries" })}><Controller control={control} name="targetCountries" render={({ field }) => <ChipSelect label="targets" value={field.value} onChange={field.onChange} options={countryOpts} />} /></Field>
            <Field label={tx({ ko: "월 생산·공급 가능 수량 (개)", en: "Monthly capacity (units)" })} htmlFor="cap"><Input id="cap" type="number" {...register("monthlyCapacityUnits", { setValueAs: (v) => (v === "" || v == null ? null : Number(v)) })} /></Field>
            <Field label={tx({ ko: "보유 인증", en: "Certifications" })} hint={CERTIFICATIONS.join(", ")}><Controller control={control} name="certifications" render={({ field }) => <TagInput value={field.value} onChange={field.onChange} />} /></Field>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
