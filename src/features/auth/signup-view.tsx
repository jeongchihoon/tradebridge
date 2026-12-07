"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Building2, Globe2, Mail } from "lucide-react";
import { useSession, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { FieldShell, PasswordField, TextField } from "@/components/ui/fields";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { AuthFrame } from "./auth-frame";
import { passwordProblems, RESEND_COOLDOWN_S, type AuthIssue } from "./auth-errors";
import { AuthNotice, toIssue, useAuthMessage, useCooldown } from "./auth-kit";

type SignupRole = "EXPORTER" | "BUYER";
const asRole = (v: string | null): SignupRole | null => (v === "BUYER" || v === "EXPORTER" ? v : null);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Sign-up in three screens: role (skipped when the home page already chose it) → account (name, work email, password,
 * required data-use consent, optional news) → "check your email" (resend with cooldown, change address, spam hint).
 * DEMO validates the form locally but never sends it; `?view=verify` previews the last screen.
 */
export function SignupView() {
  const t = useTranslations("auth");
  const tx = useTx();
  const s = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const message = useAuthMessage();
  const demo = s.config.mode === "demo";
  const previewVerify = demo && params.get("view") === "verify";
  const [role, setRole] = React.useState<SignupRole | null>(asRole(params.get("role")) ?? (previewVerify ? "EXPORTER" : null));
  const [form, setForm] = React.useState({ fullName: "", email: previewVerify ? "name@company.com" : "", password: "" });
  const [consent, setConsent] = React.useState(false);
  const [marketing, setMarketing] = React.useState(false);
  const [sent, setSent] = React.useState(previewVerify);
  const [touched, setTouched] = React.useState(false);
  const [demoValidated, setDemoValidated] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [issue, setIssue] = React.useState<AuthIssue | null>(null);
  const [resent, setResent] = React.useState(false);
  const cooldown = useCooldown();
  const inFlight = React.useRef(false);
  const heading = React.useRef<HTMLHeadingElement>(null);
  const focusHeading = () => requestAnimationFrame(() => heading.current?.focus());

  const choose = (r: SignupRole) => { setRole(r); track("signup_role_selected", { role: r }); focusHeading(); };

  const errors = {
    fullName: !form.fullName.trim() ? tx({ ko: "이름을 입력해 주세요.", en: "Enter your name.", ja: "お名前を入力してください。" }) : undefined,
    email: !EMAIL_RE.test(form.email.trim()) ? tx({ ko: "업무용 이메일 주소를 정확히 입력해 주세요.", en: "Enter a valid work email.", ja: "業務用メールアドレスを正しく入力してください。" }) : undefined,
    password: passwordProblems(form.password).includes("length") ? tx({ ko: "8자 이상 입력해 주세요.", en: "Use at least 8 characters.", ja: "8文字以上入力してください。" })
      : passwordProblems(form.password).includes("spaces") ? tx({ ko: "앞뒤 공백은 쓸 수 없습니다.", en: "No spaces at the start or end.", ja: "前後に空白は使えません。" }) : undefined,
    consent: !consent ? tx({ ko: "가입하려면 필수 항목에 동의해 주세요.", en: "Please agree to the required item to sign up.", ja: "登録には必須項目への同意が必要です。" }) : undefined,
  };
  const valid = !Object.values(errors).some(Boolean);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!role || !valid || inFlight.current) return;
    if (demo) { setDemoValidated(true); return; }
    inFlight.current = true; setBusy(true); setIssue(null);
    try {
      const r = await s.signupLive?.(form.email.trim(), form.password, form.fullName.trim(), role, { marketing });
      track("signup_submitted", { role });
      if (r && !r.needsConfirmation) { router.push("/app"); router.refresh(); return; }
      setSent(true); setResent(false); cooldown.start(RESEND_COOLDOWN_S); focusHeading();
    } catch (err) { setIssue(toIssue(err)); }
    finally { inFlight.current = false; setBusy(false); }
  };

  const resend = async () => {
    if (inFlight.current || demo || cooldown.left > 0) return;
    inFlight.current = true; setBusy(true); setIssue(null);
    try { await s.resendSignup?.(form.email.trim()); setResent(true); cooldown.start(RESEND_COOLDOWN_S); }
    catch (err) { setIssue(toIssue(err)); }
    finally { inFlight.current = false; setBusy(false); }
  };

  const changeEmail = () => { setSent(false); setIssue(null); setResent(false); setForm((f) => ({ ...f, password: "" })); focusHeading(); };

  const roles: { value: SignupRole; icon: typeof Building2; title: string; body: string }[] = [
    { value: "EXPORTER", icon: Building2,
      title: tx({ ko: "브랜드 · 수출기업입니다", en: "I am a Brand / Seller", ja: "ブランド・輸出企業です" }),
      body: tx({ ko: "한국 브랜드의 제품을 해외 바이어에게 소개하고, 맞는 바이어를 찾아 직접 미팅을 요청합니다.", en: "Introduce your Korean brand's products to overseas buyers, find the ones that fit and request meetings.", ja: "韓国ブランドの製品を海外バイヤーに紹介し、合うバイヤーを探して商談を依頼します。" }) },
    { value: "BUYER", icon: Globe2,
      title: tx({ ko: "해외 바이어입니다", en: "I am a Buyer", ja: "バイヤーです" }),
      body: tx({ ko: "구매 조건에 맞는 한국 브랜드와 제품을 비교하고, 원하는 시간에 미팅합니다.", en: "Compare Korean brands and products that fit your sourcing terms, and meet when it suits you.", ja: "仕入れ条件に合う韓国ブランドと製品を比較し、都合のよい時間に商談します。" }) },
  ];
  const current = roles.find((r) => r.value === role);

  const demoNotice = demo && !previewVerify && (
    <div className="mb-8"><AuthNotice tone="info" action={<Button size="sm" variant="outline" asChild><Link href="/login">{t("demoTitle")}</Link></Button>}>
      {tx({ ko: "DEMO 모드에서는 실제 회원가입이 꺼져 있습니다. 데모 계정으로 입장하세요.", en: "Sign-up is off in the trial. Use a demo account instead.", ja: "体験版では会員登録はできません。デモアカウントでお入りください。" })}
    </AuthNotice></div>
  );

  // 3. Check your email
  if (sent && current) return (
    <AuthFrame scene="verify">
      {previewVerify && <div className="mb-8"><AuthNotice tone="info">{tx({ ko: "실제 서비스의 확인 메일 안내 화면입니다. DEMO에서는 메일을 보내지 않습니다.", en: "This is the full service's confirmation screen. No email is sent in the trial.", ja: "実際のサービスの確認メール画面です。体験版ではメールを送りません。" })}</AuthNotice></div>}
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-foreground"><Mail className="size-5" aria-hidden /></span>
      <h1 ref={heading} tabIndex={-1} className="mt-6 text-[32px] font-semibold tracking-[-0.03em] outline-none" data-testid="signup-verify">{tx({ ko: "메일을 확인해 주세요", en: "Check your email", ja: "メールをご確認ください" })}</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-muted-foreground">{tx({ ko: "아래 주소로 확인 메일을 보냈습니다. 메일의 링크를 누르면 가입이 끝나고 회사 정보 입력으로 이어집니다.", en: "We sent a confirmation email to the address below. Open the link to finish signing up and continue to your company details.", ja: "下のアドレスに確認メールを送りました。リンクを開くと登録が完了し、会社情報の入力に進みます。" })}</p>
      <p className="mt-5 break-all rounded-[10px] border bg-muted/60 px-4 py-3 text-[16px] font-medium" data-testid="signup-verify-email">{form.email.trim()}</p>
      <ul className="mt-6 space-y-2 text-[15px] leading-relaxed text-muted-foreground">
        <li>{tx({ ko: "몇 분 안에 오지 않으면 스팸함·프로모션함을 확인해 주세요.", en: "If it doesn't arrive within a few minutes, check your spam or promotions folder.", ja: "数分で届かない場合は、迷惑メール・プロモーションフォルダをご確認ください。" })}</li>
        <li>{tx({ ko: "링크는 가입한 이 브라우저에서 여는 것이 가장 확실합니다. 링크가 만료됐다면 다시 보내기를 눌러 주세요.", en: "Opening the link in this browser works best. If the link has expired, send it again.", ja: "リンクはこのブラウザで開くのが確実です。期限切れの場合は再送してください。" })}</li>
      </ul>
      <div className="mt-6 space-y-3 empty:hidden">
        {resent && <AuthNotice tone="success">{tx({ ko: "확인 메일을 다시 보냈습니다.", en: "We sent the confirmation email again.", ja: "確認メールを再送しました。" })}</AuthNotice>}
        {issue && <AuthNotice tone="danger">{message(issue)}</AuthNotice>}
      </div>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button type="button" variant="outline" size="lg" onClick={resend} loading={busy} disabled={demo || cooldown.left > 0} data-testid="signup-resend" aria-live="polite">
          {cooldown.left > 0 ? tx({ ko: `${cooldown.left}초 뒤 다시 보낼 수 있습니다`, en: `Send again in ${cooldown.left}s`, ja: `${cooldown.left}秒後に再送できます` }) : tx({ ko: "확인 메일 다시 보내기", en: "Send the email again", ja: "確認メールを再送" })}
        </Button>
        <Button type="button" variant="ghost" size="lg" onClick={changeEmail} data-testid="signup-change-email">{tx({ ko: "이메일 주소 바꾸기", en: "Use a different email", ja: "メールアドレスを変更" })}</Button>
      </div>
      <p className="mt-10 border-t pt-6 text-[15px] text-muted-foreground">{tx({ ko: "이미 확인하셨나요?", en: "Already confirmed?", ja: "確認済みですか？" })} <Link className="font-medium text-foreground underline-offset-4 hover:underline" href="/login">{t("login")}</Link></p>
    </AuthFrame>
  );

  // 1. Role
  if (!current) return (
    <AuthFrame scene="role">
      {demoNotice}
      <section aria-labelledby="signup-role-title">
        <p className="text-[14px] font-medium text-muted-foreground">{tx({ ko: "1/2단계", en: "Step 1 of 2", ja: "ステップ 1/2" })}</p>
        <h1 id="signup-role-title" className="mt-1 text-[32px] font-semibold tracking-[-0.03em]">{tx({ ko: "어떤 회사로 가입하시나요?", en: "Which describes your company?", ja: "どちらの立場で登録しますか？" })}</h1>
        <div className="mt-8 grid gap-4" role="list">
          {roles.map(({ value, icon: Icon, title, body }) => (
            <button key={value} type="button" role="listitem" data-testid={`signup-role-${value}`} onClick={() => choose(value)}
              className="group flex items-start gap-4 rounded-[14px] border bg-card p-5 text-left transition-[border-color,box-shadow] duration-150 hover:border-filled-border hover:shadow-[var(--shadow-soft)] focus-visible:border-primary sm:p-6">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-muted text-foreground"><Icon className="size-5" aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[18px] font-semibold">{title}</span>
                <span className="mt-1.5 block text-[15px] leading-relaxed text-muted-foreground">{body}</span>
              </span>
              <ArrowRight className="mt-3 size-5 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
            </button>
          ))}
        </div>
        <p className="mt-8 text-[15px] text-muted-foreground">{t("haveAccount")} <Link className="font-medium text-foreground underline-offset-4 hover:underline" href="/login">{t("login")}</Link></p>
      </section>
    </AuthFrame>
  );

  // 2. Account
  const show = (k: keyof typeof errors) => (touched ? errors[k] : undefined);
  return (
    <AuthFrame scene={role === "BUYER" ? "accountBuyer" : "accountSeller"}>
      {demoNotice}
      <button type="button" onClick={() => setRole(null)} className="-ml-1 inline-flex min-h-10 items-center gap-1 rounded px-1 text-[15px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />{tx({ ko: "유형 다시 선택", en: "Change type", ja: "種類を選び直す" })}
      </button>
      <p className="mt-6 text-[14px] font-medium text-muted-foreground">{tx({ ko: "2/2단계", en: "Step 2 of 2", ja: "ステップ 2/2" })}</p>
      <h1 ref={heading} tabIndex={-1} className="mt-1 text-[32px] font-semibold tracking-[-0.03em] outline-none sm:text-[36px]">{tx({ ko: "계정 만들기", en: "Create your account", ja: "アカウント作成" })}</h1>
      <p className="mt-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[14px] font-medium" data-testid="signup-role-chosen">{current.title}</p>
      {issue && <div className="mt-8"><AuthNotice tone="danger" testId="signup-error">{message(issue)}</AuthNotice></div>}
      <form className="mt-8 space-y-6" onSubmit={submit} noValidate>
        <FieldShell label={t("fullName")} htmlFor="fn" tag="required" error={show("fullName")}>
          <TextField id="fn" autoComplete="name" required invalid={!!show("fullName")} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        </FieldShell>
        <FieldShell label={tx({ ko: "업무용 이메일", en: "Work email", ja: "業務用メール" })} htmlFor="em" tag="required" error={show("email")}
          hint={tx({ ko: "확인 메일이 이 주소로 갑니다.", en: "We'll send a confirmation email here.", ja: "このアドレスに確認メールが届きます。" })}>
          <TextField id="em" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required invalid={!!show("email")} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </FieldShell>
        <FieldShell label={t("password")} htmlFor="pw" tag="required" error={show("password")}
          hint={tx({ ko: "8자 이상. 다른 서비스에서 쓰지 않는 비밀번호를 권장합니다.", en: "At least 8 characters. Best not used on other services.", ja: "8文字以上。他のサービスで使っていないものを推奨します。" })}>
          <PasswordField id="pw" autoComplete="new-password" required invalid={!!show("password")} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </FieldShell>

        <fieldset className="space-y-3 rounded-[12px] border p-4 sm:p-5">
          <legend className="px-1 text-[15px] font-medium">{tx({ ko: "동의", en: "Consent", ja: "同意" })}</legend>
          <Consent id="consent-required" checked={consent} onChange={setConsent} invalid={!!show("consent")} testId="signup-consent"
            label={tx({ ko: "[필수] 서비스 이용을 위한 개인정보 수집·이용에 동의합니다.", en: "[Required] I agree to the collection and use of my personal information to use the service.", ja: "【必須】サービス利用のための個人情報の収集・利用に同意します。" })}>
            <details className="mt-2 text-[14px] text-muted-foreground">
              <summary className="cursor-pointer select-none font-medium text-foreground underline-offset-4 hover:underline">{tx({ ko: "무엇을 왜 받는지 보기", en: "What we collect and why", ja: "収集する内容と目的" })}</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed">
                <li>{tx({ ko: "받는 정보: 이름, 업무용 이메일, 가입 후 입력하는 회사·제품·담당자 정보", en: "What: your name, work email, and the company, product and contact details you add after signing up", ja: "収集する情報：氏名、業務用メール、登録後に入力する会社・製品・担当者情報" })}</li>
                <li>{tx({ ko: "쓰는 곳: 계정 만들기, 파트너 추천, 미팅 요청·진행과 그에 필요한 안내 메일", en: "Why: creating your account, partner recommendations, meeting requests and meetings, and the emails these need", ja: "利用目的：アカウント作成、パートナー推薦、商談の依頼・実施と必要な案内メール" })}</li>
                <li>{tx({ ko: "회사 정보는 가입을 마치면 상대 회사에 공개됩니다. 이메일·전화번호는 공개되지 않습니다.", en: "Your company profile is shown to other companies once you finish. Your email and phone are never shown.", ja: "会社情報は登録完了後に相手企業へ公開されます。メールと電話番号は公開されません。" })}</li>
              </ul>
            </details>
          </Consent>
          {show("consent") && <p role="alert" className="pl-9 text-[14px] text-danger">{show("consent")}</p>}
          <Consent id="consent-marketing" checked={marketing} onChange={setMarketing} testId="signup-marketing"
            label={tx({ ko: "[선택] 새 기능과 행사 소식을 이메일로 받겠습니다. 언제든 끌 수 있습니다.", en: "[Optional] Email me about new features and events. You can turn this off anytime.", ja: "【任意】新機能やイベントのお知らせをメールで受け取ります。いつでも停止できます。" })} />
        </fieldset>

        {demoValidated && <AuthNotice tone="info">{tx({ ko: "입력 형식을 확인했습니다. DEMO에서는 계정이나 메일을 만들지 않습니다.", en: "The form is complete. The trial doesn't create an account or send email.", ja: "入力内容に問題はありません。体験版ではアカウントの作成やメールの送信は行いません。" })}</AuthNotice>}
        <Button type="submit" size="xl" className="h-[54px] w-full text-[16px]" loading={busy} disabled={!demo && !s.config.liveReady} data-testid="signup-submit">{demo ? tx({ ko: "입력 확인하기", en: "Check my entries", ja: "入力を確認" }) : tx({ ko: "가입하고 확인 메일 받기", en: "Create account", ja: "登録して確認メールを受け取る" })}</Button>
        <p className="text-[15px] text-muted-foreground">{t("haveAccount")} <Link className="font-medium text-foreground underline-offset-4 hover:underline" href="/login">{t("login")}</Link></p>
      </form>
    </AuthFrame>
  );
}

function Consent({ id, checked, onChange, label, disabled, invalid, testId, children }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; invalid?: boolean; testId?: string; children?: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} aria-invalid={invalid || undefined} data-testid={testId}
        className={cn("mt-0.5 size-6 shrink-0 cursor-pointer rounded-[6px] accent-[var(--primary)] disabled:cursor-not-allowed", invalid && "outline outline-2 outline-danger")} />
      <div className="min-w-0">
        <label htmlFor={id} className="cursor-pointer text-[15px] leading-relaxed">{label}</label>
        {children}
      </div>
    </div>
  );
}
