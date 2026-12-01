"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutate, useSession, useTx } from "@/components/providers/app-providers";
import { ChipSelect, PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, COUNTRIES } from "@/config/catalog";
import { buyerUpdateSchema, companyUpdateSchema } from "@/lib/validation/schemas";
import type { BuyerType, ProductCategory } from "@/types/domain";

export function OnboardingView() {
  const { actor } = useSession();
  if (!actor || actor.role === "ADMIN") return null;
  return <ProfileWizard key={actor.userId} />;
}

function ProfileWizard() {
  const { actor, refresh } = useSession();
  const router = useRouter();
  const tx = useTx();
  const exporter = actor!.role === "EXPORTER";
  const createCompany = useMutate("companies.create", { silent: true });
  const createBuyer = useMutate("buyers.create", { silent: true });
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", nameEn: "", brand: "", country: "", buyerType: "", description: "", contactName: actor!.name, email: actor!.email });
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const set = (name: keyof typeof form, value: string) => setForm((previous) => ({ ...previous, [name]: value }));
  const finish = step === 2;
  const title = [
    tx({ ko: "회사 기본 정보", en: "Company details" }),
    exporter ? tx({ ko: "어떤 제품을 판매하시나요?", en: "What do you sell?" }) : tx({ ko: "어떤 제품을 찾으시나요?", en: "What are you looking for?" }),
    tx({ ko: "담당자 연락처", en: "Contact details" }),
  ][step];
  const goTo = (next: number) => {
    setError("");
    setStep(next);
    heading.current?.focus();
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!finish) { goTo(step + 1); return; }
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      const contact = { name: form.contactName, email: form.email.trim() };
      if (exporter) {
        await createCompany.mutateAsync(companyUpdateSchema.parse({
          name: form.name, nameEn: form.nameEn, brandName: form.brand, description: form.description, location: "", contact,
          productCategories: categories, currentExportCountries: [], targetCountries: [], targetChannels: [], certifications: [],
        }));
      } else {
        await createBuyer.mutateAsync(buyerUpdateSchema.parse({
          companyName: form.name, country: form.country, buyerType: form.buyerType, sourcingPurpose: form.description, contact,
          description: "", distributionCountries: [], channels: [], brandsCarried: [], preferredCategories: categories, preferredAttributes: [],
          priceRange: { currency: "USD" }, moqRange: {}, requiredCertifications: [], mustHave: {}, availability: [],
          acceptingMeetings: true, language: actor!.locale, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || actor!.timezone,
        }));
      }
      await refresh();
      router.replace("/app/dashboard");
    } catch (err) {
      if (err && typeof err === "object" && "code" in err && err.code === "CONFLICT") await refresh();
      setError(tx({ ko: "정보를 저장하지 못했습니다. 입력한 내용을 확인하고 다시 시도해 주세요.", en: "We couldn't save your profile. Check the details and try again." }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title={tx({ ko: "첫 프로필 만들기", en: "Set up your profile" })} description={tx({ ko: "기본 정보를 등록하면 홈에서 다음 할 일을 안내해 드립니다.", en: "Enter a few details to get started. Home will guide you through what to do next." })} />
      <Card>
        <CardContent className="space-y-6 p-5 sm:p-8">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground" aria-live="polite">{tx({ ko: `3단계 중 ${step + 1}단계`, en: `Step ${step + 1} of 3`, ja: `ステップ ${step + 1} / 3` })}</p>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-primary" style={{ width: `${(step + 1) * 100 / 3}%` }} /></div>
          </div>
          <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold tracking-tight">{title}</h2>
          <form onSubmit={submit} className="space-y-5">
            {step === 0 && <>
              <Field label={exporter ? tx({ ko: "회사명 (한글)", en: "Company name (Korean)" }) : tx({ ko: "회사명", en: "Company name" })} htmlFor="onboarding-name">
                <Input id="onboarding-name" required pattern=".*\S.*" maxLength={200} value={form.name} onChange={(e) => set("name", e.target.value)} />
              </Field>
              {exporter ? <>
                <Field label={tx({ ko: "회사명 (영문)", en: "Company name (English)" })} htmlFor="onboarding-name-en">
                  <Input id="onboarding-name-en" required pattern=".*\S.*" maxLength={200} value={form.nameEn} onChange={(e) => set("nameEn", e.target.value)} />
                </Field>
                <Field label={tx({ ko: "브랜드명", en: "Brand name" })} htmlFor="onboarding-brand">
                  <Input id="onboarding-brand" required pattern=".*\S.*" maxLength={200} value={form.brand} onChange={(e) => set("brand", e.target.value)} />
                </Field>
              </> : <>
                <Field label={tx({ ko: "회사 소재 국가", en: "Company country" })} htmlFor="onboarding-country">
                  <Select id="onboarding-country" required value={form.country} onChange={(e) => set("country", e.target.value)}>
                    <option value="">{tx({ ko: "국가를 선택해 주세요", en: "Choose a country" })}</option>
                    {Object.entries(COUNTRIES).map(([code, label]) => <option key={code} value={code}>{tx(label)}</option>)}
                  </Select>
                </Field>
                <Field label={tx({ ko: "사업 유형", en: "Business type" })} htmlFor="onboarding-buyer-type">
                  <Select id="onboarding-buyer-type" required value={form.buyerType} onChange={(e) => set("buyerType", e.target.value)}>
                    <option value="">{tx({ ko: "사업 유형을 선택해 주세요", en: "Choose a business type" })}</option>
                    {(Object.keys(BUYER_TYPE_LABELS) as BuyerType[]).map((value) => <option key={value} value={value}>{tx(BUYER_TYPE_LABELS[value])}</option>)}
                  </Select>
                </Field>
              </>}
            </>}
            {step === 1 && <>
              <Field label={tx({ ko: "제품 종류 (선택)", en: "Product categories (optional)" })}>
                <ChipSelect label={tx({ ko: "제품 종류", en: "Product categories" })} value={categories} onChange={setCategories} options={(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((value) => ({ value, label: tx(CATEGORY_LABELS[value]) }))} />
              </Field>
              <Field label={exporter ? tx({ ko: "회사 소개 (선택)", en: "About your company (optional)" }) : tx({ ko: "구매 목적 (선택)", en: "What you want to source (optional)" })} htmlFor="onboarding-description">
                <Textarea id="onboarding-description" maxLength={5000} rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} />
              </Field>
            </>}
            {finish && <>
              <Field label={tx({ ko: "담당자 이름", en: "Contact name" })} htmlFor="onboarding-contact">
                <Input id="onboarding-contact" required pattern=".*\S.*" maxLength={200} value={form.contactName} onChange={(e) => set("contactName", e.target.value)} />
              </Field>
              <Field label={tx({ ko: "업무용 이메일", en: "Work email" })} htmlFor="onboarding-email">
                <Input id="onboarding-email" type="email" required maxLength={200} value={form.email} onChange={(e) => set("email", e.target.value)} />
              </Field>
              <p className="text-[15px] text-muted-foreground">{tx({ ko: "등록한 프로필은 운영팀이 확인합니다. 저장 후에도 홈에서 내용을 수정할 수 있습니다.", en: "Our team will review your profile. You can edit it after saving." })}</p>
            </>}
            {error && <p role="alert" className="text-[15px] text-danger">{error}</p>}
            <div className="flex gap-3 pt-1">
              {step > 0 && <Button type="button" size="lg" variant="outline" disabled={saving} onClick={() => goTo(step - 1)}>{tx({ ko: "이전", en: "Back" })}</Button>}
              <Button type="submit" size="lg" className="flex-1" disabled={saving}>{saving ? tx({ ko: "저장 중…", en: "Saving…" }) : finish ? tx({ ko: "저장하고 홈으로", en: "Save and go to Home" }) : tx({ ko: "다음", en: "Continue" })}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
