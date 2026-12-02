"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { Input, Label } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { LP_COUNTRIES, LP_EXPORT_STATUS, LP_PRIVACY_VERSION } from "@/config/landing";
import { lpApplicationFields } from "@/lib/validation/landing";
import { pixelLead } from "./meta-pixel";
import { landingContext, trackLanding } from "./tracking";

type FieldName = "companyName" | "contactName" | "jobTitle" | "workEmail" | "exportStatus" | "targetCountries" | "privacyConsent";
const ORDER: FieldName[] = ["companyName", "contactName", "jobTitle", "workEmail", "exportStatus", "targetCountries", "privacyConsent"];

interface Values { companyName: string; contactName: string; jobTitle: string; workEmail: string; exportStatus: string; targetCountries: string[]; privacyConsent: boolean }
const EMPTY: Values = { companyName: "", contactName: "", jobTitle: "", workEmail: "", exportStatus: "", targetCountries: [], privacyConsent: false };

type Status = { kind: "idle" } | { kind: "sending" } | { kind: "done"; duplicate: boolean; email: string } | { kind: "error"; message: string };

const inputCls = "h-12 rounded-xl border-lp-line bg-white px-4 text-[16px] text-lp-ink placeholder:text-[#9a9faa] focus-visible:border-lp-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-navy/15 aria-invalid:border-[#b4402f]";

export function ApplyForm({ contactEmail }: { contactEmail: string }) {
  const [v, setV] = React.useState<Values>(EMPTY);
  const [errors, setErrors] = React.useState<Partial<Record<FieldName, string>>>({});
  const [status, setStatus] = React.useState<Status>({ kind: "idle" });
  const started = React.useRef(false);
  const shownAt = React.useRef(0);
  const formRef = React.useRef<HTMLFormElement>(null);
  const honeypot = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => { shownAt.current = clockMs(); }, []);

  const markStarted = () => {
    if (started.current) return;
    started.current = true;
    trackLanding("form_start");
  };
  const set = <K extends keyof Values>(k: K, value: Values[K]) => {
    setV((p) => ({ ...p, [k]: value }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const toggleCountry = (code: string) => {
    markStarted();
    const has = v.targetCountries.includes(code);
    let next = has ? v.targetCountries.filter((c) => c !== code) : [...v.targetCountries, code];
    // "Not decided yet" excludes concrete countries and vice versa.
    if (!has) next = code === "UNDECIDED" ? ["UNDECIDED"] : next.filter((c) => c !== "UNDECIDED");
    set("targetCountries", next);
  };

  const focusFirst = (errs: Partial<Record<FieldName, string>>) => {
    const first = ORDER.find((f) => errs[f]);
    if (!first) return;
    const el = formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (status.kind === "sending") return;
    markStarted();
    const parsed = lpApplicationFields.safeParse(v);
    if (!parsed.success) {
      const errs: Partial<Record<FieldName, string>> = {};
      for (const i of parsed.error.issues) { const k = i.path[0] as FieldName; if (!errs[k]) errs[k] = i.message; }
      setErrors(errs);
      focusFirst(errs);
      trackLanding("form_error");
      return;
    }
    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/landing/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...landingContext(), fields: v, privacyVersion: LP_PRIVACY_VERSION,
          website: honeypot.current?.value ?? "", elapsedMs: elapsedSince(shownAt.current),
        }),
      });
      const body = await res.json().catch(() => null) as { ok?: boolean; id?: string; duplicate?: boolean; error?: { code?: string; details?: { fields?: Partial<Record<FieldName, string>> } } } | null;
      if (res.ok && body?.ok && body.id) {
        pixelLead(body.id);
        setStatus({ kind: "done", duplicate: !!body.duplicate, email: parsed.data.workEmail });
        requestAnimationFrame(() => document.getElementById("apply-result")?.focus());
        return;
      }
      if (body?.error?.code === "VALIDATION" && body.error.details?.fields && Object.keys(body.error.details.fields).length) {
        setErrors(body.error.details.fields);
        focusFirst(body.error.details.fields);
        trackLanding("form_error");
        setStatus({ kind: "idle" });
        return;
      }
      trackLanding("form_error");
      setStatus({ kind: "error", message: res.status === 429 ? "요청이 많아 잠시 처리하지 못했습니다. 1~2분 뒤에 다시 신청해 주세요." : unavailable(contactEmail) });
    } catch {
      trackLanding("form_error");
      setStatus({ kind: "error", message: "인터넷 연결이 불안정해 신청을 보내지 못했습니다. 연결을 확인한 뒤 다시 눌러 주세요. 입력한 내용은 그대로 남아 있습니다." });
    }
  }

  if (status.kind === "done") {
    return (
      <div id="apply-result" tabIndex={-1} role="status" className="flex flex-col items-start gap-5 py-4 outline-none" data-testid="lp-apply-success">
        <span className="flex size-12 items-center justify-center rounded-full bg-lp-navy text-lp-gold-soft"><Check className="size-6" aria-hidden /></span>
        <div>
          <h3 className="font-lp-serif text-[26px] font-semibold leading-snug text-lp-navy">
            {status.duplicate ? "이미 접수된 신청이 있습니다" : "사전 이용 신청이 접수되었습니다"}
          </h3>
          <p className="mt-3 text-[16px] leading-relaxed text-lp-mute">
            {status.duplicate
              ? "같은 기업 또는 이메일로 접수된 신청이 있어 함께 확인하겠습니다. 새로 남기신 내용도 반영됩니다."
              : <>정식 출시 일정과 이용 조건이 정해지면 <span className="font-medium text-lp-ink">{status.email}</span>으로 가장 먼저 안내드리겠습니다.</>}
          </p>
        </div>
        <ul className="w-full space-y-2.5 border-t border-lp-line pt-5 text-[15px] text-lp-ink">
          <li className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-lp-gold" aria-hidden />별도로 하실 일은 없습니다.</li>
          <li className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-lp-gold" aria-hidden />신청만으로 비용이나 이용 의무가 생기지 않습니다.</li>
          <li className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-lp-gold" aria-hidden />신청 정보 삭제를 원하시면 언제든 {contactEmail ? <a className="font-medium text-lp-gold-ink underline underline-offset-4" href={`mailto:${contactEmail}`}>{contactEmail}</a> : "문의처"}로 알려 주세요.</li>
        </ul>
      </div>
    );
  }

  const err = (k: FieldName) => errors[k];
  const describedBy = (k: FieldName) => (errors[k] ? `${k}-error` : undefined);

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate onFocus={markStarted} className="space-y-6" data-testid="lp-apply-form" aria-describedby="apply-time">
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="companyName" label="기업명" autoComplete="organization" placeholder="회사 이름" value={v.companyName} onChange={(x) => set("companyName", x)} error={err("companyName")} describedBy={describedBy("companyName")} className="sm:col-span-2" />
        <TextField name="contactName" label="담당자명" autoComplete="name" placeholder="이름" value={v.contactName} onChange={(x) => set("contactName", x)} error={err("contactName")} describedBy={describedBy("contactName")} />
        <TextField name="jobTitle" label="담당 직책" autoComplete="organization-title" placeholder="예: 대표, 해외영업 팀장" value={v.jobTitle} onChange={(x) => set("jobTitle", x)} error={err("jobTitle")} describedBy={describedBy("jobTitle")} />
        <TextField name="workEmail" label="업무용 이메일" type="email" inputMode="email" autoComplete="email" placeholder="name@company.com" value={v.workEmail} onChange={(x) => set("workEmail", x)} error={err("workEmail")} describedBy={describedBy("workEmail")} className="sm:col-span-2" />
      </div>

      <fieldset aria-describedby={describedBy("exportStatus")}>
        <legend className="mb-2.5 text-[15px] font-semibold text-lp-ink">현재 화장품 수출 여부</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {LP_EXPORT_STATUS.map((o, i) => (
            <label key={o.value} className="relative">
              <input
                type="radio" name="exportStatus" value={o.value} checked={v.exportStatus === o.value}
                onChange={() => set("exportStatus", o.value)} className="peer sr-only"
                data-field={i === 0 ? "exportStatus" : undefined}
              />
              <span className="flex min-h-12 cursor-pointer items-center rounded-xl border border-lp-line bg-white px-4 py-3 text-[15px] leading-snug text-lp-ink transition-colors hover:border-lp-gold peer-checked:border-lp-navy peer-checked:bg-lp-navy peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-lp-navy/30 peer-focus-visible:ring-offset-2">
                {o.label}
              </span>
            </label>
          ))}
        </div>
        <FieldError name="exportStatus" error={err("exportStatus")} />
      </fieldset>

      <fieldset aria-describedby={describedBy("targetCountries")}>
        <legend className="mb-1 text-[15px] font-semibold text-lp-ink">희망 수출 국가</legend>
        <p className="mb-3 text-[14px] text-lp-mute">여러 곳을 고를 수 있습니다.</p>
        <div className="flex flex-wrap gap-2">
          {LP_COUNTRIES.map((c, i) => {
            const on = v.targetCountries.includes(c.code);
            return (
              <label key={c.code} className="relative">
                <input type="checkbox" checked={on} onChange={() => toggleCountry(c.code)} className="peer sr-only" data-field={i === 0 ? "targetCountries" : undefined} />
                <span className={cn(
                  "inline-flex h-10 cursor-pointer select-none items-center gap-1.5 rounded-full border px-4 text-[15px] transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-lp-navy/30 peer-focus-visible:ring-offset-2",
                  on ? "border-lp-navy bg-lp-navy text-white" : "border-lp-line bg-white text-lp-ink hover:border-lp-gold",
                )}>
                  {on && <Check className="size-3.5" aria-hidden />}{c.label}
                </span>
              </label>
            );
          })}
        </div>
        <FieldError name="targetCountries" error={err("targetCountries")} />
      </fieldset>

      <div className="rounded-2xl border border-lp-line bg-lp-ivory/60 p-4 sm:p-5">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox" checked={v.privacyConsent} onChange={(e) => set("privacyConsent", e.target.checked)} data-field="privacyConsent"
            aria-invalid={!!err("privacyConsent") || undefined} aria-describedby={["privacy-summary", describedBy("privacyConsent")].filter(Boolean).join(" ")}
            className="mt-0.5 size-5 shrink-0 cursor-pointer accent-[#0e1b2f]"
          />
          <span className="text-[15px] font-medium leading-snug text-lp-ink">[필수] 개인정보 수집·이용에 동의합니다.</span>
        </label>
        <details className="group mt-3 pl-8">
          <summary className="cursor-pointer list-none text-[14px] font-medium text-lp-gold-ink underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">수집 항목과 보유 기간 보기</span><span className="hidden group-open:inline">접기</span>
          </summary>
          <PrivacySummary />
        </details>
        <FieldError name="privacyConsent" error={err("privacyConsent")} className="pl-8" />
      </div>

      {/* Left empty by people; filled by form bots. Not focusable, hidden from assistive tech. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>웹사이트<input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label>
      </div>

      {status.kind === "error" && (
        <p role="alert" className="rounded-xl border border-[#e9c3bb] bg-[#fbefec] px-4 py-3 text-[15px] leading-relaxed text-[#8a2f22]" data-testid="lp-apply-error">{status.message}</p>
      )}

      <div className="space-y-3">
        <button
          type="submit" disabled={status.kind === "sending"}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-lp-navy text-[17px] font-semibold text-white transition-colors hover:bg-lp-navy-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-gold focus-visible:ring-offset-2 disabled:opacity-70"
        >
          {status.kind === "sending" ? <><Loader2 className="size-5 animate-spin" aria-hidden />접수하는 중…</> : <>사전 이용 신청하기<ArrowRight className="size-5" aria-hidden /></>}
        </button>
        <p className="text-center text-[13px] text-lp-mute">
          신청은 무료이며 이용 의무가 없습니다 · <Link href="/buyer-meeting/privacy" className="underline underline-offset-4 hover:text-lp-ink">개인정보처리방침</Link>
        </p>
      </div>
    </form>
  );
}

const clockMs = () => Date.now();
const elapsedSince = (t: number) => Math.max(0, clockMs() - t);

function unavailable(contactEmail: string) {
  return `일시적인 문제로 신청이 저장되지 않았습니다. 잠시 후 다시 시도해 주세요.${contactEmail ? ` 계속 안 되면 ${contactEmail}로 알려 주세요.` : ""} 입력한 내용은 그대로 남아 있습니다.`;
}

function FieldError({ name, error, className }: { name: string; error?: string; className?: string }) {
  if (!error) return null;
  return <p id={`${name}-error`} className={cn("mt-2 text-[14px] text-[#a1382a]", className)}>{error}</p>;
}

function TextField({ name, label, value, onChange, error, describedBy, className, ...rest }: {
  name: FieldName; label: string; value: string; onChange: (v: string) => void; error?: string; describedBy?: string; className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "name">) {
  const id = `lp-${name}`;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id} className="text-[15px] font-semibold text-lp-ink">{label}</Label>
      <Input
        id={id} name={name} value={value} onChange={(e) => onChange(e.target.value)} data-field={name}
        aria-invalid={!!error || undefined} aria-describedby={describedBy} aria-required="true" className={inputCls} {...rest}
      />
      <FieldError name={name} error={error} className="mt-0" />
    </div>
  );
}

export function PrivacySummary() {
  const rows = [
    ["수집 항목", "기업명, 담당자명, 담당 직책, 업무용 이메일, 현재 수출 여부, 희망 수출 국가 (필수)"],
    ["이용 목적", "서비스 출시와 이용 조건 안내, 사전 이용 신청 확인과 상담 연락, 서비스 수요 분석"],
    ["보유 기간", "신청일로부터 1년. 그 전에 삭제를 요청하시면 지체 없이 파기합니다."],
    ["보관 위치", "Supabase Inc.의 싱가포르 데이터센터에 보관됩니다(국외 이전). 자세한 내용은 개인정보처리방침에 있습니다."],
    ["동의 거부", "동의하지 않으실 수 있으며, 이 경우 사전 이용 신청을 하실 수 없습니다."],
  ];
  return (
    <dl id="privacy-summary" className="mt-3 divide-y divide-lp-line rounded-xl border border-lp-line bg-white text-[14px]">
      {rows.map(([k, val]) => (
        <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-[88px_1fr] sm:gap-3">
          <dt className="font-semibold text-lp-ink">{k}</dt>
          <dd className="leading-relaxed text-lp-mute">{val}</dd>
        </div>
      ))}
    </dl>
  );
}
