"use client";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useSession, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, Field, Input, Select } from "@/components/ui/primitives";
import { AuthFrame } from "./auth-frame";

export function SignupView() {
  const t = useTranslations("auth");
  const tr = useTranslations("roles");
  const tx = useTx();
  const s = useSession();
  const params = useSearchParams();
  const [role, setRole] = React.useState<"EXPORTER" | "BUYER">(params.get("role") === "BUYER" ? "BUYER" : "EXPORTER");
  const [form, setForm] = React.useState({ fullName: "", email: "", password: "" });
  const [done, setDone] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const demo = s.config.mode === "demo";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) { toast.error(tx({ ko: "비밀번호는 8자 이상이어야 합니다.", en: "Password must be at least 8 characters." })); return; }
    setBusy(true);
    try { await s.signupLive?.(form.email, form.password, form.fullName, role); setDone(true); }
    catch (err) { toast.error((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <AuthFrame>
      <Card className="mx-auto max-w-md">
        <CardHeader><CardTitle className="text-base">{t("signup")}</CardTitle></CardHeader>
        <CardContent>
          {demo && (
            <div className="mb-4 rounded-md border border-warning/40 bg-warning-soft p-3 text-sm text-warning">
              {tx({ ko: "DEMO 모드에서는 실제 회원가입이 비활성화되어 있습니다. 데모 계정으로 입장하세요.", en: "Real sign-up is disabled in DEMO mode. Use a demo account instead." })}
              <div className="mt-2"><Button size="sm" asChild><Link href="/login">{t("demoTitle")}</Link></Button></div>
            </div>
          )}
          {done ? <p className="text-sm">{t("checkEmail")}</p> : (
            <form className="space-y-4" onSubmit={submit}>
              <Field label={t("role")} htmlFor="role">
                <Select id="role" value={role} onChange={(e) => setRole(e.target.value as "EXPORTER" | "BUYER")} disabled={demo}>
                  <option value="EXPORTER">{tr("EXPORTER")}</option>
                  <option value="BUYER">{tr("BUYER")}</option>
                </Select>
              </Field>
              <Field label={t("fullName")} htmlFor="fn"><Input id="fn" required disabled={demo} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
              <Field label={t("email")} htmlFor="em"><Input id="em" type="email" required disabled={demo} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
              <Field label={t("password")} htmlFor="pw" hint={tx({ ko: "8자 이상", en: "8+ characters" })}><Input id="pw" type="password" autoComplete="new-password" required disabled={demo} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
              <p className="text-xs text-muted-foreground">{t("adminNote")}</p>
              <Button type="submit" className="w-full" disabled={demo || busy || !s.config.liveReady}>{t("signup")}</Button>
              <p className="text-center text-sm text-muted-foreground">{t("haveAccount")} <Link className="text-accent hover:underline" href="/login">{t("login")}</Link></p>
            </form>
          )}
        </CardContent>
      </Card>
    </AuthFrame>
  );
}
