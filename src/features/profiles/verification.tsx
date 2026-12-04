"use client";
/** Per-item verification status (self-reported / evidence / verified / needs check / unverified) with source and date. */
import * as React from "react";
import { FileText, ShieldCheck } from "lucide-react";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Badge, Card, CardContent, CardHeader, CardTitle, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogContent } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { FileUpload, useFmt } from "@/components/shared";
import { VERIFICATION_ITEM_LABELS, VERIFICATION_STATE_LABELS } from "@/config/catalog";
import { UPLOAD_LIMITS } from "@/lib/validation/schemas";
import { GATE_ITEMS, localSource } from "@/features/verification/rules";
import type { FileRef, VerificationItem, VerificationRecord, VerificationState } from "@/types/domain";

export const VERIFICATION_ITEMS: Record<"company" | "buyer", VerificationItem[]> = {
  company: ["BUSINESS_EXISTS", "CONTACT_AFFILIATION", "OFFICIAL_WEBSITE", "SALES_CHANNELS", "DISTRIBUTION_RIGHTS"],
  buyer: ["BUSINESS_EXISTS", "CONTACT_AFFILIATION", "OFFICIAL_WEBSITE", "SALES_CHANNELS", "BRANDS_CARRIED", "DISTRIBUTION_RIGHTS", "DECISION_MAKER", "OPEN_TO_NEW_BRANDS"],
};
const TONE: Record<VerificationState, "success" | "primary" | "default" | "warning" | "outline"> = {
  VERIFIED: "success", EVIDENCE_SUBMITTED: "primary", SELF_REPORTED: "default", NEEDS_CHECK: "warning", UNVERIFIED: "outline",
};

export function VerificationBadge({ status }: { status: VerificationState }) {
  const tx = useTx();
  return <Badge tone={TONE[status]}>{tx(VERIFICATION_STATE_LABELS[status])}</Badge>;
}

/** mode: owner = can self-report / submit evidence; admin = can review; viewer = read-only. */
export function VerificationPanel({ subjectType, subjectId, mode }: { subjectType: "company" | "buyer"; subjectId: string; mode: "owner" | "admin" | "viewer" }) {
  const tx = useTx();
  const f = useFmt();
  const q = useOp("verifications.list", { subjectType, subjectId });
  const [edit, setEdit] = React.useState<VerificationItem | null>(null);
  const byItem = new Map((q.data ?? []).map((r) => [r.item, r]));
  return (
    <Card data-testid="verification-panel">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" />{tx({ ko: "확인 상태", en: "Verification" })}</CardTitle>
        <p className="text-sm text-muted-foreground">{tx({ ko: "'검증 완료'는 운영팀이 출처를 직접 확인한 항목입니다. 매출·신용도는 확인 대상이 아닙니다.", en: "'Verified' means our team checked the source. Revenue and credit are not verified." })}</p>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {VERIFICATION_ITEMS[subjectType].filter((item) => mode !== "owner" || !GATE_ITEMS.includes(item as (typeof GATE_ITEMS)[number])).map((item) => {
          const r = byItem.get(item);
          const status: VerificationState = r?.status ?? "UNVERIFIED";
          return (
            <div key={item} className="flex items-start justify-between gap-3 border-b pb-2.5 last:border-0 last:pb-0">
              <div className="min-w-0">
                <p className="text-[15px]">{tx(VERIFICATION_ITEM_LABELS[item])}</p>
                {r && (r.source || r.checkedAt) && <p className="text-[13px] text-muted-foreground">{localSource(r.source, tx({ ko: "ko", en: "en", ja: "ja" }) as "ko" | "en" | "ja")}{r.checkedAt ? ` · ${tx({ ko: "확인", en: "checked" })} ${f.d(r.checkedAt)}` : ""}</p>}
                {r?.evidence?.length ? <p className="mt-0.5 flex items-center gap-1 text-[13px] text-muted-foreground"><FileText className="size-3.5" />{r.evidence.length} {tx({ ko: "개 자료", en: "file(s)" })}</p> : null}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <VerificationBadge status={status} />
                {mode !== "viewer" && <Button type="button" size="sm" variant="ghost" onClick={() => setEdit(item)}>{mode === "admin" ? tx({ ko: "검토", en: "Review" }) : tx({ ko: "자료 제출", en: "Submit" })}</Button>}
              </div>
            </div>
          );
        })}
      </CardContent>
      {edit && <VerificationDialog subjectType={subjectType} subjectId={subjectId} item={edit} record={byItem.get(edit)} admin={mode === "admin"} onClose={() => setEdit(null)} />}
    </Card>
  );
}

function VerificationDialog({ subjectType, subjectId, item, record, admin, onClose }: { subjectType: "company" | "buyer"; subjectId: string; item: VerificationItem; record?: VerificationRecord; admin: boolean; onClose: () => void }) {
  const tx = useTx();
  const [source, setSource] = React.useState(record?.source ?? "");
  const [note, setNote] = React.useState(record?.note ?? "");
  const [files, setFiles] = React.useState<FileRef[]>([]);
  const [status, setStatus] = React.useState<VerificationState>(record?.status ?? (admin ? "VERIFIED" : "SELF_REPORTED"));
  const save = useMutate("verifications.upsert", { success: tx({ ko: "저장했습니다", en: "Saved" }), onSuccess: onClose });
  const ownerStatus: VerificationState = files.length || record?.evidence?.length ? "EVIDENCE_SUBMITTED" : "SELF_REPORTED";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={tx(VERIFICATION_ITEM_LABELS[item])} description={admin ? tx({ ko: "확인한 출처를 적고 상태를 고르세요. 확인일은 자동으로 기록됩니다.", en: "Record the source you checked and pick a status. The date is recorded automatically." }) : tx({ ko: "확인에 도움이 되는 링크나 자료를 올려 주세요. 자료는 운영팀만 봅니다(공개 범위 설정에 따름).", en: "Add a link or file that helps us check this. Files are seen by our team only (per your visibility setting)." })}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); save.mutate({ subjectType, subjectId, item, status: admin ? status : ownerStatus, source, evidence: files, note: note || undefined }); }}>
          <Field label={admin ? tx({ ko: "확인 출처", en: "Source checked" }) : tx({ ko: "설명 또는 링크", en: "Description or link" })} htmlFor="vsrc"><Input id="vsrc" value={source} onChange={(e) => setSource(e.target.value)} placeholder={admin ? tx({ ko: "예: 사업자등록 조회, 공식 홈페이지", en: "e.g. company registry, official website" }) : "https://"} /></Field>
          <Field label={tx({ ko: "자료 파일", en: "Files" })}>
            {files.map((x, i) => <p key={i} className="flex items-center gap-1 text-sm"><FileText className="size-4" />{x.name}</p>)}
            <FileUpload kind="document" accept={UPLOAD_LIMITS.docTypes} label={tx({ ko: "파일 올리기", en: "Upload file" })} onFile={(x) => setFiles((fs) => [...fs, x])} />
          </Field>
          {admin && (
            <>
              <Field label={tx({ ko: "상태", en: "Status" })} htmlFor="vst">
                <Select id="vst" value={status} onChange={(e) => setStatus(e.target.value as VerificationState)}>
                  {(Object.keys(VERIFICATION_STATE_LABELS) as VerificationState[]).map((k) => <option key={k} value={k}>{tx(VERIFICATION_STATE_LABELS[k])}</option>)}
                </Select>
              </Field>
              <Field label={tx({ ko: "내부 메모", en: "Internal note" })} htmlFor="vnote"><Textarea id="vnote" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            </>
          )}
          {!admin && <p className="text-sm text-muted-foreground">{tx({ ko: `저장하면 '${ownerStatus === "EVIDENCE_SUBMITTED" ? "증빙자료 제출" : "기업 직접 입력"}' 상태가 됩니다. '검증 완료'는 운영팀 확인 후 바뀝니다.`, en: `Saving sets '${ownerStatus === "EVIDENCE_SUBMITTED" ? "Evidence submitted" : "Self-reported"}'. 'Verified' is set by our team after review.`, ja: `保存すると「${ownerStatus === "EVIDENCE_SUBMITTED" ? "資料提出済み" : "自己申告"}」になります。「確認済み」は運営チームの確認後に変わります。` })}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>{tx({ ko: "취소", en: "Cancel" })}</Button>
            <Button type="submit" disabled={save.isPending}>{tx({ ko: "저장", en: "Save" })}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
