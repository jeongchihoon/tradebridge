"use client";
/**
 * "Fill from my documents": upload a catalog / company deck or paste a website, review what AI found
 * (with the quote it came from), and apply only the ticked fields to the form. Nothing is saved here.
 */
import * as React from "react";
import { useRouter } from "next/navigation";
import { FileText, Sparkles } from "lucide-react";
import { useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Field, Input } from "@/components/ui/primitives";
import { Dialog, DialogContent } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { FileUpload } from "@/components/shared";
import { UPLOAD_LIMITS } from "@/lib/validation/schemas";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, CHANNEL_LABELS, COMPANY_BUSINESS_TYPE_LABELS, countryName, label } from "@/config/catalog";
import type { FileRef } from "@/types/domain";
import type { ExtractedProduct, ExtractionResult, ExtractKind } from "./extraction";

export const PRODUCT_PREFILL_KEY = "tb:product-prefill";

const FIELD_LABELS: Record<string, { ko: string; en: string }> = {
  name: { ko: "기업명", en: "Company name (KR)" }, nameEn: { ko: "영문 기업명", en: "Company name (EN)" }, brandName: { ko: "브랜드명", en: "Brand" },
  website: { ko: "홈페이지", en: "Website" }, description: { ko: "회사 소개", en: "About" }, descriptionEn: { ko: "영문 회사 소개", en: "About (EN)" },
  productCategories: { ko: "주요 제품군", en: "Categories" }, targetCountries: { ko: "희망 수출 국가", en: "Target countries" }, currentExportCountries: { ko: "현재 수출 국가", en: "Current export countries" },
  targetChannels: { ko: "희망 유통채널", en: "Target channels" }, certifications: { ko: "보유 인증", en: "Certifications" }, businessType: { ko: "회사 유형", en: "Business type" },
  sampleAvailable: { ko: "샘플 제공", en: "Samples" }, moqNegotiable: { ko: "MOQ 협의", en: "MOQ negotiable" }, monthlyCapacityUnits: { ko: "월 생산 가능 수량", en: "Monthly capacity" },
  salesTrackRecord: { ko: "판매 실적", en: "Sales record" }, companyName: { ko: "회사명", en: "Company name" }, buyerType: { ko: "사업 유형", en: "Business type" },
  distributionCountries: { ko: "유통 국가", en: "Distribution countries" }, channels: { ko: "유통채널", en: "Channels" }, brandsCarried: { ko: "취급 브랜드", en: "Brands carried" },
  preferredCategories: { ko: "희망 제품군", en: "Categories" }, purchasesDirectly: { ko: "직접 매입", en: "Buys directly" }, importTrackRecord: { ko: "수입 실적", en: "Import record" },
};

function show(field: string, v: unknown, loc: string): string {
  if (Array.isArray(v)) {
    return v.map((x: string) =>
      field.toLowerCase().includes("countr") ? countryName(x, loc)
        : field.toLowerCase().includes("categor") ? (CATEGORY_LABELS[x as keyof typeof CATEGORY_LABELS] ? label(CATEGORY_LABELS[x as keyof typeof CATEGORY_LABELS], loc) : x)
          : field.toLowerCase().includes("channel") ? (CHANNEL_LABELS[x as keyof typeof CHANNEL_LABELS] ? label(CHANNEL_LABELS[x as keyof typeof CHANNEL_LABELS], loc) : x) : x).join(", ");
  }
  if (typeof v === "boolean") return label(v ? { ko: "예", en: "Yes" } : { ko: "아니요", en: "No" }, loc);
  const bt = COMPANY_BUSINESS_TYPE_LABELS[v as keyof typeof COMPANY_BUSINESS_TYPE_LABELS];
  if (field === "businessType") return bt ? label(bt, loc) : String(v);
  const by = BUYER_TYPE_LABELS[v as keyof typeof BUYER_TYPE_LABELS];
  if (field === "buyerType") return by ? label(by, loc) : String(v);
  return String(v ?? "");
}
const isEmpty = (v: unknown) => v == null || v === "" || (Array.isArray(v) && v.length === 0);

export function AutofillButton({ kind, current, onApply }: { kind: ExtractKind; current: Record<string, unknown>; onApply: (values: Record<string, unknown>) => void }) {
  const tx = useTx();
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)} data-testid="autofill-open"><Sparkles />{tx({ ko: "자료로 자동 입력", en: "Fill from documents" })}</Button>
      {open && <AutofillDialog kind={kind} current={current} onApply={(v) => { onApply(v); setOpen(false); }} onClose={() => setOpen(false)} />}
    </>
  );
}

function AutofillDialog({ kind, current, onApply, onClose }: { kind: ExtractKind; current: Record<string, unknown>; onApply: (values: Record<string, unknown>) => void; onClose: () => void }) {
  const tx = useTx();
  const loc = tx({ ko: "ko", en: "en", ja: "ja" });
  const { client } = useSession();
  const router = useRouter();
  const [url, setUrl] = React.useState("");
  const [file, setFile] = React.useState<FileRef | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [result, setResult] = React.useState<ExtractionResult | null>(null);
  const [picked, setPicked] = React.useState<Set<string>>(new Set());

  async function analyse() {
    setBusy(true); setError(""); setResult(null);
    try {
      const r = await client.call("profiles.extract", file ? { kind, file } : { kind, url: url.trim() });
      setResult(r);
      // Pre-tick fields that are empty in the form now; never pre-tick overwrites.
      setPicked(new Set(r.fields.filter((f) => isEmpty(current[f.field])).map((f) => f.field)));
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(false); }
  }
  const toggle = (f: string) => setPicked((s) => { const n = new Set(s); if (n.has(f)) n.delete(f); else n.add(f); return n; });
  const apply = () => {
    if (!result) return;
    onApply(Object.fromEntries(result.fields.filter((f) => picked.has(f.field)).map((f) => [f.field, f.value])));
  };
  const toProductForm = (p: ExtractedProduct) => {
    try { sessionStorage.setItem(PRODUCT_PREFILL_KEY, JSON.stringify(p)); } catch { /* storage unavailable: open an empty form */ }
    router.push("/app/products/new");
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl" title={tx({ ko: "자료로 자동 입력", en: "Fill from your documents" })}
        description={tx({ ko: "카탈로그·회사소개서(PDF)나 홈페이지 주소를 주시면 AI가 읽고 채울 수 있는 칸을 찾아 드립니다. 확인하고 고른 항목만 입력란에 들어가며, 저장은 직접 누르셔야 합니다.", en: "Add a catalog, company deck (PDF) or website. AI finds what it can fill in. Only the items you tick go into the form, and nothing is saved until you press Save." })}>
        {!result && (
          <div className="space-y-4">
            <Field label={tx({ ko: "PDF 또는 이미지 올리기", en: "Upload a PDF or image" })}>
              {file && <p className="mb-2 flex items-center gap-2 text-sm"><FileText className="size-4" />{file.name} <button type="button" className="text-danger" onClick={() => setFile(null)} aria-label={tx({ ko: "파일 빼기", en: "Remove file" })}>×</button></p>}
              <FileUpload kind="document" accept={UPLOAD_LIMITS.docTypes} label={tx({ ko: "파일 선택", en: "Choose file" })} onFile={(f) => { setFile(f); setUrl(""); }} />
            </Field>
            <p className="text-center text-sm text-muted-foreground">{tx({ ko: "또는", en: "or" })}</p>
            <Field label={tx({ ko: "홈페이지·제품 페이지 주소", en: "Website or product page" })} htmlFor="af-url"><Input id="af-url" placeholder="https://" value={url} disabled={!!file} onChange={(e) => setUrl(e.target.value)} /></Field>
            {error && <p role="alert" className="text-[15px] text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>{tx({ ko: "취소", en: "Cancel" })}</Button>
              <Button type="button" disabled={busy || (!file && !/^https?:\/\//.test(url.trim()))} onClick={analyse}>{busy ? tx({ ko: "읽는 중… (최대 1분)", en: "Reading… (up to a minute)" }) : tx({ ko: "분석하기", en: "Analyse" })}</Button>
            </div>
          </div>
        )}
        {result && (
          <div className="space-y-4">
            {result.notes.map((n, i) => <p key={i} className="rounded-md bg-warning-soft p-3 text-sm text-warning">{n}</p>)}
            {result.fields.length === 0
              ? <p className="text-[15px] text-muted-foreground">{tx({ ko: "자료에서 확실하게 찾은 정보가 없습니다. 직접 입력해 주세요.", en: "Nothing could be found with confidence. Fill it in manually." })}</p>
              : (
                <ul className="divide-y rounded-lg border">
                  {result.fields.map((f) => (
                    <li key={f.field} className="flex gap-3 p-3">
                      <input type="checkbox" className="mt-1 size-4" checked={picked.has(f.field)} onChange={() => toggle(f.field)} aria-label={tx(FIELD_LABELS[f.field] ?? { ko: f.field, en: f.field })} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{tx(FIELD_LABELS[f.field] ?? { ko: f.field, en: f.field })} {!isEmpty(current[f.field]) && <Badge tone="warning">{tx({ ko: "기존 값 덮어씀", en: "Replaces current value" })}</Badge>}</p>
                        <p className="mt-0.5 text-[15px]">{show(f.field, f.value, loc)}</p>
                        <p className="mt-1 text-[13px] text-muted-foreground">{f.translated ? tx({ ko: "AI 번역", en: "AI translation" }) : `${tx({ ko: "근거", en: "Source" })}: ${f.evidence}`}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            {result.unknown.length > 0 && <p className="text-sm text-muted-foreground">{tx({ ko: "자료에 없어서 비워 둔 항목", en: "Not in the source (left empty)" })}: {result.unknown.map((f) => tx(FIELD_LABELS[f] ?? { ko: f, en: f })).join(", ")}</p>}
            {result.products.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-medium">{tx({ ko: "찾은 제품(누르면 제품 등록 화면에 미리 채웁니다)", en: "Products found. Open the product form with them filled in" })}</p>
                <div className="flex flex-wrap gap-2">{result.products.map((p, i) => <Button key={i} type="button" size="sm" variant="outline" onClick={() => toProductForm(p)}>{p.name}</Button>)}</div>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setResult(null)}>{tx({ ko: "다른 자료로", en: "Try another" })}</Button>
              <Button type="button" disabled={picked.size === 0} onClick={apply} data-testid="autofill-apply">{tx({ ko: `고른 ${picked.size}개 입력란에 넣기`, en: `Put ${picked.size} into the form`, ja: `選んだ${picked.size}項目をフォームに入力` })}</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
