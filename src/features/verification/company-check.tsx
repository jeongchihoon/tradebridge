"use client";
/**
 * Owner's company check: (1) the business exists — official registry lookup from details already on the
 * registration certificate; (2) the person works there — a 6-digit code to a mailbox on the company's own domain,
 * or a document reviewed by ops when there is no company mailbox. Built for phones: numeric keypads, one-time-code autofill.
 */
import * as React from "react";
import Link from "next/link";
import { Building2, Check, FileText, Mail, RotateCw } from "lucide-react";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { FieldShell, TextField } from "@/components/ui/fields";
import { FileUpload, LoadingRows } from "@/components/shared";
import { UPLOAD_LIMITS } from "@/lib/validation/schemas";
import { cn } from "@/lib/utils";
import type { AppError } from "@/lib/errors";
import type { FileRef, VerificationRecord, VerificationState } from "@/types/domain";
import { digitsOnly, emailDomain, formatBrn, isFreeMail, isValidBrn, localSource, siteDomain, withCheckDigit, type WorkEmailProblem } from "./rules";
import { checkNumber, schemeFor } from "./schemes";

type Tx = ReturnType<typeof useTx>;
const TONE: Record<VerificationState, "success" | "primary" | "warning" | "outline" | "default"> = {
  VERIFIED: "success", EVIDENCE_SUBMITTED: "primary", NEEDS_CHECK: "warning", UNVERIFIED: "outline", SELF_REPORTED: "default",
};
export function stateLabel(tx: Tx, s: VerificationState) {
  return tx({
    VERIFIED: { ko: "확인 완료", en: "Verified", ja: "確認済み" },
    EVIDENCE_SUBMITTED: { ko: "확인 중", en: "In review", ja: "確認中" },
    NEEDS_CHECK: { ko: "다시 확인 필요", en: "Needs attention", ja: "再確認が必要" },
    UNVERIFIED: { ko: "미확인", en: "Not checked", ja: "未確認" },
    SELF_REPORTED: { ko: "직접 입력", en: "Self-reported", ja: "自己申告" },
  }[s]);
}

export function CompanyCheckCard({ onReady, className }: { onReady?: () => void; className?: string }) {
  const tx = useTx();
  const q = useOp("verification.me");
  const auto = useMutate("verification.auto", { silent: true });
  const ran = React.useRef(false);
  // Finish a check that was waiting on the registry (first open after onboarding, or after a busy registry).
  React.useEffect(() => {
    if (ran.current || !q.data) return;
    const biz = q.data.records.find((r) => r.item === "BUSINESS_EXISTS");
    const contactOpen = q.data.contact === "UNVERIFIED" || q.data.contact === "NEEDS_CHECK";
    if ((q.data.hasIdentity && (!biz || biz.status === "EVIDENCE_SUBMITTED")) || contactOpen) { ran.current = true; auto.mutate({}); }
  }, [q.data, auto]);
  const ready = q.data?.canRequest;
  React.useEffect(() => { if (ready) onReady?.(); }, [ready, onReady]);

  if (q.isLoading) return <div className={className}><LoadingRows rows={2} /></div>;
  if (!q.data) return null;
  const v = q.data;
  const rec = (item: string) => v.records.find((r) => r.item === item);
  return (
    <section className={cn("divide-y rounded-[14px] border bg-card", className)} data-testid="company-check" aria-label={tx({ ko: "회사 확인", en: "Company check", ja: "会社確認" })}>
      <Row icon={Building2} title={tx({ ko: "사업체 확인", en: "Business", ja: "事業者確認" })} state={v.business} record={rec("BUSINESS_EXISTS")} testid="check-business">
        {v.business !== "VERIFIED" && !(v.business === "EVIDENCE_SUBMITTED" && v.hasIdentity) && <IdentityForm kind={v.subjectType} />}
        {v.business === "EVIDENCE_SUBMITTED" && v.hasIdentity && <p className="text-[14px] text-muted-foreground">{tx({ ko: "운영팀이 공식 등록 정보로 확인하고 있습니다. 확인 중에도 미팅을 신청할 수 있습니다.", en: "Our team is checking the official registry. You can send requests meanwhile.", ja: "運営チームが公式情報で確認中です。確認中も申し込めます。" })}</p>}
      </Row>
      <Row icon={Mail} title={tx({ ko: "담당자 확인", en: "You work there", ja: "担当者確認" })} state={v.contact} record={rec("CONTACT_AFFILIATION")} testid="check-contact">
        {v.contact !== "VERIFIED" && v.contact !== "EVIDENCE_SUBMITTED" && <AffiliationForm website={v.website} kind={v.subjectType} subjectId={v.subjectId} mailAvailable={v.workEmailAvailable} />}
        {v.contact === "EVIDENCE_SUBMITTED" && <p className="text-[14px] text-muted-foreground">{tx({ ko: "운영팀이 회사 대표번호로 확인합니다(영업일 기준 1일 이내). 확인 중에도 미팅을 신청할 수 있습니다.", en: "We'll confirm your document with the company's main phone line within one business day. You can send requests meanwhile.", ja: "提出書類を代表電話で確認します（1営業日以内）。確認中も申し込めます。" })}</p>}
      </Row>
      <p className="px-5 py-3 text-[13px] text-muted-foreground">{tx({ ko: "번호와 메일 주소는 본인과 운영팀만 봅니다. 상대에게는 확인 결과만 보입니다.", en: "Numbers and email addresses are seen only by you and our team. Partners see the result only.", ja: "番号とメールは本人と運営チームのみ閲覧します。相手には結果のみ表示されます。" })}</p>
    </section>
  );
}

function Row({ icon: Icon, title, state, record, testid, children }: { icon: typeof Building2; title: string; state: VerificationState; record?: VerificationRecord; testid: string; children?: React.ReactNode }) {
  const tx = useTx();
  const lang = tx({ ko: "ko", en: "en", ja: "ja" }) as "ko" | "en" | "ja";
  const note = record?.source ? localSource(record.source, lang) : "";
  return (
    <div className="px-5 py-4" data-testid={testid} data-state={state}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border", state === "VERIFIED" && "border-success/40 bg-success-soft text-success")}>{state === "VERIFIED" ? <Check className="size-4" aria-hidden /> : <Icon className="size-4" aria-hidden />}</span>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold">{title}</p>
            {note && <p className="mt-0.5 text-[13px] text-muted-foreground">{note}</p>}
          </div>
        </div>
        <Badge tone={TONE[state]}>{stateLabel(tx, state)}</Badge>
      </div>
      {children && <div className="mt-4 sm:pl-11">{children}</div>}
    </div>
  );
}

// ── 1. Business ─────────────────────────────────────────────────
/** Error text for a buyer's company number, or "" when it is fine (empty counts as fine when optional). */
export function companyNumberError(tx: Tx, country: string, value: string, required = false): string {
  const r = checkNumber(country, value);
  if (r.ok) return "";
  if (r.reason === "EMPTY") return required ? tx({ ko: "번호를 입력해 주세요.", en: "Enter the number.", ja: "番号を入力してください。" }) : "";
  const sc = schemeFor(country);
  return tx({ ko: `${sc.name.ko} 형식이 아닙니다. 예: ${sc.example || "AB12345678"}`, en: `This doesn't look like a ${sc.name.en}. Example: ${sc.example || "AB12345678"}`, ja: `${sc.name.ja}の形式ではありません。例：${sc.example || "AB12345678"}` });
}

/**
 * The company number field, named the way the buyer's country names it (e.g. 法人番号, EIN, SIREN, VAT number),
 * with an example. Says when it is looked up automatically. Never shown to the other side.
 */
export function CompanyNumberField({ id, country, value, onChange, error, required, onBlur }: { id: string; country: string; value: string; onChange: (v: string) => void; error?: string; required?: boolean; onBlur?: () => void }) {
  const tx = useTx();
  const sc = schemeFor(country);
  const auto = sc.registry !== "NONE";
  const hint = [
    sc.example ? tx({ ko: `예: ${sc.example}`, en: `e.g. ${sc.example}`, ja: `例：${sc.example}` }) : tx({ ko: "나라에서 회사에 부여한 등록번호", en: "The number your country gave your company", ja: "国が会社に付与した登録番号" }),
    auto ? tx({ ko: "공식 등록부에서 바로 확인합니다", en: "checked instantly with the official register", ja: "公式の登録簿ですぐ確認します" }) : tx({ ko: "운영팀이 공식 등록부로 확인합니다(영업일 1일 이내)", en: "our team checks the official register within 1 business day", ja: "運営チームが公式の登録簿で確認します（1営業日以内）" }),
    tx({ ko: "상대에게는 보이지 않습니다", en: "never shown to partners", ja: "相手には表示されません" }),
  ].join(" · ");
  return (
    <FieldShell label={tx(sc.name)} htmlFor={id} tag={required ? "required" : "optional"} error={error} hint={hint}>
      <TextField id={id} autoComplete="off" maxLength={40} value={value} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} invalid={!!error} aria-required={required || undefined} />
    </FieldShell>
  );
}

function IdentityForm({ kind }: { kind: "company" | "buyer" }) {
  const tx = useTx();
  const { config, actor } = useSession();
  const buyerQ = useOp("buyers.get", { id: actor?.buyerId ?? "" }, { enabled: kind === "buyer" && !!actor?.buyerId });
  const country = buyerQ.data?.country ?? "";
  const current = useOp("verification.identity.get");
  const save = useMutate("verification.identity.save", { silent: true });
  const kr = kind === "company";
  const [f, setF] = React.useState({ number: "", rep: "", opened: "" });
  const [err, setErr] = React.useState<Record<string, string>>({});
  // Fill in what was saved before (adjust-state-during-render, once per loaded record).
  const [loaded, setLoaded] = React.useState<unknown>(null);
  const d = current.data;
  if (d && d !== loaded) { setLoaded(d); setF({ number: kr ? formatBrn(d.registrationNumber) : d.registrationNumber, rep: d.representativeName ?? "", opened: d.openingDate ?? "" }); }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); e.stopPropagation();
    const local: Record<string, string> = {};
    if (kr) {
      if (!isValidBrn(f.number)) local.number = tx({ ko: "10자리 번호를 다시 확인해 주세요. 사업자등록증 맨 위에 있습니다.", en: "Check the 10-digit number on the certificate.", ja: "10桁の番号を確認してください。" });
      if (!f.rep.trim()) local.rep = tx({ ko: "대표자 이름을 사업자등록증과 같게 입력해 주세요.", en: "Enter the representative's name.", ja: "代表者名を入力してください。" });
      if (!f.opened) local.opened = tx({ ko: "개업연월일을 입력해 주세요.", en: "Enter the opening date.", ja: "開業日を入力してください。" });
    } else { const m = companyNumberError(tx, country, f.number, true); if (m) local.number = m; }
    setErr(local);
    if (Object.keys(local).length) return;
    try { await save.mutateAsync({ registrationNumber: kr ? digitsOnly(f.number) : f.number.trim(), representativeName: kr ? f.rep.trim() : undefined, openingDate: kr ? f.opened : undefined }); }
    catch (x) { setErr({ number: (x as AppError).message }); }
  };
  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      {kr ? (
        <>
          <FieldShell label={tx({ ko: "사업자등록번호", en: "Business registration number", ja: "事業者登録番号" })} htmlFor="vf-number" tag="required" error={err.number} hint={tx({ ko: "사업자등록증 맨 위 10자리", en: "10 digits at the top of the certificate", ja: "登録証の10桁" })}>
            <TextField id="vf-number" inputMode="numeric" autoComplete="off" placeholder="000-00-00000" maxLength={12} value={f.number} onChange={(e) => setF({ ...f, number: formatBrn(e.target.value) })} invalid={!!err.number} />
          </FieldShell>
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldShell label={tx({ ko: "대표자명", en: "Representative", ja: "代表者名" })} htmlFor="vf-rep" tag="required" error={err.rep}>
              <TextField id="vf-rep" autoComplete="off" maxLength={60} value={f.rep} onChange={(e) => setF({ ...f, rep: e.target.value })} invalid={!!err.rep} />
            </FieldShell>
            <FieldShell label={tx({ ko: "개업연월일", en: "Opening date", ja: "開業日" })} htmlFor="vf-opened" tag="required" error={err.opened}>
              <TextField id="vf-opened" type="date" value={f.opened} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setF({ ...f, opened: e.target.value })} invalid={!!err.opened} />
            </FieldShell>
          </div>
        </>
      ) : (
        <CompanyNumberField id="vf-number" country={country} required value={f.number} onChange={(v) => setF({ ...f, number: v })} error={err.number} />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={save.isPending} data-testid="check-business-submit">{tx({ ko: "확인하기", en: "Check", ja: "確認する" })}</Button>
        {config.mode === "demo" && (
          <button type="button" className="text-[14px] font-medium underline underline-offset-2" data-testid="check-business-sample"
            onClick={() => setF(kr ? { number: formatBrn(withCheckDigit("220811234")), rep: "김대표", opened: "2019-03-02" } : { number: schemeFor(country).example || "DE123456789", rep: "", opened: "" })}>
            {tx({ ko: "체험용 정보 넣기", en: "Fill demo details", ja: "体験用の情報を入れる" })}
          </button>
        )}
      </div>
    </form>
  );
}

// ── 2. The person works there ───────────────────────────────────
const problemText = (tx: Tx, p: WorkEmailProblem | "NOT_CONFIGURED", email: string, website: string | null) => {
  const site = siteDomain(website) ?? "";
  switch (p) {
    case "FREE_MAIL": return tx({ ko: "개인 메일(Gmail, 네이버 등)로는 확인할 수 없습니다. 회사 메일을 입력하거나 아래에서 서류를 올려 주세요.", en: "Personal mailboxes (Gmail etc.) can't confirm where you work. Use your company email, or send a document below.", ja: "個人メールでは確認できません。会社ドメインのメールか、下の書類確認をご利用ください。" });
    case "NO_WEBSITE": return tx({ ko: "회사 정보에 홈페이지 주소를 먼저 입력해 주세요. 없으면 아래에서 서류를 올려 주세요.", en: "Add your company website first, or send a document below.", ja: "先に会社のウェブサイトを登録してください。" });
    case "SHARED_WEBSITE": return tx({ ko: "스마트스토어·인스타그램 주소로는 확인할 수 없습니다. 아래에서 서류를 올려 주세요.", en: "A shop or social page isn't your own domain. Use a document below instead.", ja: "ショップやSNSのURLでは確認できません。書類確認をご利用ください。" });
    case "DOMAIN_MISMATCH": return tx({ ko: `메일 주소(@${emailDomain(email) ?? ""})가 회사 홈페이지(${site})와 달라요. 홈페이지와 같은 도메인의 메일을 입력해 주세요.`, en: `The email (@${emailDomain(email) ?? ""}) doesn't match your website (${site}).`, ja: `メール（@${emailDomain(email) ?? ""}）がサイト（${site}）と一致しません。` });
    case "NOT_CONFIGURED": return tx({ ko: "지금은 메일 확인을 쓸 수 없습니다. 아래 서류 확인을 이용해 주세요.", en: "Email confirmation isn't available right now. Send a document below.", ja: "現在メール確認は使えません。書類確認をご利用ください。" });
    default: return tx({ ko: "메일 주소를 확인해 주세요.", en: "Check the email address.", ja: "メールアドレスを確認してください。" });
  }
};

function AffiliationForm({ website, kind, subjectId, mailAvailable }: { website: string | null; kind: "company" | "buyer"; subjectId: string; mailAvailable: boolean }) {
  const tx = useTx();
  const { actor, config } = useSession();
  const site = siteDomain(website);
  const login = actor?.email ?? "";
  const [email, setEmail] = React.useState(() => (login && emailDomain(login) && !isFreeMail(emailDomain(login)!) ? login : site ? `@${site}` : ""));
  const [sent, setSent] = React.useState<{ challengeId: string; sentTo: string; previewCode: string | null } | null>(null);
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState("");
  const [docMode, setDocMode] = React.useState(!mailAvailable);
  const start = useMutate("verification.workEmail.start", { silent: true });
  const confirm = useMutate("verification.workEmail.confirm", { silent: true });

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault(); e?.stopPropagation(); setError("");
    try {
      const r = await start.mutateAsync({ email: email.trim() });
      setSent(r); setCode(""); requestAnimationFrame(() => document.getElementById("vf-code")?.focus());
    } catch (x) {
      const err = x as AppError & { details?: { problem?: WorkEmailProblem } };
      setError(err.code === "NOT_CONFIGURED" ? problemText(tx, "NOT_CONFIGURED", email, website) : err.details?.problem ? problemText(tx, err.details.problem, email, website) : err.code === "RATE_LIMITED" ? tx({ ko: "코드를 너무 많이 요청했습니다. 1시간 뒤에 다시 시도해 주세요.", en: "Too many codes. Try again in an hour.", ja: "回数が多すぎます。1時間後にお試しください。" }) : err.message);
    }
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault(); e.stopPropagation(); setError("");
    if (!sent) return;
    try { await confirm.mutateAsync({ challengeId: sent.challengeId, code }); }
    catch (x) {
      const err = x as AppError & { details?: { left?: number; expired?: boolean } };
      setError(err.details?.expired ? tx({ ko: "코드 유효시간(10분)이 지났습니다. 새 코드를 받아 주세요.", en: "The code has expired (codes last 10 minutes). Get a new one.", ja: "コードの有効期限が切れました。" })
        : typeof err.details?.left === "number" ? (err.details.left > 0 ? tx({ ko: `코드가 맞지 않습니다. ${err.details.left}번 더 시도할 수 있습니다.`, en: `That code doesn't match. ${err.details.left} tries left.`, ja: `コードが違います。残り${err.details.left}回。` }) : tx({ ko: "여러 번 틀려서 이 코드는 더 쓸 수 없습니다. 새 코드를 받아 주세요.", en: "Too many wrong tries. Get a new code.", ja: "新しいコードを取得してください。" }))
        : err.message);
    }
  };

  if (docMode) return <DocumentForm kind={kind} subjectId={subjectId} onBack={mailAvailable ? () => setDocMode(false) : undefined} />;
  return (
    <div className="grid gap-3">
      {!sent ? (
        <form onSubmit={send} className="grid gap-3" noValidate>
          <FieldShell label={tx({ ko: "회사 메일", en: "Work email", ja: "会社のメール" })} htmlFor="vf-email" hint={site ? tx({ ko: `@${site} 로 끝나는 메일로 6자리 코드를 보냅니다.`, en: `We'll send a 6-digit code to an address at @${site}.`, ja: `@${site} のメールに6桁のコードを送ります。` }) : undefined} error={error}>
            <TextField id="vf-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!error} />
          </FieldShell>
          <div><Button type="submit" loading={start.isPending} data-testid="check-email-send">{tx({ ko: "코드 받기", en: "Send code", ja: "コードを受け取る" })}</Button></div>
        </form>
      ) : (
        <form onSubmit={verify} className="grid gap-3" noValidate>
          <FieldShell label={tx({ ko: "6자리 코드", en: "6-digit code", ja: "6桁のコード" })} htmlFor="vf-code" error={error}
            hint={tx({ ko: `${sent.sentTo}로 보냈습니다. 10분 안에 입력해 주세요.`, en: `Sent to ${sent.sentTo}. Enter it within 10 minutes.`, ja: `${sent.sentTo} に送信しました。10分以内に入力してください。` })}>
            <TextField id="vf-code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} value={code} onChange={(e) => setCode(digitsOnly(e.target.value).slice(0, 6))} invalid={!!error} className="tracking-[0.3em] tabular-nums" />
          </FieldShell>
          {sent.previewCode && config.mode === "demo" && (
            <p className="rounded-[10px] border border-warning/30 bg-warning-soft px-3 py-2 text-[14px] text-warning" data-testid="check-email-demo-code">
              {tx({ ko: "체험 모드라 메일 대신 여기에 코드를 표시합니다:", en: "In the trial, the code is shown here instead of being emailed:", ja: "体験モードのためコードをここに表示します：" })} <strong className="tabular-nums tracking-[0.2em]">{sent.previewCode}</strong>
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={code.length !== 6} loading={confirm.isPending} data-testid="check-email-confirm">{tx({ ko: "확인", en: "Confirm", ja: "確認" })}</Button>
            <Button type="button" variant="ghost" onClick={() => send()} disabled={start.isPending}><RotateCw className="size-4" aria-hidden />{tx({ ko: "코드 다시 받기", en: "Resend", ja: "再送信" })}</Button>
            <button type="button" className="text-[14px] underline underline-offset-2" onClick={() => { setSent(null); setError(""); }}>{tx({ ko: "메일 주소 바꾸기", en: "Change email", ja: "メールを変更" })}</button>
          </div>
        </form>
      )}
      <button type="button" className="justify-self-start text-[14px] font-medium underline underline-offset-2" onClick={() => setDocMode(true)} data-testid="check-doc-switch">
        {tx({ ko: "회사 메일이 없나요? 서류로 확인하기", en: "No company email? Use a document", ja: "会社メールがない場合は書類で確認" })}
      </button>
      {!site && <p className="text-[13px] text-muted-foreground"><Link href={kind === "company" ? "/app/company" : "/app/profile"} className="underline">{tx({ ko: "회사 홈페이지 추가하기", en: "Add your website", ja: "ウェブサイトを追加" })}</Link></p>}
    </div>
  );
}

function DocumentForm({ kind, subjectId, onBack }: { kind: "company" | "buyer"; subjectId: string; onBack?: () => void }) {
  const tx = useTx();
  const [files, setFiles] = React.useState<FileRef[]>([]);
  const save = useMutate("verifications.upsert", { silent: true });
  const [error, setError] = React.useState("");
  const submit = async () => {
    setError("");
    try { await save.mutateAsync({ subjectType: kind, subjectId, item: "CONTACT_AFFILIATION", status: "EVIDENCE_SUBMITTED", source: "Document for review", evidence: files }); }
    catch (x) { setError((x as AppError).message); }
  };
  return (
    <div className="grid gap-3" data-testid="check-doc">
      <p className="text-[14px]">{kind === "company"
        ? tx({ ko: "사업자등록증, 명함, 재직증명서 중 하나를 올려 주세요. 운영팀이 회사 대표번호로 확인합니다(영업일 기준 1일 이내).", en: "Upload a business card, employment letter or registration certificate. We'll confirm by calling the company's main line within one business day.", ja: "名刺・在職証明・登録証のいずれかをアップロードしてください。" })
        : tx({ ko: "명함, 재직증명서, 회사 서류 중 하나를 올려 주세요. 운영팀이 회사 대표번호로 확인합니다(영업일 기준 1일 이내).", en: "Upload a business card, employment letter or a company document showing your name. We'll confirm with the company's main line within one business day.", ja: "名刺・在職証明などをアップロードしてください。" })}</p>
      {files.map((f, i) => <p key={i} className="flex items-center gap-1.5 text-[14px]"><FileText className="size-4" aria-hidden />{f.name}</p>)}
      <FileUpload kind="document" accept={UPLOAD_LIMITS.docTypes} label={tx({ ko: "파일 또는 사진 올리기", en: "Upload a file or photo", ja: "ファイル・写真をアップロード" })} onFile={(f) => setFiles((x) => [...x, f])} />
      {error && <p role="alert" className="text-[14px] text-danger">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" disabled={!files.length} loading={save.isPending} onClick={submit} data-testid="check-doc-submit">{tx({ ko: "확인 요청", en: "Send for review", ja: "確認を依頼" })}</Button>
        {onBack && <button type="button" className="text-[14px] underline underline-offset-2" onClick={onBack}>{tx({ ko: "회사 메일로 확인하기", en: "Use company email instead", ja: "会社メールで確認" })}</button>}
      </div>
    </div>
  );
}
