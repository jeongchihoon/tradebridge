"use client";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, Building2, Check, Globe2 } from "lucide-react";
import { toast } from "sonner";
import { useSession, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, Field, Input } from "@/components/ui/primitives";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { AuthFrame } from "./auth-frame";

type SignupRole = "EXPORTER" | "BUYER";
const asRole = (v: string | null): SignupRole | null => (v === "BUYER" || v === "EXPORTER" ? v : null);

/** Sign-up: the role comes first (brand or buyer), then only name, work email and password. */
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

  const roles: { value: SignupRole; icon: typeof Building2; title: string; body: string; points: string[] }[] = [
    {
      value: "EXPORTER", icon: Building2,
      title: tx({ ko: "브랜드 · 수출기업입니다", en: "I am a Brand / Seller", ja: "ブランド・輸出企業です" }),
      body: tx({ ko: "한국 화장품 브랜드로 해외 바이어를 찾고 미팅합니다.", en: "A Korean beauty brand looking for overseas buyers.", ja: "海外バイヤーを探す韓国の化粧品ブランドです。" }),
      points: [tx({ ko: "조건에 맞는 바이어 추천", en: "Buyer recommendations", ja: "バイヤーの推薦" }), tx({ ko: "AI 통역 화상 미팅", en: "AI-interpreted meetings", ja: "AI通訳つき商談" })],
    },
    {
      value: "BUYER", icon: Globe2,
      title: tx({ ko: "해외 바이어입니다", en: "I am a Buyer", ja: "バイヤーです" }),
      body: tx({ ko: "한국 브랜드를 찾아 소싱하는 해외 유통사·리테일러입니다.", en: "A distributor or retailer sourcing Korean brands.", ja: "韓国ブランドを仕入れる海外の卸・小売企業です。" }),
      points: [tx({ ko: "확인된 브랜드 탐색", en: "Reviewed brands", ja: "確認済みブランドの探索" }), tx({ ko: "내 시간대로 미팅", en: "Meetings in your time zone", ja: "自分のタイムゾーンで商談" })],
    },
  ];
  const current = roles.find((r) => r.value === role);

  return (
    <AuthFrame>
      <div className="mx-auto max-w-3xl">
        {demo && (
          <div className="mb-6 rounded-lg border border-warning/40 bg-warning-soft p-4 text-[15px] text-warning">
            {tx({ ko: "DEMO 모드에서는 실제 회원가입이 비활성화되어 있습니다. 데모 계정으로 입장하세요.", en: "Real sign-up is disabled in DEMO mode. Use a demo account instead.", ja: "DEMOモードでは実際の会員登録はできません。デモアカウントでお入りください。" })}
            <div className="mt-3"><Button size="sm" asChild><Link href="/login">{t("demoTitle")}</Link></Button></div>
          </div>
        )}

        {done ? (
          <Card className="mx-auto max-w-md"><CardContent className="space-y-3 p-8 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-success-soft text-success"><Check className="size-6" aria-hidden /></span>
            <h1 className="text-xl font-semibold">{tx({ ko: "메일을 확인해 주세요", en: "Check your email", ja: "メールをご確認ください" })}</h1>
            <p className="text-[15px] text-muted-foreground">{t("checkEmail")}</p>
          </CardContent></Card>
        ) : !current ? (
          <section aria-labelledby="signup-role-title">
            <p className="text-sm font-medium text-muted-foreground">{tx({ ko: "1/2단계", en: "Step 1 of 2", ja: "ステップ 1/2" })}</p>
            <h1 id="signup-role-title" className="mt-1 text-[28px] font-bold tracking-tight text-navy">{tx({ ko: "어떤 회사이신가요?", en: "Which describes you?", ja: "どちらに当てはまりますか？" })}</h1>
            <div className="mt-8 grid gap-4 sm:grid-cols-2" role="list">
              {roles.map((r) => (
                <button key={r.value} type="button" role="listitem" data-testid={`signup-role-${r.value}`} onClick={() => choose(r.value)}
                  className="group flex flex-col rounded-2xl border bg-card p-6 text-left transition-colors hover:border-primary focus-visible:border-primary">
                  <span className="flex size-12 items-center justify-center rounded-xl bg-navy-soft text-navy group-hover:bg-primary-soft group-hover:text-primary"><r.icon className="size-6" aria-hidden /></span>
                  <span className="mt-5 text-[19px] font-semibold">{r.title}</span>
                  <span className="mt-1.5 text-[15px] text-muted-foreground">{r.body}</span>
                  <span className="mt-5 space-y-1.5">{r.points.map((p) => <span key={p} className="flex items-center gap-2 text-[15px]"><Check className="size-4 text-success" aria-hidden />{p}</span>)}</span>
                </button>
              ))}
            </div>
            <p className="mt-8 text-center text-[15px] text-muted-foreground">{t("haveAccount")} <Link className="font-medium text-primary hover:underline" href="/login">{t("login")}</Link></p>
          </section>
        ) : (
          <Card className="mx-auto max-w-md">
            <CardContent className="p-6 sm:p-8">
              <button type="button" onClick={() => setRole(null)} className="-ml-1 inline-flex items-center gap-1 rounded px-1 text-sm text-muted-foreground hover:text-foreground">
                <ArrowLeft className="size-4" aria-hidden />{tx({ ko: "유형 다시 선택", en: "Change type", ja: "種類を選び直す" })}
              </button>
              <p className="mt-4 text-sm font-medium text-muted-foreground">{tx({ ko: "2/2단계", en: "Step 2 of 2", ja: "ステップ 2/2" })}</p>
              <h1 ref={heading} tabIndex={-1} className="mt-1 text-[24px] font-bold tracking-tight text-navy">{tx({ ko: "계정 만들기", en: "Create your account", ja: "アカウント作成" })}</h1>
              <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-navy-soft px-3 py-1 text-sm font-medium text-navy" data-testid="signup-role-chosen"><current.icon className="size-4" aria-hidden />{current.title}</p>
              <form className="mt-6 space-y-4" onSubmit={submit}>
                <Field label={t("fullName")} htmlFor="fn"><Input id="fn" autoComplete="name" required disabled={demo} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
                <Field label={tx({ ko: "업무용 이메일", en: "Work email", ja: "業務用メール" })} htmlFor="em"><Input id="em" type="email" autoComplete="email" required disabled={demo} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
                <Field label={t("password")} htmlFor="pw" hint={tx({ ko: "8자 이상", en: "8+ characters", ja: "8文字以上" })}><Input id="pw" type="password" autoComplete="new-password" required disabled={demo} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
                <Button type="submit" size="lg" className={cn("w-full")} disabled={demo || busy || !s.config.liveReady}>{busy ? tx({ ko: "처리 중…", en: "Creating…", ja: "処理中…" }) : tx({ ko: "가입하고 시작하기", en: "Create account", ja: "登録して始める" })}</Button>
                <p className="text-sm text-muted-foreground">{tx({ ko: "회사 정보는 가입 후 단계별로 입력합니다. 운영팀 확인 후 상대에게 공개됩니다.", en: "You'll add company details step by step after sign-up. Your profile is shown to others after our team reviews it.", ja: "会社情報は登録後に順番に入力します。運営チームの確認後に公開されます。" })}</p>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </AuthFrame>
  );
}
