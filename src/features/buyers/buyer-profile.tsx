"use client";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card, CardContent, CardHeader, CardTitle, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { Switch } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { ChipSelect, DemoBadge, ErrorState, LoadingRows, PageHeader, TagInput, useInvalidNotice } from "@/components/shared";
import { CountryPicker } from "@/components/shared/country-picker";
import { normalizeUrl } from "@/lib/utils";
import { APPROVAL_STATUS_LABELS, BUYER_TYPE_LABELS, CATEGORY_LABELS, CHANNEL_LABELS, COUNTRIES, PURCHASE_TIMING_LABELS, label } from "@/config/catalog";
import { TriStateSelect, VisibilityFields } from "@/features/profiles/match-fields";
import { DemandManager } from "@/features/buyers/demand-manager";
import { VerificationPanel } from "@/features/profiles/verification";
import { CompanyCheckCard } from "@/features/verification/company-check";
import { AutofillButton } from "@/features/profiles/autofill-dialog";
import { buyerUpdateSchema, type BuyerUpdateInput } from "@/lib/validation/schemas";
import type { Buyer, BuyerType, Channel, ProductCategory, PurchaseTiming } from "@/types/domain";

export const buyerToInput = (b: Buyer): BuyerUpdateInput => ({
  companyName: b.companyName, country: b.country, website: b.website ?? "", logoUrl: b.logoUrl ?? null, keyAccounts: b.keyAccounts ?? [], storeCount: b.storeCount ?? null, buyerType: b.buyerType, description: b.description, distributionCountries: b.distributionCountries, channels: b.channels,
  brandsCarried: b.brandsCarried, preferredCategories: b.preferredCategories, preferredCategoryOther: b.preferredCategoryOther ?? "", preferredAttributes: b.preferredAttributes, priceRange: b.priceRange, moqRange: b.moqRange,
  requiredCertifications: b.requiredCertifications, mustHave: { certifications: b.mustHave.certifications ?? [], maxMoq: b.mustHave.maxMoq ?? null, sampleRequired: b.mustHave.sampleRequired ?? false },
  sourcingPurpose: b.sourcingPurpose, contact: { name: b.contact.name, title: b.contact.title ?? "", email: b.contact.email, phone: b.contact.phone ?? "" }, availability: b.availability, language: b.language, timezone: b.timezone, acceptingMeetings: b.acceptingMeetings,
  purchasesDirectly: b.purchasesDirectly ?? null, orderingEntity: b.orderingEntity ?? "", purchaseTiming: b.purchaseTiming ?? null, importTrackRecord: b.importTrackRecord ?? "",
  companyDeck: b.companyDeck ?? null, visibility: b.visibility ?? { pricing: "PUBLIC", trackRecord: "MATCHED", evidence: "PRIVATE" }, fieldOrigins: b.fieldOrigins ?? {},
});
const num = (v: unknown) => (v === "" || v == null ? null : Number(v));

export function BuyerProfileView() {
  const { actor } = useSession();
  const q = useOp("buyers.get", { id: actor!.buyerId! });
  if (q.isLoading) return <LoadingRows rows={6} />;
  if (!q.data) return <ErrorState error={q.error} />;
  return <BuyerForm buyer={q.data} />;
}

function BuyerForm({ buyer }: { buyer: Buyer }) {
  const tx = useTx();
  const loc = tx({ ko: "ko", en: "en", ja: "ja" });
  const { register, control, handleSubmit, reset, setValue, getValues, formState: { errors, isDirty } } = useForm<BuyerUpdateInput>({ resolver: zodResolver(buyerUpdateSchema), defaultValues: buyerToInput(buyer) });
  const applyExtracted = (values: Record<string, unknown>) => {
    const origins = { ...(getValues("fieldOrigins") ?? {}) };
    for (const [k, v] of Object.entries(values)) {
      setValue(k as keyof BuyerUpdateInput, v as never, { shouldDirty: true, shouldValidate: true });
      origins[k] = "AI_CONFIRMED";
    }
    setValue("fieldOrigins", origins, { shouldDirty: true });
  };
  const invalid = useInvalidNotice();
  const save = useMutate("buyers.update", { success: tx({ ko: "프로필을 저장했습니다", en: "Profile saved" }), onSuccess: (b) => reset(buyerToInput(b)) });
  const countryOpts = Object.entries(COUNTRIES).map(([value, l]) => ({ value, label: label(l, loc) })).sort((a, b) => a.label.localeCompare(b.label));
  const availability = useWatch({ control, name: "availability" });
  const days = tx({ ko: "일,월,화,수,목,금,토", en: "Sun,Mon,Tue,Wed,Thu,Fri,Sat" }).split(",");
  return (
    <>
    <form onSubmit={handleSubmit((v) => save.mutate({ ...v, id: buyer.id }), invalid)} noValidate>
      <PageHeader title={tx({ ko: "바이어 프로필", en: "Buyer profile" })}
        actions={<>
          <DemoBadge show={buyer.isDemo} />
          <Badge tone={buyer.approvalStatus === "APPROVED" ? "success" : "warning"}>{tx(APPROVAL_STATUS_LABELS[buyer.approvalStatus])}</Badge>
          <AutofillButton kind="buyer" current={getValues() as unknown as Record<string, unknown>} onApply={applyExtracted} />
          <Button type="submit" disabled={!isDirty || save.isPending}>{tx({ ko: "저장", en: "Save" })}</Button>
        </>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>{tx({ ko: "회사 정보", en: "Company" })}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label={tx({ ko: "회사명", en: "Company name" })} htmlFor="cn" error={errors.companyName?.message}><Input id="cn" {...register("companyName")} /></Field>
            <Field label={tx({ ko: "소재 국가", en: "Country" })} htmlFor="ct"><Select id="ct" {...register("country")}>{countryOpts.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select></Field>
            <Field label={tx({ ko: "홈페이지", en: "Website" })} htmlFor="ws" error={errors.website?.message}><Input id="ws" {...register("website", { setValueAs: normalizeUrl })} /></Field>
            <Field label={tx({ ko: "사업 유형", en: "Business type" })} htmlFor="bt"><Select id="bt" {...register("buyerType")}>{(Object.keys(BUYER_TYPE_LABELS) as BuyerType[]).map((k) => <option key={k} value={k}>{label(BUYER_TYPE_LABELS[k], loc)}</option>)}</Select></Field>
            <Field className="sm:col-span-2" label={tx({ ko: "회사 소개", en: "About" })} htmlFor="ds"><Textarea id="ds" {...register("description")} /></Field>
            <Field className="sm:col-span-2" label={tx({ ko: "소싱 목적", en: "Sourcing purpose" })} htmlFor="sp"><Textarea id="sp" {...register("sourcingPurpose")} /></Field>
            <Field className="sm:col-span-2" label={tx({ ko: "주요 유통 국가", en: "Distribution countries" })}><Controller control={control} name="distributionCountries" render={({ field }) => <CountryPicker exclude={[]} label={tx({ ko: "주요 유통 국가", en: "Distribution countries", ja: "主な流通国" })} value={field.value} onChange={field.onChange} />} /></Field>
            <Field className="sm:col-span-2" label={tx({ ko: "유통채널", en: "Channels" })}><Controller control={control} name="channels" render={({ field }) => <ChipSelect label="ch" value={field.value} onChange={field.onChange} options={(Object.keys(CHANNEL_LABELS) as Channel[]).map((k) => ({ value: k, label: label(CHANNEL_LABELS[k], loc) }))} />} /></Field>
            <Field label={tx({ ko: "취급 브랜드", en: "Brands carried" })}><Controller control={control} name="brandsCarried" render={({ field }) => <TagInput value={field.value} onChange={field.onChange} />} /></Field>
            <Field label={tx({ ko: "희망 제품 특성", en: "Preferred attributes" })}><Controller control={control} name="preferredAttributes" render={({ field }) => <TagInput value={field.value} onChange={field.onChange} />} /></Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{tx({ ko: "담당자 · 미팅", en: "Contact & meetings" })}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Field label={tx({ ko: "담당자", en: "Contact" })} htmlFor="cnm" error={errors.contact?.name?.message}><Input id="cnm" {...register("contact.name")} /></Field>
            <Field label={tx({ ko: "이메일", en: "Email" })} htmlFor="cem" error={errors.contact?.email?.message}><Input id="cem" {...register("contact.email")} /></Field>
            <Field label={tx({ ko: "기본 언어", en: "Language" })} htmlFor="lg"><Select id="lg" {...register("language")}><option value="en">English</option><option value="ko">한국어</option></Select></Field>
            <Field label={tx({ ko: "타임존", en: "Time zone" })} htmlFor="tz"><Input id="tz" {...register("timezone")} /></Field>
            <Controller control={control} name="acceptingMeetings" render={({ field }) => <label className="flex items-center justify-between text-sm">{tx({ ko: "미팅 요청 받기", en: "Accept meeting requests" })}<Switch checked={field.value} onCheckedChange={field.onChange} /></label>} />
            <div>
              <p className="mb-1 text-sm font-medium">{tx({ ko: "미팅 가능 시간", en: "Availability" })}</p>
              {availability.map((a, i) => (
                <div key={i} className="mb-1 flex items-center gap-1 text-xs">
                  <Select className="h-8 w-20" value={a.weekday} onChange={(e) => setValue("availability", availability.map((x, j) => j === i ? { ...x, weekday: Number(e.target.value) } : x), { shouldDirty: true })}>{days.map((d, k) => <option key={k} value={k}>{d}</option>)}</Select>
                  <Input className="h-8 w-16" type="number" min={0} max={23} value={a.startHour} onChange={(e) => setValue("availability", availability.map((x, j) => j === i ? { ...x, startHour: Number(e.target.value) } : x), { shouldDirty: true })} />–
                  <Input className="h-8 w-16" type="number" min={1} max={24} value={a.endHour} onChange={(e) => setValue("availability", availability.map((x, j) => j === i ? { ...x, endHour: Number(e.target.value) } : x), { shouldDirty: true })} />
                  <button type="button" className="text-danger" onClick={() => setValue("availability", availability.filter((_, j) => j !== i), { shouldDirty: true })}>×</button>
                </div>
              ))}
              <Button type="button" size="sm" variant="outline" onClick={() => setValue("availability", [...availability, { weekday: 1, startHour: 9, endHour: 17 }], { shouldDirty: true })}>+</Button>
            </div>
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>{tx({ ko: "소싱 조건", en: "Sourcing criteria" })}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field className="sm:col-span-2 lg:col-span-4" label={tx({ ko: "희망 제품군", en: "Categories" })}><Controller control={control} name="preferredCategories" render={({ field }) => <ChipSelect label="cats" value={field.value} onChange={field.onChange} options={(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((k) => ({ value: k, label: label(CATEGORY_LABELS[k], loc) }))} />} /></Field>
            <Field className="sm:col-span-2" label={tx({ ko: "기타 제품 종류(선택)", en: "Other product type (optional)", ja: "その他の製品の種類（任意）" })} htmlFor="cat-other"><Input id="cat-other" maxLength={100} placeholder={tx({ ko: "예: 네일 케어", en: "e.g. Nail care", ja: "例：ネイルケア" })} {...register("preferredCategoryOther")} /></Field>
            <Field label={tx({ ko: "최소 단가", en: "Min unit price" })} htmlFor="pmin"><Input id="pmin" type="number" step="0.01" {...register("priceRange.min", { setValueAs: num })} /></Field>
            <Field label={tx({ ko: "최대 단가", en: "Max unit price" })} htmlFor="pmax"><Input id="pmax" type="number" step="0.01" {...register("priceRange.max", { setValueAs: num })} /></Field>
            <Field label={tx({ ko: "최소 MOQ", en: "Min MOQ" })} htmlFor="mmin"><Input id="mmin" type="number" {...register("moqRange.min", { setValueAs: num })} /></Field>
            <Field label={tx({ ko: "최대 MOQ", en: "Max MOQ" })} htmlFor="mmax"><Input id="mmax" type="number" {...register("moqRange.max", { setValueAs: num })} /></Field>
            <Field className="sm:col-span-2" label={tx({ ko: "요구 인증·서류(가점)", en: "Preferred certifications (scored)" })}><Controller control={control} name="requiredCertifications" render={({ field }) => <TagInput value={field.value} onChange={field.onChange} />} /></Field>
            <Field className="sm:col-span-2" label={tx({ ko: "필수 인증(미충족 시 추천 제외)", en: "Must-have certifications (hard filter)" })}><Controller control={control} name="mustHave.certifications" render={({ field }) => <TagInput value={field.value ?? []} onChange={field.onChange} />} /></Field>
            <Field label={tx({ ko: "필수: 최대 허용 MOQ", en: "Must: max MOQ" })} htmlFor="mx"><Input id="mx" type="number" {...register("mustHave.maxMoq", { setValueAs: num })} /></Field>
            <Controller control={control} name="mustHave.sampleRequired" render={({ field }) => <label className="flex items-center gap-2 text-sm"><Switch checked={!!field.value} onCheckedChange={field.onChange} />{tx({ ko: "필수: 샘플 제공", en: "Must: samples" })}</label>} />
          </CardContent>
        </Card>
        <Card className="lg:col-span-3" data-testid="buyer-purchasing-details">
          <CardHeader><CardTitle>{tx({ ko: "구매 방식(선택)", en: "How you purchase (optional)" })}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label={tx({ ko: "직접 매입하나요?", en: "Do you buy and hold stock yourself?" })} htmlFor="pd">
              <Controller control={control} name="purchasesDirectly" render={({ field }) => <TriStateSelect id="pd" value={field.value} onChange={field.onChange} yes={{ ko: "예, 직접 매입", en: "Yes, we buy directly" }} no={{ ko: "아니요(중개·위탁)", en: "No (agent / consignment)" }} unset={{ ko: "답하지 않음", en: "Prefer not to say" }} />} />
            </Field>
            <Field label={tx({ ko: "실제 발주 주체(다를 경우)", en: "Company that places orders (if different)" })} htmlFor="oe"><Input id="oe" {...register("orderingEntity")} /></Field>
            <Field label={tx({ ko: "구매 희망 시기", en: "When do you plan to buy?" })} htmlFor="ptm">
              <Controller control={control} name="purchaseTiming" render={({ field }) => (
                <Select id="ptm" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value || null)}>
                  <option value="">{tx({ ko: "선택 안 함", en: "Not set" })}</option>
                  {(Object.keys(PURCHASE_TIMING_LABELS) as PurchaseTiming[]).map((k) => <option key={k} value={k}>{tx(PURCHASE_TIMING_LABELS[k])}</option>)}
                </Select>)} />
            </Field>
            <Field className="sm:col-span-2 lg:col-span-3" label={tx({ ko: "매출·수입 실적(선택)", en: "Revenue / import record (optional)" })} htmlFor="itr"><Textarea id="itr" rows={2} {...register("importTrackRecord")} /></Field>
            <Field className="sm:col-span-2 lg:col-span-3" label={tx({ ko: "누구에게 보여줄까요?", en: "Who can see sensitive details?" })}>
              <Controller control={control} name="visibility" render={({ field }) => <VisibilityFields buyer value={field.value} onChange={field.onChange} />} />
            </Field>
          </CardContent>
        </Card>
      </div>
    </form>
    {/* Outside the profile <form>: these have their own forms (portaled dialogs still bubble submit events in React). */}
    <div className="mt-6 grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2"><DemandManager buyerId={buyer.id} editable /></div>
      <div className="grid content-start gap-6"><CompanyCheckCard /><VerificationPanel subjectType="buyer" subjectId={buyer.id} mode="owner" /></div>
    </div>
    </>
  );
}
