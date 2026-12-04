"use client";
import { DemandManager } from "@/features/buyers/demand-manager";
import { VerificationPanel } from "@/features/profiles/verification";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { DemoBadge, ErrorState, LoadingRows, MatchReasons, MeetingStatusBadge, PageHeader, useFmt } from "@/components/shared";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, CHANNEL_LABELS, countryName } from "@/config/catalog";
import { MeetingRequestDialog } from "@/features/meetings/request-dialog";

const LABEL_COMPONENT = { category: { ko: "제품군", en: "Category" }, country: { ko: "국가", en: "Country" }, priceMoq: { ko: "가격·MOQ", en: "Price & MOQ" }, channel: { ko: "유통채널", en: "Channel" }, engagement: { ko: "응답·참여 이력", en: "Engagement" }, certification: { ko: "인증", en: "Certification" } } as const;

export function BuyerDetailView({ id }: { id: string }) {
  const tx = useTx();
  const f = useFmt();
  const loc = f.locale as "ko" | "en";
  const { actor } = useSession();
  const q = useOp("buyers.get", { id });
  const match = useOp("matches.detail", { buyerId: id, companyId: actor!.companyId ?? "" }, { enabled: actor?.role === "EXPORTER" });
  const meetings = useOp("meetings.list");
  if (q.isLoading) return <LoadingRows />;
  if (!q.data) return <ErrorState error={q.error} />;
  const b = q.data;
  const history = (meetings.data ?? []).filter((m) => m.buyerId === id);
  const s = b.stats;
  const weekdays = tx({ ko: "일,월,화,수,목,금,토", en: "Sun,Mon,Tue,Wed,Thu,Fri,Sat" }).split(",");
  return (
    <div>
      <PageHeader title={b.companyName} description={`${countryName(b.country, loc)} · ${BUYER_TYPE_LABELS[b.buyerType][loc]}`}
        actions={<>
          <DemoBadge show={b.isDemo} />
          {b.verificationStatus === "VERIFIED" ? <Badge tone="success"><ShieldCheck className="size-3" />{tx({ ko: "검증된 바이어", en: "Verified buyer" })}</Badge> : <Badge tone="outline">{tx({ ko: "검증 진행 전", en: "Not yet verified" })}</Badge>}
          {b.partnerStatus === "ACTIVE" && <Badge tone="primary">{tx({ ko: "협력 바이어", en: "Partner buyer" })}</Badge>}
          {actor?.role === "EXPORTER" && <MeetingRequestDialog companyId={actor.companyId!} buyerId={b.id} counterpartName={b.companyName} trigger={<Button disabled={!b.acceptingMeetings}>{tx({ ko: "미팅 요청", en: "Request meeting" })}</Button>} />}
        </>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>{tx({ ko: "기업 소개 · 소싱 조건", en: "About & sourcing" })}</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-sm">
            <p>{b.description}</p>
            <dl className="grid gap-3 sm:grid-cols-2">
              <Item k={tx({ ko: "소싱 목적", en: "Sourcing purpose" })} v={b.sourcingPurpose} />
              <Item k={tx({ ko: "유통 지역", en: "Distribution" })} v={b.distributionCountries.map((c) => countryName(c, loc)).join(", ")} />
              <Item k={tx({ ko: "유통채널", en: "Channels" })} v={b.channels.map((c) => CHANNEL_LABELS[c][loc]).join(", ")} />
              <Item k={tx({ ko: "희망 제품군", en: "Categories" })} v={[...b.preferredCategories.map((c) => CATEGORY_LABELS[c][loc]), ...(b.preferredCategoryOther ? [b.preferredCategoryOther] : [])].join(", ")} />
              <Item k={tx({ ko: "희망 공급가", en: "Target unit price" })} v={b.priceRange.min == null && b.priceRange.max == null ? tx({ ko: "비공개 또는 미정", en: "Hidden or not set" }) : `${b.priceRange.min ?? "?"} – ${b.priceRange.max ?? "?"} ${b.priceRange.currency}`} />
              <Item k="MOQ" v={`${b.moqRange.min ?? "?"} – ${b.moqRange.max ?? "?"}`} />
              <Item k={tx({ ko: "요구 인증·서류", en: "Required certifications" })} v={b.requiredCertifications.join(", ") || "-"} />
              <Item k={tx({ ko: "필수 조건", en: "Hard requirements" })} v={[...(b.mustHave.certifications ?? []), b.mustHave.maxMoq ? tx({ ko: `MOQ ${b.mustHave.maxMoq}개 이하`, en: `MOQ up to ${b.mustHave.maxMoq}`, ja: `MOQ ${b.mustHave.maxMoq}個以下` }) : "", b.mustHave.sampleRequired ? tx({ ko: "샘플 필요", en: "Samples required", ja: "サンプル必須" }) : ""].filter(Boolean).join(", ") || "-"} />
              <Item k={tx({ ko: "희망 제품 특성", en: "Preferred attributes" })} v={b.preferredAttributes.join(", ")} />
              <Item k={tx({ ko: "취급 브랜드", en: "Brands carried" })} v={b.brandsCarried.join(", ")} />
              <Item k={tx({ ko: "미팅 가능 시간", en: "Availability" })} v={`${b.availability.map((a) => `${weekdays[a.weekday]} ${a.startHour}–${a.endHour}h`).join(", ")} (${b.timezone})`} />
              <Item k={tx({ ko: "응답 기한", en: "Response window" })} v={`${b.responseDeadlineHours}h`} />
              <Item k={tx({ ko: "직접 매입", en: "Buys directly" })} v={b.purchasesDirectly == null ? tx({ ko: "답하지 않음", en: "Not stated" }) : b.purchasesDirectly ? tx({ ko: "예", en: "Yes" }) : `${tx({ ko: "아니요", en: "No" })}${b.orderingEntity ? ` – ${b.orderingEntity}` : ""}`} />
              {b.importTrackRecord && <Item k={tx({ ko: "수입 실적", en: "Import record" })} v={b.importTrackRecord} />}
            </dl>
          </CardContent>
        </Card>
        <div className="lg:col-span-2"><DemandManager buyerId={b.id} /></div>
        <div className="space-y-6 lg:col-start-3 lg:row-start-1 lg:row-span-2">
          {match.data && (
            <Card>
              <CardHeader className="flex-row items-center justify-between"><CardTitle>{tx({ ko: "우리 조건과 비교", en: "Against our conditions" })}</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {match.data.components.map((c) => (
                  <div key={c.key} className="text-xs">
                    <div className="flex justify-between"><span>{tx(LABEL_COMPONENT[c.key])}</span><span className="tabular-nums">{c.share === 0 ? tx({ ko: "정보 없음", en: "n/a" }) : `${Math.round(c.points)} / ${Math.round(c.weight)}`}</span></div>
                    <div className="mt-1 h-1.5 rounded bg-muted"><div className="h-1.5 rounded bg-primary" style={{ width: `${c.weight ? (c.points / c.weight) * 100 : 0}%` }} /></div>
                  </div>
                ))}
                <MatchReasons reasons={[...match.data.hardFailures, ...match.data.reasons]} />
              </CardContent>
            </Card>
          )}
          <VerificationPanel subjectType="buyer" subjectId={b.id} mode={actor?.role === "ADMIN" ? "admin" : "viewer"} />
          <Card>
            <CardHeader><CardTitle>{tx({ ko: "응답 · 참여 이력", en: "Response history" })}</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {s.requestsReceived === 0 ? <p className="text-muted-foreground">{tx({ ko: "아직 이력이 없는 신규 바이어입니다.", en: "New buyer. No history yet." })}</p> : (
                <>
                  <p>{tx({ ko: "받은 요청", en: "Requests received" })}: <b>{s.requestsReceived}</b> · {tx({ ko: "응답", en: "Responded" })}: <b>{s.responded}</b></p>
                  <p>{tx({ ko: "진행 미팅", en: "Meetings held" })}: <b>{s.meetingsHeld}</b> · {tx({ ko: "노쇼", en: "No-shows" })}: <b>{s.noShows}</b></p>
                </>
              )}
              <div className="border-t pt-2">
                {history.map((m) => <Link key={m.id} href={`/app/meetings/${m.id}`} className="flex items-center justify-between py-1 text-xs hover:underline"><span>{f.d(m.createdAt)}</span><MeetingStatusBadge status={m.status} /></Link>)}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return <div><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5">{v || "-"}</dd></div>;
}
