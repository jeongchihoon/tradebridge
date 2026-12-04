"use client";
import * as React from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileText } from "lucide-react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card, CardContent, CardHeader, CardTitle, Field, Input, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { ChipSelect, DemoBadge, ErrorState, FileUpload, LoadingRows, PageHeader, ProductImage, TagInput, useInvalidNotice } from "@/components/shared";
import { normalizeUrl } from "@/lib/utils";
import { APPROVAL_STATUS_LABELS, BUYER_TYPE_LABELS, CATEGORY_LABELS, CHANNEL_LABELS, COMPANY_BUSINESS_TYPE_LABELS, COUNTRIES, CERTIFICATIONS, label } from "@/config/catalog";
import { RegistrationReadinessFields, TriStateSelect, VisibilityFields } from "@/features/profiles/match-fields";
import { VerificationPanel } from "@/features/profiles/verification";
import { CompanyCheckCard } from "@/features/verification/company-check";
import { AutofillButton } from "@/features/profiles/autofill-dialog";
import { Select } from "@/components/ui/primitives";
import { companyUpdateSchema, type CompanyUpdateInput, UPLOAD_LIMITS } from "@/lib/validation/schemas";
import type { BuyerType, Channel, Company, CompanyBusinessType, ProductCategory } from "@/types/domain";

export const companyToInput = (c: Company): CompanyUpdateInput => ({
  name: c.name, nameEn: c.nameEn, brandName: c.brandName, logoUrl: c.logoUrl ?? null, coverUrl: c.coverUrl ?? null, description: c.description, descriptionEn: c.descriptionEn ?? "",
  location: c.location, foundedYear: c.foundedYear ?? null, website: c.website ?? "", contact: { name: c.contact.name, title: c.contact.title ?? "", email: c.contact.email, phone: c.contact.phone ?? "" },
  productCategories: c.productCategories, currentExportCountries: c.currentExportCountries, targetCountries: c.targetCountries, targetChannels: c.targetChannels,
  monthlyCapacityUnits: c.monthlyCapacityUnits ?? null, certifications: c.certifications, catalogFile: c.catalogFile ?? null,
  businessType: c.businessType ?? null, catalogUrl: c.catalogUrl ?? "", moqNegotiable: c.moqNegotiable ?? null, sampleAvailable: c.sampleAvailable ?? null,
  salesTrackRecord: c.salesTrackRecord ?? "", exclusiveTerritories: c.exclusiveTerritories ?? [], registrationReadiness: c.registrationReadiness ?? [],
  preferredBuyerTypes: c.preferredBuyerTypes ?? [], visibility: c.visibility ?? { pricing: "PUBLIC", trackRecord: "MATCHED", evidence: "PRIVATE" },
  fieldOrigins: c.fieldOrigins ?? {},
});

export function CompanyProfileView() {
  const tx = useTx();
  const { actor } = useSession();
  const q = useOp("companies.get", { id: actor!.companyId! }, { enabled: !!actor?.companyId });
  if (!actor?.companyId) return <ErrorState error={{ message: tx({ ko: "연결된 기업 정보가 없습니다.", en: "No company linked to this account." }) }} />;
  if (q.isLoading) return <LoadingRows rows={6} />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return (
    <>
      <CompanyForm company={q.data} />
      <div className="mt-6 grid max-w-xl gap-6"><CompanyCheckCard /><VerificationPanel subjectType="company" subjectId={q.data.id} mode="owner" /></div>
    </>
  );
}

function CompanyForm({ company }: { company: Company }) {
  const tx = useTx();
  const locale = tx({ ko: "ko", en: "en", ja: "ja" });
  const form = useForm<CompanyUpdateInput>({ resolver: zodResolver(companyUpdateSchema), defaultValues: companyToInput(company) });
  const { register, control, handleSubmit, formState: { errors, isDirty }, setValue, reset, getValues } = form;
  const applyExtracted = (values: Record<string, unknown>) => {
    const origins = { ...(getValues("fieldOrigins") ?? {}) };
    for (const [k, v] of Object.entries(values)) {
      setValue(k as keyof CompanyUpdateInput, v as never, { shouldDirty: true, shouldValidate: true });
      origins[k] = "AI_CONFIRMED";
    }
    setValue("fieldOrigins", origins, { shouldDirty: true });
  };
  const invalid = useInvalidNotice();
  const save = useMutate("companies.update", { success: tx({ ko: "기업 정보를 저장했습니다", en: "Company profile saved" }), onSuccess: (c) => reset(companyToInput(c)) });
  const countryOpts = Object.entries(COUNTRIES).filter(([k]) => k !== "KR").map(([value, l]) => ({ value, label: label(l, locale) }));
  const catalog = useWatch({ control, name: "catalogFile" });
  const logo = useWatch({ control, name: "logoUrl" });
  const targets = useWatch({ control, name: "targetCountries" });
  const allCountryOpts = Object.entries(COUNTRIES).map(([value, l]) => ({ value, label: label(l, locale) }));

  return (
    <form onSubmit={handleSubmit((v) => save.mutate({ ...v, id: company.id }), invalid)} noValidate>
      <PageHeader title={tx({ ko: "회사 정보", en: "Company info" })}
        actions={<><Badge tone={company.approvalStatus === "APPROVED" ? "success" : "warning"}>{tx(APPROVAL_STATUS_LABELS[company.approvalStatus])}</Badge><DemoBadge show={company.isDemo} /><AutofillButton kind="company" current={getValues() as unknown as Record<string, unknown>} onApply={applyExtracted} /><Button type="submit" disabled={save.isPending || !isDirty} data-testid="save-company">{save.isPending ? tx({ ko: "저장 중…", en: "Saving…" }) : tx({ ko: "저장", en: "Save" })}</Button></>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>{tx({ ko: "기본 정보", en: "Basics" })}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label={tx({ ko: "기업명", en: "Company name (KR)" })} htmlFor="name" error={errors.name?.message}><Input id="name" {...register("name")} /></Field>
            <Field label={tx({ ko: "영문 기업명", en: "Company name (EN)" })} htmlFor="nameEn" error={errors.nameEn?.message}><Input id="nameEn" {...register("nameEn")} /></Field>
            <Field label={tx({ ko: "브랜드명", en: "Brand" })} htmlFor="brandName" error={errors.brandName?.message}><Input id="brandName" {...register("brandName")} /></Field>
            <Field label={tx({ ko: "소재지", en: "Location" })} htmlFor="location"><Input id="location" {...register("location")} /></Field>
            <Field label={tx({ ko: "설립연도", en: "Founded" })} htmlFor="foundedYear" error={errors.foundedYear?.message}><Input id="foundedYear" type="number" {...register("foundedYear", { setValueAs: (v) => (v === "" || v == null ? null : Number(v)) })} /></Field>
            <Field label={tx({ ko: "공식 홈페이지", en: "Website" })} htmlFor="website" error={errors.website?.message}><Input id="website" placeholder="https://" {...register("website", { setValueAs: normalizeUrl })} /></Field>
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
            <Field label={tx({ ko: "주요 제품군", en: "Product categories" })}><Controller control={control} name="productCategories" render={({ field }) => <ChipSelect label="categories" value={field.value} onChange={field.onChange} options={(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((k) => ({ value: k, label: label(CATEGORY_LABELS[k], locale) }))} />} /></Field>
            <Field label={tx({ ko: "희망 유통채널", en: "Target channels" })}><Controller control={control} name="targetChannels" render={({ field }) => <ChipSelect label="channels" value={field.value} onChange={field.onChange} options={(Object.keys(CHANNEL_LABELS) as Channel[]).map((k) => ({ value: k, label: label(CHANNEL_LABELS[k], locale) }))} />} /></Field>
            <Field label={tx({ ko: "현재 수출 국가", en: "Current export countries" })}><Controller control={control} name="currentExportCountries" render={({ field }) => <ChipSelect label="current" value={field.value} onChange={field.onChange} options={countryOpts} />} /></Field>
            <Field label={tx({ ko: "희망 수출 국가", en: "Target countries" })}><Controller control={control} name="targetCountries" render={({ field }) => <ChipSelect label="targets" value={field.value} onChange={field.onChange} options={countryOpts} />} /></Field>
            <Field label={tx({ ko: "월 생산·공급 가능 수량 (개)", en: "Monthly capacity (units)" })} htmlFor="cap"><Input id="cap" type="number" {...register("monthlyCapacityUnits", { setValueAs: (v) => (v === "" || v == null ? null : Number(v)) })} /></Field>
            <Field label={tx({ ko: "보유 인증", en: "Certifications" })} hint={CERTIFICATIONS.join(", ")}><Controller control={control} name="certifications" render={({ field }) => <TagInput value={field.value} onChange={field.onChange} />} /></Field>
          </CardContent>
        </Card>
        <Card className="lg:col-span-3" data-testid="company-match-details">
          <CardHeader>
            <CardTitle>{tx({ ko: "매칭에 쓰이는 추가 정보 (선택)", en: "Extra details used for matching (optional)" })}</CardTitle>
            <p className="text-sm text-muted-foreground">{tx({ ko: "지금 몰라도 괜찮습니다. 모르는 항목은 '미정'으로 두면 바이어 추천에서 '확인 필요'로만 표시되고 제외되지 않습니다.", en: "Leave anything you don't know as 'not decided' — it shows as 'to confirm' in matching, never as a reason to exclude you." })}</p>
          </CardHeader>
          <CardContent className="grid gap-5 md:grid-cols-2">
            <Field label={tx({ ko: "회사 유형", en: "Business type" })} htmlFor="businessType">
              <Controller control={control} name="businessType" render={({ field }) => (
                <Select id="businessType" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value || null)}>
                  <option value="">{tx({ ko: "선택 안 함", en: "Not set" })}</option>
                  {(Object.keys(COMPANY_BUSINESS_TYPE_LABELS) as CompanyBusinessType[]).map((k) => <option key={k} value={k}>{tx(COMPANY_BUSINESS_TYPE_LABELS[k])}</option>)}
                </Select>)} />
            </Field>
            <Field label={tx({ ko: "제품 카탈로그 링크", en: "Product catalog link" })} htmlFor="catalogUrl" error={errors.catalogUrl?.message} hint={tx({ ko: "PDF 대신 온라인 카탈로그·스마트스토어 주소도 됩니다.", en: "An online catalog or store page works too." })}><Input id="catalogUrl" placeholder="https://" {...register("catalogUrl", { setValueAs: normalizeUrl })} /></Field>
            <Field label={tx({ ko: "MOQ(최소 주문 수량) 협의", en: "MOQ negotiation" })} htmlFor="moqNegotiable">
              <Controller control={control} name="moqNegotiable" render={({ field }) => <TriStateSelect id="moqNegotiable" value={field.value} onChange={field.onChange} yes={{ ko: "협의 가능", en: "Negotiable" }} no={{ ko: "협의 불가 (고정)", en: "Fixed" }} unset={{ ko: "미정", en: "Not decided" }} />} />
            </Field>
            <Field label={tx({ ko: "샘플 제공", en: "Samples" })} htmlFor="sampleAvailable">
              <Controller control={control} name="sampleAvailable" render={({ field }) => <TriStateSelect id="sampleAvailable" value={field.value} onChange={field.onChange} yes={{ ko: "제공 가능", en: "Available" }} no={{ ko: "제공 어려움", en: "Not available" }} unset={{ ko: "미정", en: "Not decided" }} />} />
            </Field>
            <Field label={tx({ ko: "희망 바이어 유형", en: "Preferred buyer types" })} hint={tx({ ko: "고르지 않으면 모든 유형과 매칭합니다.", en: "None selected = all types." })}>
              <Controller control={control} name="preferredBuyerTypes" render={({ field }) => <ChipSelect label="buyerTypes" value={field.value ?? []} onChange={field.onChange} options={(Object.keys(BUYER_TYPE_LABELS) as BuyerType[]).map((k) => ({ value: k, label: label(BUYER_TYPE_LABELS[k], locale) }))} />} />
            </Field>
            <Field label={tx({ ko: "이미 독점 유통 계약이 있는 나라", en: "Countries under existing exclusive distribution" })} hint={tx({ ko: "이 나라에서만 판매하는 바이어는 추천에서 제외되고, 일부만 겹치면 '판매 지역 협의 필요'로 표시됩니다.", en: "Buyers selling only there are excluded; partial overlap shows 'agree on territory'." })}>
              <Controller control={control} name="exclusiveTerritories" render={({ field }) => (
                <ChipSelect label="exclusive" value={(field.value ?? []).map((t) => t.country)} onChange={(cs) => field.onChange(cs.map((country) => ({ country })))} options={allCountryOpts} />)} />
            </Field>
            <Field className="md:col-span-2" label={tx({ ko: "희망 수출 국가별 제품 등록·인증 상태", en: "Product registration status per target country" })}>
              <Controller control={control} name="registrationReadiness" render={({ field }) => <RegistrationReadinessFields countries={targets ?? []} value={field.value} onChange={field.onChange} />} />
            </Field>
            <Field className="md:col-span-2" label={tx({ ko: "국내외 판매 실적 (선택)", en: "Sales track record (optional)" })} htmlFor="salesTrackRecord" hint={tx({ ko: "예: 올리브영 입점, 일본 큐텐 월 1,000개 판매", en: "e.g. listed at Olive Young, 1,000 units/month on Qoo10 Japan" })}>
              <Textarea id="salesTrackRecord" rows={2} {...register("salesTrackRecord")} />
            </Field>
            <Field className="md:col-span-2" label={tx({ ko: "누구에게 보여줄까요?", en: "Who can see sensitive details?" })}>
              <Controller control={control} name="visibility" render={({ field }) => <VisibilityFields value={field.value} onChange={field.onChange} />} />
            </Field>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
