"use client";
import * as React from "react";
import { FileText, Heart, Package, Send } from "lucide-react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card, CardContent, CardHeader, CardTitle, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { DemoBadge, ErrorState, LoadingRows, PageHeader, ProductImage, useFmt } from "@/components/shared";
import { CATEGORY_LABELS, countryName } from "@/config/catalog";
import { MeetingRequestDialog } from "@/features/meetings/request-dialog";
import type { Incoterm, Product } from "@/types/domain";

export function ProductDetailView({ id }: { id: string }) {
  const tx = useTx();
  const f = useFmt();
  const loc = f.locale;
  const { actor } = useSession();
  const q = useOp("products.get", { id });
  const company = useOp("companies.get", { id: q.data?.companyId ?? "" }, { enabled: !!q.data });
  const favs = useOp("favorites.list", undefined, { enabled: actor?.role === "BUYER" });
  const fav = useMutate("favorites.toggle");
  const [img, setImg] = React.useState(0);
  if (q.isLoading) return <LoadingRows />;
  if (!q.data) return <ErrorState error={q.error} />;
  const p = q.data;
  const c = company.data;
  const isFav = favs.data?.some((x) => x.productId === p.id);
  return (
    <div>
      <PageHeader title={p.nameEn} description={loc === "ko" ? `${p.brand} · ${p.name}` : p.brand} actions={<>
        <DemoBadge show={p.isDemo} />
        {actor?.role === "BUYER" && <>
          <Button variant="outline" onClick={() => fav.mutate({ productId: p.id })} aria-pressed={isFav}><Heart className={isFav ? "fill-danger text-danger" : ""} />{isFav ? tx({ ko: "저장됨", en: "Saved" }) : tx({ ko: "관심 제품", en: "Save" })}</Button>
          <SampleDialog product={p} />
          <QuoteDialog product={p} />
          <MeetingRequestDialog companyId={p.companyId} buyerId={actor.buyerId!} counterpartName={p.brand} defaultProductIds={[p.id]} trigger={<Button>{tx({ ko: "미팅 요청", en: "Request meeting" })}</Button>} />
        </>}
      </>} />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <ProductImage src={p.images[img]?.url} alt={p.nameEn} className="aspect-[4/3] w-full rounded-lg border" />
          {p.images.length > 1 && <div className="mt-2 flex gap-2">{p.images.map((im, i) => <button key={i} type="button" onClick={() => setImg(i)} aria-label={`image ${i + 1}`}><ProductImage src={im.url} alt="" className="size-14 rounded border" /></button>)}</div>}
        </div>
        <div className="space-y-6 lg:col-span-3">
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "거래조건", en: "Trade terms" })}</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
              <Kv k={tx({ ko: "공급가", en: "Unit price" })} v={p.unitPrice != null ? f.money(p.unitPrice, p.currency) : tx({ ko: "협의 필요", en: "On request" })} />
              <Kv k="MOQ" v={tx({ ko: `${f.num(p.moq)}개`, en: `${f.num(p.moq)} units`, ja: `${f.num(p.moq)}個` })} />
              <Kv k={tx({ ko: "생산·납기", en: "Lead time" })} v={`${p.leadTimeDays} days`} />
              <Kv k={tx({ ko: "샘플", en: "Samples" })} v={p.sampleAvailable ? tx({ ko: "제공 가능", en: "Available" }) : tx({ ko: "불가", en: "Not offered" })} />
              <Kv k={tx({ ko: "소량 시험 주문", en: "Small trial orders" })} v={p.trialSupply === "AVAILABLE" ? (p.trialMinimum ? tx({ ko: `${f.num(p.trialMinimum)}개부터`, en: `From ${f.num(p.trialMinimum)} units`, ja: `${f.num(p.trialMinimum)}個から` }) : tx({ ko: "가능 · 최소 수량 확인", en: "Available · ask minimum" })) : p.trialSupply === "NEGOTIABLE" ? tx({ ko: "수량 협의", en: "Quantity negotiable" }) : p.trialSupply === "UNAVAILABLE" ? tx({ ko: "불가", en: "Unavailable" }) : tx({ ko: "확인 필요", en: "Ask supplier" })} />
              <Kv k={tx({ ko: "용량", en: "Volume" })} v={p.volume} />
              <Kv k={tx({ ko: "인코텀즈", en: "Incoterms" })} v={p.tradeTerms.incoterms.join(", ")} />
              <Kv k={tx({ ko: "결제조건", en: "Payment" })} v={p.tradeTerms.paymentTerms || "-"} />
              <Kv k={tx({ ko: "카테고리", en: "Category" })} v={tx(CATEGORY_LABELS[p.category])} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "제품 차별성 · 성분", en: "Differentiators & ingredients" })}</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>{loc !== "ko" ? p.descriptionEn || p.description : p.description}</p>
              <ul className="list-inside list-disc">{p.differentiators.map((d) => <li key={d}>{d}</li>)}</ul>
              <p><span className="text-muted-foreground">{tx({ ko: "핵심 성분", en: "Key ingredients" })}: </span>{p.keyIngredients.join(", ")}</p>
              {p.fullIngredients && <p className="text-xs text-muted-foreground">INCI: {p.fullIngredients}</p>}
              <div className="flex flex-wrap gap-1">{p.certifications.map((x) => <Badge key={x} tone="success">{x}</Badge>)}</div>
              <p className="text-xs text-muted-foreground">{tx({ ko: "희망 수출 국가", en: "Target markets" })}: {p.targetCountries.map((x) => countryName(x, loc)).join(", ")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "브랜드 정보 · 자료", en: "Brand & documents" })}</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {c && <><p className="font-medium">{c.brandName} <span className="text-xs font-normal text-muted-foreground">{c.nameEn} · {c.location} · {c.foundedYear}</span></p><p className="text-muted-foreground">{loc !== "ko" ? c.descriptionEn || c.description : c.description}</p><p className="text-xs">{tx({ ko: "보유 인증", en: "Certifications" })}: {c.certifications.join(", ")}</p></>}
              <div className="space-y-1 pt-2">
                {[...(c?.catalogFile ? [c.catalogFile] : []), ...p.documents].map((d) => <a key={d.name} href={d.url} download={d.name} className="flex items-center gap-2 text-xs text-accent hover:underline"><FileText className="size-4" />{d.name}</a>)}
                {!c?.catalogFile && p.documents.length === 0 && <p className="text-xs text-muted-foreground">{tx({ ko: "등록된 카탈로그·서류가 없습니다.", en: "No catalog or documents uploaded." })}</p>}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

const Kv = ({ k, v }: { k: string; v: string }) => <div><p className="text-xs text-muted-foreground">{k}</p><p className="mt-0.5 font-medium">{v}</p></div>;

function SampleDialog({ product }: { product: Product }) {
  const tx = useTx();
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ quantity: 10, shippingAddress: "", note: "" });
  const m = useMutate("samples.create", { success: tx({ ko: "샘플을 요청했습니다", en: "Sample requested" }), onSuccess: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" disabled={!product.sampleAvailable}><Package />{tx({ ko: "샘플 요청", en: "Request sample" })}</Button></DialogTrigger>
      <DialogContent title={tx({ ko: "샘플 요청", en: "Request samples" })} description={product.nameEn}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); m.mutate({ ...form, productId: product.id }); }}>
          <Field label={tx({ ko: "수량", en: "Quantity" })} htmlFor="sq"><Input id="sq" type="number" min={1} max={1000} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} /></Field>
          <Field label={tx({ ko: "배송 주소", en: "Shipping address" })} htmlFor="sa"><Textarea id="sa" required minLength={5} value={form.shippingAddress} onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })} /></Field>
          <Field label={tx({ ko: "메모", en: "Note" })} htmlFor="sn"><Input id="sn" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
          <div className="flex justify-end"><Button type="submit" disabled={m.isPending} data-testid="submit-sample">{tx({ ko: "요청", en: "Submit" })}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function QuoteDialog({ product }: { product: Product }) {
  const tx = useTx();
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ quantity: Math.max(product.moq, 1000), targetPrice: "" as string, currency: product.currency, incoterm: (product.tradeTerms.incoterms[0] ?? "FOB") as Incoterm, destination: "", note: "" });
  const m = useMutate("quotes.create", { success: tx({ ko: "견적을 요청했습니다", en: "Quotation requested" }), onSuccess: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" data-testid="open-quote"><Send />{tx({ ko: "견적 요청", en: "Request quote" })}</Button></DialogTrigger>
      <DialogContent title={tx({ ko: "견적 요청", en: "Request a quotation" })} description={product.nameEn}>
        <form className="grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); m.mutate({ productId: product.id, quantity: form.quantity, targetPrice: form.targetPrice ? Number(form.targetPrice) : null, currency: form.currency, incoterm: form.incoterm, destination: form.destination, note: form.note }); }}>
          <Field label={tx({ ko: "수량", en: "Quantity" })} htmlFor="qq"><Input id="qq" type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} /></Field>
          <Field label={tx({ ko: "희망 단가", en: "Target price" })} htmlFor="qp"><Input id="qp" type="number" step="0.01" value={form.targetPrice} onChange={(e) => setForm({ ...form, targetPrice: e.target.value })} /></Field>
          <Field label={tx({ ko: "인코텀즈", en: "Incoterm" })} htmlFor="qi"><Select id="qi" value={form.incoterm} onChange={(e) => setForm({ ...form, incoterm: e.target.value as Incoterm })}>{["EXW", "FOB", "CIF", "DDP", "DAP", "CFR"].map((x) => <option key={x}>{x}</option>)}</Select></Field>
          <Field label={tx({ ko: "도착지", en: "Destination" })} htmlFor="qd"><Input id="qd" required value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} placeholder="Toronto, CA" /></Field>
          <Field className="col-span-2" label={tx({ ko: "메모", en: "Note" })} htmlFor="qn"><Textarea id="qn" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
          <div className="col-span-2 flex justify-end"><Button type="submit" disabled={m.isPending} data-testid="submit-quote">{tx({ ko: "요청", en: "Submit" })}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
