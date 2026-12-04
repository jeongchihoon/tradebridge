"use client";
/** Buyer's current sourcing needs, kept apart from the company profile (status + last confirmed date). */
import * as React from "react";
import { Plus } from "lucide-react";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Badge, Card, CardContent, CardHeader, CardTitle, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogContent } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { ChipSelect, EmptyState, QueryState, TagInput, useFmt, useNow } from "@/components/shared";
import { CATEGORY_LABELS, CHANNEL_LABELS, COUNTRIES, PURCHASE_TIMING_LABELS, countryName, label } from "@/config/catalog";
import { STALE_DEMAND_DAYS } from "@/features/matching/engine";
import type { BuyerDemand, Channel, ProductCategory, PurchaseTiming } from "@/types/domain";
import type { BuyerDemandInput } from "@/lib/validation/schemas";

const STATUS_LABEL = { ACTIVE: { ko: "찾는 중", en: "Active" }, PAUSED: { ko: "잠시 멈춤", en: "Paused" }, CLOSED: { ko: "종료", en: "Closed" } } as const;
const blank = (): BuyerDemandInput => ({ title: "", categories: [], countries: [], channels: [], priceRange: { min: null, max: null, currency: "USD" }, quantity: { min: null, max: null }, quantityUndecided: true, orderPurpose: "STANDARD", trialQuantityLimit: null, timing: null, requiredCertifications: [], notes: "", status: "ACTIVE" });

export function DemandManager({ buyerId, editable }: { buyerId: string; editable?: boolean }) {
  const tx = useTx();
  const q = useOp("demands.list", { buyerId });
  const [editing, setEditing] = React.useState<BuyerDemand | "new" | null>(null);
  const visible = (q.data ?? []).filter((d) => editable || d.status === "ACTIVE");
  return (
    <Card data-testid="demand-manager">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>{tx({ ko: "현재 구매 수요", en: "Current sourcing needs" })}</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">{editable
            ? tx({ ko: "지금 찾는 제품을 적어 두면 그 조건으로 브랜드가 추천됩니다. 3개월마다 '아직 찾는 중'을 눌러 주세요.", en: "Brands are matched to what you list here. Press 'Still looking' every 3 months." })
            : tx({ ko: "바이어가 지금 찾고 있다고 등록한 제품입니다.", en: "What this buyer says they are sourcing now." })}</p>
        </div>
        {editable && <Button type="button" size="sm" onClick={() => setEditing("new")}><Plus />{tx({ ko: "수요 추가", en: "Add need" })}</Button>}
      </CardHeader>
      <CardContent className="space-y-3">
        <QueryState q={{ ...q, data: visible }} empty={<EmptyState title={tx({ ko: "등록된 구매 수요가 없습니다", en: "No sourcing needs listed" })} description={editable ? tx({ ko: "없어도 추천은 되지만, 등록하면 훨씬 잘 맞는 브랜드를 찾을 수 있습니다.", en: "Matching still works without it, but adding one makes matches much better." }) : undefined} />}>
          {(rows) => rows.map((d) => <DemandRow key={d.id} d={d} editable={editable} onEdit={() => setEditing(d)} />)}
        </QueryState>
      </CardContent>
      {editable && editing && <DemandDialog buyerId={buyerId} demand={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function DemandRow({ d, editable, onEdit }: { d: BuyerDemand; editable?: boolean; onEdit: () => void }) {
  const tx = useTx();
  const f = useFmt();
  const loc = f.locale;
  const update = useMutate("demands.update");
  const now = useNow(60_000);
  const days = Math.floor((now - new Date(d.lastConfirmedAt).getTime()) / 86_400_000);
  const stale = d.status === "ACTIVE" && days > STALE_DEMAND_DAYS;
  const price = d.priceRange.min != null || d.priceRange.max != null ? `${d.priceRange.min ?? "…"}–${d.priceRange.max ?? "…"} ${d.priceRange.currency}` : tx({ ko: "미정·비공개", en: "Not set / hidden" });
  const qty = d.quantityUndecided || (d.quantity.min == null && d.quantity.max == null) ? tx({ ko: "미정", en: "Not decided" }) : `${d.quantity.min ?? "…"}–${d.quantity.max ?? "…"}`;
  return (
    <div className="rounded-lg border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[15px] font-semibold">{d.title}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {d.categories.map((c) => label(CATEGORY_LABELS[c], loc)).join(", ") || tx({ ko: "제품군 무관", en: "Any category" })} · {d.countries.length ? d.countries.map((c) => countryName(c, loc)).join(", ") : tx({ ko: "판매 국가 전체", en: "All markets" })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {stale && <Badge tone="warning">{tx({ ko: "재확인 필요", en: "Re-confirm" })}</Badge>}
          <Badge tone={d.status === "ACTIVE" ? "success" : "outline"}>{tx(STATUS_LABEL[d.status])}</Badge>
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
        <div><dt className="text-muted-foreground">{tx({ ko: "희망 단가", en: "Target price" })}</dt><dd>{price}</dd></div>
        <div><dt className="text-muted-foreground">{tx({ ko: "예상 수량", en: "Quantity" })}</dt><dd>{qty}</dd></div>
        <div><dt className="text-muted-foreground">{tx({ ko: "구매 목적", en: "Purpose" })}</dt><dd>{d.orderPurpose === "SAMPLE" ? tx({ ko: "샘플", en: "Sample" }) : d.orderPurpose === "TRIAL" ? tx({ ko: "소량 시험 주문", en: "Small trial order" }) : tx({ ko: "일반 주문", en: "Regular order" })}{d.orderPurpose === "TRIAL" && d.trialQuantityLimit ? ` · ${tx({ ko: `최대 ${d.trialQuantityLimit}개`, en: `Max ${d.trialQuantityLimit}`, ja: `上限${d.trialQuantityLimit}個` })}` : ""}</dd></div>
        <div><dt className="text-muted-foreground">{tx({ ko: "구매 시기", en: "Timing" })}</dt><dd>{d.timing ? tx(PURCHASE_TIMING_LABELS[d.timing]) : tx({ ko: "미정", en: "Not decided" })}</dd></div>
        <div><dt className="text-muted-foreground">{tx({ ko: "마지막 확인", en: "Last confirmed" })}</dt><dd>{f.d(d.lastConfirmedAt)}</dd></div>
      </dl>
      {d.notes && <p className="mt-2 text-sm text-foreground/80">{d.notes}</p>}
      {editable && (
        <div className="mt-3 flex flex-wrap gap-2">
          {d.status === "ACTIVE" && <Button type="button" size="sm" variant="outline" disabled={update.isPending} onClick={() => update.mutate({ id: d.id, reconfirm: true })}>{tx({ ko: "아직 찾는 중", en: "Still looking" })}</Button>}
          <Button type="button" size="sm" variant="ghost" onClick={onEdit}>{tx({ ko: "수정", en: "Edit" })}</Button>
          {d.status !== "CLOSED"
            ? <Button type="button" size="sm" variant="ghost" onClick={() => update.mutate({ id: d.id, status: "CLOSED" })}>{tx({ ko: "종료", en: "Close" })}</Button>
            : <Button type="button" size="sm" variant="ghost" onClick={() => update.mutate({ id: d.id, status: "ACTIVE" })}>{tx({ ko: "다시 찾기", en: "Reopen" })}</Button>}
        </div>
      )}
    </div>
  );
}

const num = (v: string) => (v.trim() === "" ? null : Number(v));

function DemandDialog({ buyerId, demand, onClose }: { buyerId: string; demand: BuyerDemand | null; onClose: () => void }) {
  const tx = useTx();
  const loc = tx({ ko: "ko", en: "en", ja: "ja" });
  const [v, setV] = React.useState<BuyerDemandInput>(() => demand ? { title: demand.title, categories: demand.categories, countries: demand.countries, channels: demand.channels, priceRange: demand.priceRange, quantity: demand.quantity, quantityUndecided: demand.quantityUndecided, orderPurpose: demand.orderPurpose ?? "STANDARD", trialQuantityLimit: demand.trialQuantityLimit ?? null, timing: demand.timing, requiredCertifications: demand.requiredCertifications, notes: demand.notes, status: demand.status } : blank());
  const create = useMutate("demands.create", { success: tx({ ko: "구매 수요를 등록했습니다", en: "Sourcing need added" }), onSuccess: onClose });
  const update = useMutate("demands.update", { success: tx({ ko: "저장했습니다", en: "Saved" }), onSuccess: onClose });
  const set = <K extends keyof BuyerDemandInput>(k: K, val: BuyerDemandInput[K]) => setV((x) => ({ ...x, [k]: val }));
  const countryOpts = Object.entries(COUNTRIES).map(([value, l]) => ({ value, label: label(l, loc) }));
  const submit = (e: React.FormEvent) => { e.preventDefault(); e.stopPropagation(); const payload = { ...v, trialQuantityLimit: v.orderPurpose === "TRIAL" ? v.trialQuantityLimit : null }; if (demand) update.mutate({ id: demand.id, ...payload }); else create.mutate({ buyerId, ...payload }); };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl" title={demand ? tx({ ko: "구매 수요 수정", en: "Edit sourcing need" }) : tx({ ko: "구매 수요 추가", en: "Add sourcing need" })} description={tx({ ko: "모르는 항목은 비워 두세요. '미정'으로 처리됩니다.", en: "Leave anything you don't know empty — it counts as 'not decided'." })}>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2" label={tx({ ko: "한 줄 설명", en: "One-line summary" })} htmlFor="dt"><Input id="dt" required value={v.title} placeholder={tx({ ko: "예: 드럭스토어용 진정 크림", en: "e.g. Soothing creams for drugstores" })} onChange={(e) => set("title", e.target.value)} /></Field>
          <Field className="sm:col-span-2" label={tx({ ko: "현재 구매 목적", en: "Current purchase purpose" })} htmlFor="dpurpose"><Select id="dpurpose" value={v.orderPurpose ?? "STANDARD"} onChange={(e) => set("orderPurpose", e.target.value as BuyerDemandInput["orderPurpose"])}><option value="SAMPLE">{tx({ ko: "샘플 확인", en: "Sample evaluation" })}</option><option value="TRIAL">{tx({ ko: "소량 시험 판매 주문", en: "Small trial order" })}</option><option value="STANDARD">{tx({ ko: "일반 주문", en: "Regular order" })}</option></Select></Field>
          <Field className="sm:col-span-2" label={tx({ ko: "제품군", en: "Categories" })}><ChipSelect label="dcat" value={v.categories} onChange={(x) => set("categories", x)} options={(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((k) => ({ value: k, label: label(CATEGORY_LABELS[k], loc) }))} /></Field>
          <Field className="sm:col-span-2" label={tx({ ko: "판매할 나라 (비우면 전체)", en: "Markets (empty = all)" })}><ChipSelect label="dctry" value={v.countries} onChange={(x) => set("countries", x)} options={countryOpts} /></Field>
          <Field className="sm:col-span-2" label={tx({ ko: "유통채널", en: "Channels" })}><ChipSelect label="dch" value={v.channels} onChange={(x) => set("channels", x)} options={(Object.keys(CHANNEL_LABELS) as Channel[]).map((k) => ({ value: k, label: label(CHANNEL_LABELS[k], loc) }))} /></Field>
          <Field label={tx({ ko: "희망 최저 단가 (USD)", en: "Min unit price (USD)" })} htmlFor="dpmin"><Input id="dpmin" type="number" step="0.01" value={v.priceRange.min ?? ""} onChange={(e) => set("priceRange", { ...v.priceRange, min: num(e.target.value) })} /></Field>
          <Field label={tx({ ko: "희망 최고 단가 (USD)", en: "Max unit price (USD)" })} htmlFor="dpmax"><Input id="dpmax" type="number" step="0.01" value={v.priceRange.max ?? ""} onChange={(e) => set("priceRange", { ...v.priceRange, max: num(e.target.value) })} /></Field>
          <Field label={tx({ ko: "예상 수량", en: "Expected quantity" })} htmlFor="dqu">
            <Select id="dqu" value={v.quantityUndecided ? "undecided" : "set"} onChange={(e) => set("quantityUndecided", e.target.value === "undecided")}>
              <option value="undecided">{tx({ ko: "미정", en: "Not decided" })}</option>
              <option value="set">{tx({ ko: "범위로 입력", en: "Enter a range" })}</option>
            </Select>
          </Field>
          {!v.quantityUndecided ? (
            <div className="grid grid-cols-2 gap-2">
              <Field label={tx({ ko: "최소", en: "Min" })} htmlFor="dqmin"><Input id="dqmin" type="number" value={v.quantity.min ?? ""} onChange={(e) => set("quantity", { ...v.quantity, min: num(e.target.value) })} /></Field>
              <Field label={tx({ ko: "최대", en: "Max" })} htmlFor="dqmax"><Input id="dqmax" type="number" value={v.quantity.max ?? ""} onChange={(e) => set("quantity", { ...v.quantity, max: num(e.target.value) })} /></Field>
            </div>
          ) : <div />}
          {v.orderPurpose === "TRIAL" && <Field className="sm:col-span-2" label={tx({ ko: "시험 주문 절대 상한 (선택)", en: "Absolute trial order limit (optional)" })} htmlFor="dtrialcap" hint={tx({ ko: "이 수량을 넘기면 구매할 수 없을 때만 입력하세요. 희망 수량보다 공급 최소 수량이 많아도 협의 가능하면 추천에 남습니다.", en: "Only enter a limit you cannot exceed. A supplier above your preferred amount can still appear for negotiation." })}><Input id="dtrialcap" type="number" min={1} value={v.trialQuantityLimit ?? ""} onChange={(e) => set("trialQuantityLimit", num(e.target.value))} /></Field>}
          <Field label={tx({ ko: "구매 시기", en: "Timing" })} htmlFor="dtm">
            <Select id="dtm" value={v.timing ?? ""} onChange={(e) => set("timing", (e.target.value || null) as PurchaseTiming | null)}>
              <option value="">{tx({ ko: "미정", en: "Not decided" })}</option>
              {(Object.keys(PURCHASE_TIMING_LABELS) as PurchaseTiming[]).filter((k) => k !== "UNDECIDED").map((k) => <option key={k} value={k}>{tx(PURCHASE_TIMING_LABELS[k])}</option>)}
            </Select>
          </Field>
          <Field label={tx({ ko: "꼭 필요한 인증", en: "Required certifications" })}><TagInput value={v.requiredCertifications} onChange={(x) => set("requiredCertifications", x)} /></Field>
          <Field className="sm:col-span-2" label={tx({ ko: "메모", en: "Notes" })} htmlFor="dn"><Textarea id="dn" rows={2} value={v.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="ghost" onClick={onClose}>{tx({ ko: "취소", en: "Cancel" })}</Button>
            <Button type="submit" disabled={create.isPending || update.isPending || !v.title.trim()}>{tx({ ko: "저장", en: "Save" })}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
