"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Building2, Globe2, ShieldCheck } from "lucide-react";
import { useMounted, useSession, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, CardHeader, CardTitle, Field, Select } from "@/components/ui/primitives";
import { PasswordField, TextField } from "@/components/ui/fields";
import type { Role } from "@/types/domain";
import { AuthFrame } from "./auth-frame";
import { countryName } from "@/config/catalog";
import { LocalTestLogin } from "./local-test-login";
import { DEMO_PERSONAS } from "@/lib/demo/seed";
import { isFreshPersona } from "@/lib/demo/fresh";
import type { DemoEntry } from "./demo-entries";
import { RESEND_COOLDOWN_S, type AuthIssue } from "./auth-errors";
import { AuthNotice, toIssue, useAuthMessage, useCooldown } from "./auth-kit";

export type LoginNotice = "verified" | "link" | null;

export function LoginView({ notice = null, emailPreview = false, demoEntry = null }: { notice?: LoginNotice; emailPreview?: boolean; demoEntry?: DemoEntry | null }) {
  const t = useTranslations("auth");
  const tr = useTranslations("roles");
  const tx = useTx();
  const s = useSession();
  const router = useRouter();

  const mounted = useMounted();
  const snap = mounted && s.demoData ? s.demoData() : null;
  const profiles = (snap?.profiles ?? []).filter((p) => !isFreshPersona(p.id));
  const [chosen, setPicked] = React.useState<Partial<Record<Role, string>>>({});
  const picked = (role: Role) => chosen[role] || profiles.find((x) => x.role === role)?.id || "";

  const enter = (role: Role) => { s.loginDemo?.(picked(role)); router.push("/app"); router.refresh(); };
  const start = React.useCallback((entry: DemoEntry) => {
    if (entry === "new-seller" || entry === "new-buyer") s.loginFreshDemo?.(entry === "new-seller" ? "EXPORTER" : "BUYER");
    else s.loginDemo?.(entry === "seller" ? DEMO_PERSONAS.exporter : entry === "buyer" ? DEMO_PERSONAS.buyer : DEMO_PERSONAS.admin);
    router.push("/app"); router.refresh();
  }, [s, router]);
  // A shared link such as /login?demo=buyer enters right away (DEMO only; LIVE never reads it).
  const auto = React.useRef(false);
  React.useEffect(() => {
    if (!mounted || auto.current || s.config.mode !== "demo" || !demoEntry) return;
    auto.current = true;
    start(demoEntry);
  }, [mounted, demoEntry, s.config.mode, start]);

  const roleCards: { role: Role; icon: typeof Building2; desc: { ko: string; en: string; ja: string } }[] = [
    { role: "EXPORTER", icon: Building2, desc: { ko: "가상의 국내 브랜드 가운데 하나를 골라 들어갑니다.", en: "Enter as one of the fictional Korean brands.", ja: "架空の韓国ブランドから選んで入ります。" } },
    { role: "BUYER", icon: Globe2, desc: { ko: "가상의 해외 바이어 가운데 하나를 골라 들어갑니다.", en: "Enter as one of the fictional overseas buyers.", ja: "架空の海外バイヤーから選んで入ります。" } },
    { role: "ADMIN", icon: ShieldCheck, desc: { ko: "승인, 결제 확인, 보상, 용어 사전을 운영합니다.", en: "Run approvals, payment checks, rewards and the glossary.", ja: "承認・決済確認・報酬・用語集を運用します。" } },
  ];

  // LIVE sign-in (also shown read-only in DEMO at /login?view=email so the screen can be reviewed).
  if (s.config.mode !== "demo" || emailPreview) return <EmailLogin notice={notice} preview={s.config.mode === "demo"} />;

  return (
    <AuthFrame wide>
      <div data-testid="demo-start">
        <h1 className="text-[28px] font-semibold tracking-[-0.02em] sm:text-[32px]">{tx({ ko: "TradeBridge 체험하기", en: "Try TradeBridge", ja: "TradeBridgeを体験" })}</h1>
        <p className="mt-2 max-w-[720px] text-[15px] leading-relaxed text-muted-foreground">{tx({ ko: "비밀번호 없이 버튼 한 번으로 들어갑니다. 모든 회사·제품·대화는 가상 데이터이고 결제는 모의 결제라서, 실제 메일이나 결제는 일어나지 않습니다.", en: "One click, no password. Every company, product and conversation is fictional and payments are simulated, so no real email or payment happens.", ja: "パスワード不要、ワンクリックで入れます。会社・製品・会話はすべて架空のデータで、決済は模擬決済です。実際のメールや決済は発生しません。" })}</p>

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <DemoScenario testId="demo-scenario-deal"
            title={tx({ ko: "진행 중인 거래 체험", en: "A deal already under way", ja: "進行中の取引を体験" })}
            steps={[tx({ ko: "요청 확인", en: "Review requests", ja: "依頼の確認" }), tx({ ko: "사전 메시지", en: "Pre-meeting chat", ja: "事前メッセージ" }), tx({ ko: "일정 확정", en: "Confirm a time", ja: "日程確定" }), tx({ ko: "화상회의 화면", en: "Video meeting", ja: "ビデオ商談" }), tx({ ko: "회의록 양측 승인", en: "Both approve the notes", ja: "議事録を双方承認" })]}>
            <DemoButton testId="demo-start-seller" onClick={() => start("seller")} icon={Building2} label={tx({ ko: "기업으로 체험", en: "Try as a brand", ja: "企業として体験" })} sub={tx({ ko: "HANUL LAB · 김지현", en: "HANUL LAB · Jihyun Kim", ja: "HANUL LAB · キム・ジヒョン" })} />
            <DemoButton testId="demo-start-buyer" onClick={() => start("buyer")} icon={Globe2} label={tx({ ko: "바이어로 체험", en: "Try as a buyer", ja: "バイヤーとして体験" })} sub="Maple Glow Distribution · Olivia Tremblay" />
          </DemoScenario>
          <DemoScenario testId="demo-scenario-fresh"
            title={tx({ ko: "처음부터 체험", en: "Start from scratch", ja: "最初から体験" })}
            steps={[tx({ ko: "회사 정보", en: "Company details", ja: "会社情報" }), tx({ ko: "제품 여러 개 등록", en: "Add several products", ja: "製品を複数登録" }), tx({ ko: "바이어 탐색·매칭", en: "Find matching buyers", ja: "バイヤー探索・マッチング" }), tx({ ko: "미팅·사전 채팅 신청", en: "Request a meeting and chat", ja: "商談・事前チャットの申込" })]}
            note={tx({ ko: "누를 때마다 체험용 빈 계정으로 새로 시작합니다.", en: "Each click starts again with an empty demo account.", ja: "押すたびに空の体験用アカウントで始まります。" })}>
            <DemoButton testId="demo-fresh-seller" onClick={() => start("new-seller")} icon={Building2} label={tx({ ko: "새 기업으로 시작", en: "Start as a new brand", ja: "新しい企業として開始" })} sub={tx({ ko: "회사 정보 입력부터", en: "From your company details", ja: "会社情報の入力から" })} />
            <DemoButton testId="demo-fresh-buyer" onClick={() => start("new-buyer")} icon={Globe2} label={tx({ ko: "새 바이어로 시작", en: "Start as a new buyer", ja: "新しいバイヤーとして開始" })} sub={tx({ ko: "회사 정보 입력부터(영어 화면)", en: "From your company details", ja: "会社情報の入力から" })} />
          </DemoScenario>
        </div>
        <p className="mt-5 text-[15px] leading-relaxed text-muted-foreground">{tx({ ko: "양쪽을 함께 보려면 탭을 두 개 열어 각각 다른 역할로 들어가세요. 앱 위쪽의 ‘체험’ 메뉴에서 역할 바꾸기, 상대 역할을 새 탭으로 열기, 데이터 초기화를 할 수 있습니다.", en: "To see both sides, open two tabs and enter as a different role in each. The ‘Demo’ menu at the top of the app switches roles, opens the other side in a new tab and resets the data.", ja: "双方を見るには、タブを2つ開いてそれぞれ別の役割で入ってください。アプリ上部の「体験」メニューで役割の切り替え、相手側を新しいタブで開く、データの初期化ができます。" })}</p>

        <h2 className="mt-12 text-[18px] font-semibold">{tx({ ko: "다른 계정 고르기", en: "Pick another account", ja: "他のアカウントを選ぶ" })}</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {roleCards.map(({ role, icon: Icon, desc }) => (
            <Card key={role} data-testid={`demo-role-${role}`}>
              <CardHeader>
                <div className="flex items-center justify-between"><CardTitle className="flex items-center gap-2"><Icon className="size-4 text-primary" />{tr(role)}</CardTitle><Badge tone="demo">DEMO</Badge></div>
                <p className="text-[14px] text-muted-foreground">{tx(desc)}</p>
              </CardHeader>
              <CardContent className="space-y-3">
                {role !== "ADMIN" && (
                  <Field label={t("persona")} htmlFor={`persona-${role}`}>
                    <Select id={`persona-${role}`} value={picked(role)} onChange={(e) => setPicked({ ...chosen, [role]: e.target.value })}>
                      {profiles.filter((p) => p.role === role).map((p) => <option key={p.id} value={p.id}>{personaLabel(p.id)}</option>)}
                    </Select>
                  </Field>
                )}
                <Button className="w-full" variant="outline" onClick={() => enter(role)} disabled={!picked(role)}>{t("enter")}</Button>
              </CardContent>
            </Card>
          ))}
        </div>
        <p className="mt-6 text-[14px] text-muted-foreground">{tx({ ko: "데이터는 이 브라우저에만 저장됩니다.", en: "Data is stored only in this browser.", ja: "データはこのブラウザにのみ保存されます。" })}</p>
        <p className="mt-3 text-[14px]"><Link className="font-medium underline-offset-4 hover:underline" href="/login?view=email" data-testid="login-email-preview">{tx({ ko: "실제 서비스의 이메일 로그인 화면 보기", en: "See the email sign-in screen used in the live service", ja: "実際のサービスのメールログイン画面を見る" })}</Link></p>
        <p className="mt-3 text-[14px]"><Link className="font-medium underline-offset-4 hover:underline" href="/#faq">{tx({ ko: "이용 방법과 자주 묻는 질문", en: "How it works and common questions", ja: "利用方法とよくある質問" })}</Link></p>
      </div>
    </AuthFrame>
  );

  function personaLabel(profileId: string) {
    const p = profiles.find((x) => x.id === profileId);
    if (!p || !snap) return "";
    if (p.role === "EXPORTER") return `${p.fullName} · ${snap.companies.find((c) => c.id === p.companyId)?.brandName ?? ""}`;
    const b = snap.buyers.find((x) => x.id === p.buyerId);
    return `${p.fullName} · ${b ? `${b.companyName} (${countryName(b.country, "en")})` : ""}`;
  }
}

/**
 * Email sign-in (LIVE). Errors are plain words and never reveal whether an account exists.
 * "Signed in but the profile couldn't load" is its own state; an unconfirmed email gets a resend button.
 * `preview` (DEMO only): the same screen with sending disabled.
 */
function EmailLogin({ notice, preview }: { notice: LoginNotice; preview: boolean }) {
  const t = useTranslations("auth");
  const tx = useTx();
  const s = useSession();
  const router = useRouter();
  const message = useAuthMessage();
  const [mode, setMode] = React.useState<"signin" | "forgot" | "forgot-sent">("signin");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [issue, setIssue] = React.useState<AuthIssue | null>(null);
  const [resent, setResent] = React.useState(false);
  const cooldown = useCooldown();
  const inFlight = React.useRef(false);
  const heading = React.useRef<HTMLHeadingElement>(null);
  const disabled = preview || !s.config.liveReady;

  const go = (m: typeof mode) => { setMode(m); setIssue(null); requestAnimationFrame(() => heading.current?.focus()); };

  const run = async (fn: () => Promise<void>) => {
    if (inFlight.current || disabled) return; // blocks double submits (Enter + click)
    inFlight.current = true; setBusy(true); setIssue(null);
    try { await fn(); }
    catch (err) { setIssue(toIssue(err)); }
    finally { inFlight.current = false; setBusy(false); }
  };

  const signIn = (e: React.FormEvent) => { e.preventDefault(); void run(async () => { await s.loginLive?.(email.trim(), password); router.push("/app"); router.refresh(); }); };
  const sendReset = (e: React.FormEvent) => { e.preventDefault(); void run(async () => { await s.requestPasswordReset?.(email.trim()); cooldown.start(RESEND_COOLDOWN_S); go("forgot-sent"); }); };
  const resend = () => void run(async () => { await s.resendSignup?.(email.trim()); setResent(true); cooldown.start(RESEND_COOLDOWN_S); });

  const noticeEl = notice === "verified" ? <AuthNotice tone="success" testId="login-notice">{tx({ ko: "이메일 확인이 끝났습니다. 가입한 이메일과 비밀번호로 로그인해 주세요.", en: "Your email is confirmed. Sign in with your email and password.", ja: "メール確認が完了しました。登録したメールアドレスとパスワードでログインしてください。" })}</AuthNotice>
    : notice === "link" ? <AuthNotice tone="danger" testId="login-notice">{tx({ ko: "링크로 로그인을 마치지 못했습니다. 가입 확인 링크였다면 확인은 이미 끝났을 수 있으니 아래에서 로그인해 보세요. 비밀번호 재설정 링크였다면 새 링크를 받아 주세요.", en: "We couldn't finish signing in from that link. If it was a confirmation link, your email may already be confirmed, so try signing in below. If it was a reset link, request a new one.", ja: "リンクからのログインを完了できませんでした。登録確認リンクの場合は確認が済んでいる可能性があるため、下からログインしてみてください。再設定リンクの場合は新しいリンクを取得してください。" })}</AuthNotice>
    : null;

  const errorEl = issue && (
    <AuthNotice tone="danger" testId="login-error"
      action={issue === "email_not_confirmed" ? (
        <Button type="button" size="sm" variant="outline" onClick={resend} disabled={busy || cooldown.left > 0 || !email.trim()}>
          {cooldown.left > 0 ? tx({ ko: `${cooldown.left}초 뒤 다시 보낼 수 있습니다`, en: `Send again in ${cooldown.left}s`, ja: `${cooldown.left}秒後に再送できます` }) : tx({ ko: "확인 메일 다시 보내기", en: "Send the confirmation email again", ja: "確認メールを再送" })}
        </Button>
      ) : issue === "profile_unavailable" ? (
        <Button type="button" size="sm" variant="outline" onClick={() => window.location.reload()}>{tx({ ko: "새로고침", en: "Refresh", ja: "再読み込み" })}</Button>
      ) : undefined}>
      {message(issue)}
    </AuthNotice>
  );

  return (
    <AuthFrame scene="login">
      {preview && (
        <div className="mb-8"><AuthNotice tone="info">{tx({ ko: "실제 서비스의 로그인 화면입니다. DEMO에서는 보내기가 꺼져 있습니다.", en: "This is the full service's sign-in screen. Sign-in is off in the trial.", ja: "実際のサービスのログイン画面です。体験版ではログインできません。" })} <Link className="font-medium underline underline-offset-4" href="/login">{t("demoTitle")}</Link></AuthNotice></div>
      )}
      {mode === "signin" ? (
        <>
          <h1 ref={heading} tabIndex={-1} className="text-[32px] font-semibold tracking-[-0.03em] outline-none sm:text-[36px]">{t("login")}</h1>
          <p className="mt-2 text-[16px] text-muted-foreground">{tx({ ko: "가입한 업무용 이메일로 로그인하세요.", en: "Sign in with your work email.", ja: "登録した業務用メールでログインしてください。" })}</p>
          <div className="mt-8 space-y-3 empty:hidden">{noticeEl}{resent && cooldown.left > 0 && <AuthNotice tone="success">{tx({ ko: "확인 메일을 다시 보냈습니다. 받은편지함과 스팸함을 확인해 주세요.", en: "We sent the confirmation email again. Check your inbox and spam folder.", ja: "確認メールを再送しました。受信トレイと迷惑メールフォルダをご確認ください。" })}</AuthNotice>}{errorEl}</div>
          <form className="mt-8 space-y-6" onSubmit={signIn} noValidate={false}>
            <Field label={t("email")} htmlFor="email"><TextField id="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <div>
              <Field label={t("password")} htmlFor="password"><PasswordField id="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
              <div className="mt-2 flex justify-end"><button type="button" onClick={() => go("forgot")} className="min-h-10 rounded px-1 text-[15px] font-medium text-foreground underline-offset-4 hover:underline" data-testid="login-forgot">{tx({ ko: "비밀번호를 잊으셨나요?", en: "Forgot your password?", ja: "パスワードをお忘れですか？" })}</button></div>
            </div>
            <Button type="submit" size="xl" className="h-[54px] w-full text-[16px]" loading={busy} disabled={disabled}>{t("login")}</Button>
            <p className="text-center text-[15px] text-muted-foreground">{t("noAccount")} <Link className="font-medium text-foreground underline-offset-4 hover:underline" href="/signup">{t("signup")}</Link></p>
          </form>
          {!preview && <LocalTestLogin />}
          <p className="mt-8 text-center text-[14px]"><Link className="font-medium text-foreground underline-offset-4 hover:underline" href="/#faq">{tx({ ko: "이용 방법과 자주 묻는 질문", en: "How it works and common questions", ja: "利用方法とよくある質問" })}</Link></p>
        </>
      ) : mode === "forgot" ? (
        <>
          <button type="button" onClick={() => go("signin")} className="-ml-1 inline-flex min-h-10 items-center gap-1 rounded px-1 text-[15px] text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden />{t("login")}</button>
          <h1 ref={heading} tabIndex={-1} className="mt-6 text-[32px] font-semibold tracking-[-0.03em] outline-none">{tx({ ko: "비밀번호 재설정", en: "Reset your password", ja: "パスワードの再設定" })}</h1>
          <p className="mt-2 text-[16px] leading-relaxed text-muted-foreground">{tx({ ko: "가입한 이메일을 입력하면 새 비밀번호를 정하는 링크를 보내 드립니다. 링크는 이 브라우저에서 열어 주세요.", en: "Enter the email you signed up with and we'll send a link to set a new password. Open it in this browser.", ja: "登録したメールアドレスを入力すると、新しいパスワードを設定するリンクを送ります。このブラウザで開いてください。" })}</p>
          {errorEl && <div className="mt-8">{errorEl}</div>}
          <form className="mt-8 space-y-6" onSubmit={sendReset}>
            <Field label={t("email")} htmlFor="reset-email"><TextField id="reset-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <Button type="submit" size="xl" className="h-[54px] w-full text-[16px]" loading={busy} disabled={disabled || cooldown.left > 0} data-testid="reset-send">
              {cooldown.left > 0 ? tx({ ko: `${cooldown.left}초 뒤 다시 보낼 수 있습니다`, en: `Send again in ${cooldown.left}s`, ja: `${cooldown.left}秒後に再送できます` }) : tx({ ko: "재설정 링크 보내기", en: "Send the reset link", ja: "再設定リンクを送る" })}
            </Button>
          </form>
        </>
      ) : (
        <>
          <h1 ref={heading} tabIndex={-1} className="text-[32px] font-semibold tracking-[-0.03em] outline-none">{tx({ ko: "메일을 확인해 주세요", en: "Check your email", ja: "メールをご確認ください" })}</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-muted-foreground" data-testid="reset-sent">{tx({ ko: `${email.trim()} 주소로 가입된 계정이 있으면, 비밀번호 재설정 링크를 보냈습니다. 몇 분 안에 오지 않으면 스팸함을 확인해 주세요.`, en: `If an account exists for ${email.trim()}, we've sent a reset link. If it doesn't arrive in a few minutes, check your spam folder.`, ja: `${email.trim()} のアカウントが存在する場合、再設定リンクを送信しました。数分で届かない場合は迷惑メールフォルダをご確認ください。` })}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button type="button" variant="outline" onClick={() => go("forgot")} disabled={cooldown.left > 0}>{cooldown.left > 0 ? tx({ ko: `${cooldown.left}초 뒤 다시 보내기`, en: `Resend in ${cooldown.left}s`, ja: `${cooldown.left}秒後に再送` }) : tx({ ko: "다시 보내기", en: "Send again", ja: "再送する" })}</Button>
            <Button type="button" onClick={() => go("signin")}>{t("login")}</Button>
          </div>
        </>
      )}
    </AuthFrame>
  );
}

function DemoScenario({ title, steps, note, testId, children }: { title: string; steps: string[]; note?: string; testId: string; children: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col rounded-[14px] border bg-card p-5 sm:p-6" data-testid={testId} aria-label={title}>
      <h2 className="text-[19px] font-semibold">{title}</h2>
      <ol className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[14px] text-muted-foreground">
        {steps.map((x, i) => <li key={x} className="flex items-center gap-1.5">{i > 0 && <span aria-hidden>→</span>}{x}</li>)}
      </ol>
      <div className="mt-5 grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">{children}</div>
      {note && <p className="mt-3 text-[14px] text-muted-foreground">{note}</p>}
    </section>
  );
}

function DemoButton({ label, sub, icon: Icon, onClick, testId }: { label: string; sub: string; icon: typeof Building2; onClick: () => void; testId: string }) {
  return (
    <button type="button" onClick={onClick} data-testid={testId}
      className="group flex min-h-[76px] w-full min-w-0 items-center gap-3 rounded-[12px] bg-primary px-4 py-3 text-left text-primary-foreground transition-[background-color] duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
      <Icon className="size-5 shrink-0 opacity-80" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold">{label}</span>
        <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug opacity-75">{sub}</span>
      </span>
      <ArrowRight className="size-4 shrink-0 opacity-70 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
    </button>
  );
}
