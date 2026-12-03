"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Building2, Globe2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useMounted, useSession, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, CardHeader, CardTitle, Field, Input, Select } from "@/components/ui/primitives";
import type { Role } from "@/types/domain";
import { AuthFrame } from "./auth-frame";
import { countryName } from "@/config/catalog";
import { LocalTestLogin } from "./local-test-login";

export function LoginView() {
  const t = useTranslations("auth");
  const tr = useTranslations("roles");
  const tx = useTx();
  const s = useSession();
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const mounted = useMounted();
  const snap = mounted && s.demoData ? s.demoData() : null;
  const profiles = snap?.profiles ?? [];
  const [chosen, setPicked] = React.useState<Partial<Record<Role, string>>>({});
  const picked = (role: Role) => chosen[role] || profiles.find((x) => x.role === role)?.id || "";

  const enter = (role: Role) => { s.loginDemo?.(picked(role)); router.push("/app"); router.refresh(); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await s.loginLive?.(email, password); router.push("/app"); router.refresh(); }
    catch (err) { toast.error((err as Error).message); }
    finally { setBusy(false); }
  };

  const roleCards: { role: Role; icon: typeof Building2; desc: { ko: string; en: string } }[] = [
    { role: "EXPORTER", icon: Building2, desc: { ko: "국내 화장품 브랜드로 제품을 등록하고 바이어를 찾습니다.", en: "List products as a Korean brand and find buyers." } },
    { role: "BUYER", icon: Globe2, desc: { ko: "해외 바이어로 한국 브랜드를 탐색하고 미팅을 진행합니다.", en: "Source Korean brands and meet them as a buyer." } },
    { role: "ADMIN", icon: ShieldCheck, desc: { ko: "승인, 매칭, 보상, 용어 사전을 운영합니다.", en: "Run approvals, matching, rewards and the glossary." } },
  ];

  // LIVE sign-in: white form + black brand image.
  if (s.config.mode !== "demo") return (
    <AuthFrame art="plinth" side={<p className="max-w-[340px] text-[22px] font-semibold leading-snug tracking-[-0.01em]">{tx({ ko: "다시 오신 것을 환영합니다. 하던 일을 이어서 하세요.", en: "Welcome back. Pick up where you left off.", ja: "おかえりなさい。続きから始めましょう。" })}</p>}>
      <h1 className="text-[32px] font-semibold tracking-[-0.03em] sm:text-[36px]">{t("login")}</h1>
      <p className="mt-2 text-[16px] text-muted-foreground">{tx({ ko: "가입한 업무용 이메일로 로그인하세요.", en: "Sign in with your work email.", ja: "登録した業務用メールでログインしてください。" })}</p>
      <form className="mt-10 space-y-6" onSubmit={submit}>
        <Field label={t("email")} htmlFor="email"><Input id="email" type="email" autoComplete="email" required className="h-[52px] text-[16px]" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label={t("password")} htmlFor="password"><Input id="password" type="password" autoComplete="current-password" required className="h-[52px] text-[16px]" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <Button type="submit" size="xl" className="h-[54px] w-full text-[16px]" loading={busy} disabled={!s.config.liveReady}>{t("login")}</Button>
        <p className="text-center text-[15px] text-muted-foreground">{t("noAccount")} <Link className="font-medium text-foreground underline-offset-4 hover:underline" href="/signup">{t("signup")}</Link></p>
      </form>
      <LocalTestLogin />
    </AuthFrame>
  );

  return (
    <AuthFrame>
      {s.config.mode === "demo" ? (
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("demoTitle")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("demoDesc")}</p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {roleCards.map(({ role, icon: Icon, desc }) => (
              <Card key={role} data-testid={`demo-role-${role}`}>
                <CardHeader>
                  <div className="flex items-center justify-between"><CardTitle className="flex items-center gap-2"><Icon className="size-4 text-primary" />{tr(role)}</CardTitle><Badge tone="demo">DEMO</Badge></div>
                  <p className="text-xs text-muted-foreground">{tx(desc)}</p>
                </CardHeader>
                <CardContent className="space-y-3">
                  {role !== "ADMIN" && (
                    <Field label={t("persona")} htmlFor={`persona-${role}`}>
                      <Select id={`persona-${role}`} value={picked(role)} onChange={(e) => setPicked({ ...chosen, [role]: e.target.value })}>
                        {profiles.filter((p) => p.role === role).map((p) => {
                          return <option key={p.id} value={p.id}>{personaLabel(p.id)}</option>;
                        })}
                      </Select>
                    </Field>
                  )}
                  <Button className="w-full" onClick={() => enter(role)} disabled={!picked(role)}>{t("enter")}</Button>
                </CardContent>
              </Card>
            ))}
          </div>
          <p className="mt-6 text-xs text-muted-foreground">{tx({ ko: "여러 탭에서 서로 다른 역할로 입장해 거래 흐름 전체를 확인할 수 있습니다. 데이터는 이 브라우저의 localStorage에 저장됩니다.", en: "Open several tabs with different roles to walk through the whole deal flow. Data is stored in this browser's localStorage." })}</p>
        </div>
      ) : null}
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
