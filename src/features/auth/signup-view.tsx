"use client";
import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Check, Mail } from "lucide-react";
import { toast } from "sonner";
import { useSession, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/primitives";
import { track } from "@/lib/analytics";
import { AuthFrame } from "./auth-frame";

type SignupRole = "EXPORTER" | "BUYER";
const asRole = (v: string | null): SignupRole | null => (v === "BUYER" || v === "EXPORTER" ? v : null);

/** Sign-up: the role comes first (brand or buyer, skipped when the home page already chose it), then only name, work email and password. */
export function SignupView() {
  const t = useTranslations("auth");
  const tx = useTx();
  const s = useSession();
  const params = useSearchParams();
  const [role, setRole] = React.useState<SignupRole | null>(asRole(params.get("role")));
  const [form, setForm] = React.useState({ fullName: "", email: "", password: "" });
  const [done, setDone] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const demo = s.config.mode === "demo";
  const heading = React.useRef<HTMLHeadingElement>(null);

  const choose = (r: SignupRole) => {
    setRole(r);
    track("signup_role_selected", { role: r });
    requestAnimationFrame(() => heading.current?.focus());
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role) return;
    if (form.password.length < 8) { toast.error(tx({ ko: "비밀번호는 8자 이상이어야 합니다.", en: "Password must be at least 8 characters.", ja: "パスワードは8文字以上にしてください。" })); return; }
    setBusy(true);
    try { await s.signupLive?.(form.email, form.password, form.fullName, role); track("signup_submitted", { role }); setDone(true); }
    catch (err) { toast.error((err as Error).message); }
    finally { setBusy(false); }
  };

  const roles: { value: SignupRole; photo: string; kicker: string; title: string; body: string; points: string[] }[] = [
    {
      value: "EXPORTER", photo: "/images/photos/hero-serums.jpg",
      kicker: tx({ ko: "브랜드 · 수출기업", en: "Brand / Seller", ja: "ブランド・輸出企業" }),
      title: tx({ ko: "브랜드 · 수출기업입니다", en: "I am a Brand / Seller", ja: "ブランド・輸出企業です" }),
      body: tx({ ko: "한국 화장품 브랜드를 해외 시장에 소개하고 새로운 비즈니스 파트너를 찾습니다.", en: "Introduce your Korean beauty brand abroad and find new business partners.", ja: "韓国コスメブランドを海外に紹介し、新しいパートナーを探します。" }),
      points: [tx({ ko: "해외 바이어 발견과 추천 근거", en: "Discover overseas buyers, with reasons", ja: "海外バイヤーの発見と推薦理由" }), tx({ ko: "원하는 바이어에게 직접 미팅 요청", en: "Request meetings with buyers you choose", ja: "選んだバイヤーに商談を依頼" }), tx({ ko: "AI 통역 화상 미팅", en: "AI-interpreted video meetings", ja: "AI通訳つきビデオ商談" })],
    },
    {
      value: "BUYER", photo: "/images/photos/retail-shelves.jpg",
      kicker: tx({ ko: "해외 바이어", en: "Global buyer", ja: "海外バイヤー" }),
      title: tx({ ko: "해외 바이어입니다", en: "I am a Buyer", ja: "バイヤーです" }),
      body: tx({ ko: "새로운 한국 화장품 브랜드를 발굴해 유통 포트폴리오를 넓힙니다.", en: "Discover new Korean beauty brands and grow your product portfolio.", ja: "新しい韓国コスメブランドを発掘し、取扱ポートフォリオを広げます。" }),
      points: [tx({ ko: "구매 조건에 맞는 제품 탐색", en: "Products that fit your sourcing terms", ja: "仕入れ条件に合う製品を探索" }), tx({ ko: "운영팀이 확인한 브랜드", en: "Brands reviewed by our team", ja: "運営チームが確認したブランド" }), tx({ ko: "내 시간대로 잡는 미팅", en: "Meetings in your own time zone", ja: "自分のタイムゾーンで商談" })],
    },
  ];
  const current = roles.find((r) => r.value === role);
  const setupSteps = role === "BUYER"
    ? [tx({ ko: "회사 프로필", en: "Company profile", ja: "会社プロフィール" }), tx({ ko: "유통 역량", en: "Distribution profile", ja: "流通プロフィール" }), tx({ ko: "구매 조건", en: "Sourcing preferences", ja: "仕入れ条件" }), tx({ ko: "맞춤 브랜드 탐색", en: "Brand discovery", ja: "ブランド探索" }), tx({ ko: "첫 미팅", en: "First meeting", ja: "最初の商談" }), tx({ ko: "워크스페이스 시작", en: "Your workspace", ja: "ワークスペース" })]
    : [tx({ ko: "브랜드 프로필", en: "Brand profile", ja: "ブランドプロフィール" }), tx({ ko: "대표 제품", en: "Lead product", ja: "代表製品" }), tx({ ko: "원하는 바이어 조건", en: "Buyer conditions", ja: "バイヤー条件" }), tx({ ko: "맞춤 바이어 발견", en: "Buyer discovery", ja: "バイヤー発見" }), tx({ ko: "첫 비즈니스 미팅", en: "First meeting", ja: "最初の商談" }), tx({ ko: "워크스페이스 시작", en: "Your workspace", ja: "ワークスペース" })];

  return (
    <AuthFrame wide>
      {demo && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning-soft px-5 py-4 text-[15px] text-warning">
          {tx({ ko: "DEMO 모드에서는 실제 회원가입이 비활성화되어 있습니다. 데모 계정으로 입장하세요.", en: "Real sign-up is disabled in DEMO mode. Use a demo account instead.", ja: "DEMOモードでは実際の会員登録はできません。デモアカウントでお入りください。" })}
          <Button size="sm" asChild><Link href="/login">{t("demoTitle")}</Link></Button>
        </div>
      )}

      {done ? (
        <div className="mx-auto max-w-lg py-10 text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary"><Mail className="size-6" aria-hidden /></span>
          <h1 className="mt-6 text-[28px] font-bold tracking-tight text-navy">{tx({ ko: "메일을 확인해 주세요", en: "Check your email", ja: "メールをご確認ください" })}</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-muted-foreground">{t("checkEmail")}</p>
          <ol className="mx-auto mt-8 max-w-sm space-y-3 text-left text-[15px]">
            {[tx({ ko: "받은 메일의 확인 링크를 누릅니다.", en: "Open the confirmation link in the email.", ja: "届いたメールの確認リンクを開きます。" }), tx({ ko: "로그인하면 6단계 설정이 바로 시작됩니다.", en: "Sign in — the six-step setup starts right away.", ja: "ログインすると6ステップの設定が始まります。" }), tx({ ko: "중간에 나가도 다음에 이어서 할 수 있습니다.", en: "You can leave and pick up where you left off.", ja: "途中で離れても続きから再開できます。" })].map((x, i) => (
              <li key={x} className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-navy text-[12px] font-semibold text-white">{i + 1}</span>{x}</li>
            ))}
          </ol>
          <Button className="mt-8" variant="outline" asChild><Link href="/login">{t("login")}</Link></Button>
        </div>
      ) : !current ? (
        <section aria-labelledby="signup-role-title">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[14px] font-medium text-muted-foreground">{tx({ ko: "1/2단계", en: "Step 1 of 2", ja: "ステップ 1/2" })}</p>
              <h1 id="signup-role-title" className="mt-1 text-[32px] font-bold tracking-tight text-navy">{tx({ ko: "어떤 목적으로 TradeBridge를 쓰시나요?", en: "How will you use TradeBridge?", ja: "TradeBridgeをどのように使いますか？" })}</h1>
            </div>
            <p className="text-[15px] text-muted-foreground">{t("haveAccount")} <Link className="font-medium text-primary hover:underline" href="/login">{t("login")}</Link></p>
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-2" role="list">
            {roles.map((r) => (
              <button key={r.value} type="button" role="listitem" data-testid={`signup-role-${r.value}`} onClick={() => choose(r.value)}
                className="group flex flex-col overflow-hidden rounded-[24px] border bg-card text-left transition-[border-color,box-shadow] hover:border-navy/40 hover:shadow-[0_30px_60px_-36px_rgba(16,24,40,0.45)] focus-visible:border-primary">
                <span className="relative block aspect-[16/9] w-full overflow-hidden bg-muted">
                  <Image src={r.photo} alt="" fill sizes="(min-width: 768px) 620px, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
                </span>
                <span className="flex flex-1 flex-col p-7">
                  <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-primary">{r.kicker}</span>
                  <span className="mt-2 text-[22px] font-semibold">{r.title}</span>
                  <span className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{r.body}</span>
                  <span className="mt-5 space-y-2">{r.points.map((p) => <span key={p} className="flex items-center gap-2.5 text-[15px]"><Check className="size-4 shrink-0 text-success" aria-hidden />{p}</span>)}</span>
                  <span className="mt-7 inline-flex items-center gap-1.5 text-[15px] font-semibold text-navy">{tx({ ko: "이 유형으로 계속", en: "Continue", ja: "この種類で続ける" })}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <div className="grid overflow-hidden rounded-[24px] border bg-card lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="p-6 sm:p-10 lg:p-14">
            <button type="button" onClick={() => setRole(null)} className="-ml-1 inline-flex items-center gap-1 rounded px-1 text-[14px] text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-4" aria-hidden />{tx({ ko: "유형 다시 선택", en: "Change type", ja: "種類を選び直す" })}
            </button>
            <p className="mt-6 text-[14px] font-medium text-muted-foreground">{tx({ ko: "2/2단계", en: "Step 2 of 2", ja: "ステップ 2/2" })}</p>
            <h1 ref={heading} tabIndex={-1} className="mt-1 text-[30px] font-bold tracking-tight text-navy outline-none">{tx({ ko: "계정 만들기", en: "Create your account", ja: "アカウント作成" })}</h1>
            <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-navy-soft px-3 py-1 text-[14px] font-medium text-navy" data-testid="signup-role-chosen">{current.title}</p>
            <form className="mt-8 max-w-md space-y-5" onSubmit={submit}>
              <Field label={t("fullName")} htmlFor="fn"><Input id="fn" className="h-11" autoComplete="name" required disabled={demo} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
              <Field label={tx({ ko: "업무용 이메일", en: "Work email", ja: "業務用メール" })} htmlFor="em"><Input id="em" className="h-11" type="email" autoComplete="email" required disabled={demo} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
              <Field label={t("password")} htmlFor="pw" hint={tx({ ko: "8자 이상", en: "8+ characters", ja: "8文字以上" })}><Input id="pw" className="h-11" type="password" autoComplete="new-password" required disabled={demo} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
              <Button type="submit" size="lg" variant="navy" className="h-12 w-full text-[16px]" disabled={demo || busy || !s.config.liveReady}>{busy ? tx({ ko: "처리 중…", en: "Creating…", ja: "処理中…" }) : tx({ ko: "가입하고 시작하기", en: "Create account", ja: "登録して始める" })}</Button>
              <p className="text-[14px] leading-relaxed text-muted-foreground">{tx({ ko: "회사 정보는 가입 후 단계별로 입력합니다. 운영팀 확인 후 상대에게 공개됩니다.", en: "You'll add company details step by step after sign-up. Your profile is shown to others after our team reviews it.", ja: "会社情報は登録後に順番に入力します。運営チームの確認後に公開されます。" })}</p>
              <p className="text-[15px] text-muted-foreground">{t("haveAccount")} <Link className="font-medium text-primary hover:underline" href="/login">{t("login")}</Link></p>
            </form>
          </div>
          <aside className="relative hidden min-h-[640px] lg:block" aria-label={tx({ ko: "가입 후 진행 순서", en: "What happens next", ja: "登録後の流れ" })}>
            <Image src={current.photo} alt="" fill sizes="640px" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/30 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-10 text-white">
              <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-white/70">{tx({ ko: "가입 후 6단계", en: "After sign-up: 6 steps", ja: "登録後の6ステップ" })}</p>
              <ol className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-[15px]">
                {setupSteps.map((x, i) => <li key={x} className="flex items-center gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-white/40 text-[12px] font-semibold">{i + 1}</span>{x}</li>)}
              </ol>
            </div>
          </aside>
        </div>
      )}
    </AuthFrame>
  );
}
