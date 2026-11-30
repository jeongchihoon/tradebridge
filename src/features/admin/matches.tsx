"use client";
import * as React from "react";
import Link from "next/link";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Badge, Card, CardContent, CardHeader, CardTitle, Field, Select, Table, Td, Textarea, Th } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { MatchReasons, PageHeader, ScorePill, useFmt } from "@/components/shared";

export function AdminMatchesView() {
  const tx = useTx();
  const f = useFmt();
  const companies = useOp("companies.list");
  const buyers = useOp("buyers.list");
  const matches = useOp("matches.list");
  const [companyId, setCompanyId] = React.useState("");
  const [buyerId, setBuyerId] = React.useState("");
  const [productId, setProductId] = React.useState("");
  const [note, setNote] = React.useState("");
  const products = useOp("products.list", { companyId }, { enabled: !!companyId });
  const preview = useOp("matches.detail", { companyId, buyerId, productId: productId || undefined }, { enabled: !!companyId && !!buyerId });
  const recs = useOp("matches.buyers", { companyId }, { enabled: !!companyId });
  const create = useMutate("matches.create", { success: tx({ ko: "추천 연결을 생성하고 양측에 알렸습니다", en: "Introduction created and both sides notified" }), onSuccess: () => setNote("") });
  const cName = (id: string) => companies.data?.find((c) => c.id === id)?.brandName ?? id.slice(0, 6);
  const bName = (id: string) => buyers.data?.find((b) => b.id === id)?.companyName ?? id.slice(0, 6);
  return (
    <div>
      <PageHeader title={tx({ ko: "관리자 주도 추천 연결", en: "Admin-led introductions" })} description={tx({ ko: "강제 매칭이 아닙니다. 추천을 보내면 양측이 미팅 요청 여부를 직접 결정합니다.", en: "Not a forced match: both sides receive a suggestion and decide whether to meet." })} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle>{tx({ ko: "새 추천 연결", en: "New introduction" })}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Field label={tx({ ko: "수출기업", en: "Exporter" })} htmlFor="mc"><Select id="mc" value={companyId} onChange={(e) => { setCompanyId(e.target.value); setProductId(""); }}><option value="">-</option>{(companies.data ?? []).filter((c) => c.approvalStatus === "APPROVED").map((c) => <option key={c.id} value={c.id}>{c.brandName}</option>)}</Select></Field>
            <Field label={tx({ ko: "제품 (선택)", en: "Product (optional)" })} htmlFor="mp"><Select id="mp" value={productId} onChange={(e) => setProductId(e.target.value)}><option value="">{tx({ ko: "전체 제품 중 최적", en: "Best across products" })}</option>{(products.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.nameEn}</option>)}</Select></Field>
            <Field label={tx({ ko: "바이어", en: "Buyer" })} htmlFor="mb"><Select id="mb" value={buyerId} onChange={(e) => setBuyerId(e.target.value)}><option value="">-</option>{(buyers.data ?? []).filter((b) => b.approvalStatus === "APPROVED").map((b) => <option key={b.id} value={b.id}>{b.companyName}</option>)}</Select></Field>
            {preview.data && <div className="rounded-md border p-2"><div className="mb-2 flex justify-end"><ScorePill score={preview.data.score} eligible={preview.data.eligible} coverage={preview.data.coverage} /></div><MatchReasons reasons={[...preview.data.hardFailures, ...preview.data.reasons]} /></div>}
            <Field label={tx({ ko: "운영 메모", en: "Note" })} htmlFor="mn"><Textarea id="mn" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <Button className="w-full" disabled={!companyId || !buyerId || create.isPending} onClick={() => create.mutate({ companyId, buyerId, productId: productId || null, note })}>{tx({ ko: "추천 보내기", en: "Send introduction" })}</Button>
          </CardContent>
        </Card>
        <div className="space-y-6 lg:col-span-2">
          {companyId && (
            <Card>
              <CardHeader><CardTitle>{tx({ ko: `${cName(companyId)} 알고리즘 추천 상위`, en: `Top algorithmic matches for ${cName(companyId)}` })}</CardTitle></CardHeader>
              <Table><tbody>{(recs.data ?? []).slice(0, 8).map((r) => (
                <tr key={r.buyerId}><Td><button type="button" className="font-medium hover:underline" onClick={() => setBuyerId(r.buyerId)}>{bName(r.buyerId)}</button></Td><Td><MatchReasons reasons={r.reasons.filter((x) => x.kind === "match")} limit={2} /></Td><Td><ScorePill score={r.score} eligible={r.eligible} /></Td></tr>
              ))}</tbody></Table>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "추천 연결 이력", en: "Introductions" })}</CardTitle></CardHeader>
            <Table>
              <thead><tr><Th>{tx({ ko: "기업", en: "Exporter" })}</Th><Th>{tx({ ko: "바이어", en: "Buyer" })}</Th><Th>{tx({ ko: "점수", en: "Score" })}</Th><Th>{tx({ ko: "메모", en: "Note" })}</Th><Th>{tx({ ko: "일시", en: "When" })}</Th></tr></thead>
              <tbody>{(matches.data ?? []).map((m) => <tr key={m.id}><Td>{cName(m.companyId)}</Td><Td><Link className="hover:underline" href={`/app/buyers/${m.buyerId}`}>{bName(m.buyerId)}</Link></Td><Td><Badge tone="primary">{m.score}</Badge></Td><Td className="text-xs">{m.note}</Td><Td className="text-xs">{f.d(m.createdAt)}</Td></tr>)}</tbody>
            </Table>
          </Card>
        </div>
      </div>
    </div>
  );
}
