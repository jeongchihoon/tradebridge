"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useSession, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/fields";
import { Field } from "@/components/ui/primitives";
import { AuthFrame } from "./auth-frame";
import { passwordProblems, type AuthIssue } from "./auth-errors";
import { AuthNotice, toIssue, useAuthMessage } from "./auth-kit";

/** New password after a reset link (/auth/callback signs the user in first). Without a session the link is treated as expired. */
export function ResetPasswordView() {
  const t = useTranslations("auth");
  const tx = useTx();
  const s = useSession();
  const router = useRouter();
  const message = useAuthMessage();
  const [hasSession, setHasSession] = React.useState<boolean | null>(null);
  const [pw, setPw] = React.useState("");
  const [pw2, setPw2] = React.useState("");
  const [touched, setTouched] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [issue, setIssue] = React.useState<AuthIssue | null>(null);
  const inFlight = React.useRef(false);

  React.useEffect(() => {
    let live = true;
    (s.hasAuthSession?.() ?? Promise.resolve(false)).then((v) => { if (live) setHasSession(v); }).catch(() => live && setHasSession(false));
    return () => { live = false; };
  }, [s]);

  const problems = passwordProblems(pw);
  const mismatch = pw2.length > 0 && pw !== pw2;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setTouched(true);
    if (problems.length || pw !== pw2 || inFlight.current) return;
    inFlight.current = true; setBusy(true); setIssue(null);
    try { await s.updatePassword?.(pw); toast.success(tx({ ko: "새 비밀번호로 바꿨습니다.", en: "Your password was changed.", ja: "パスワードを変更しました。" })); router.push("/app"); router.refresh(); }
    catch (err) { setIssue(toIssue(err)); }
    finally { inFlight.current = false; setBusy(false); }
  };

  return (
    <AuthFrame scene="login">
      <h1 className="text-[32px] font-semibold tracking-[-0.03em]">{tx({ ko: "새 비밀번호 정하기", en: "Set a new password", ja: "新しいパスワードの設定" })}</h1>
      {hasSession === false ? (
        <div className="mt-8 space-y-6">
          <AuthNotice tone="danger" testId="reset-expired">{message("link_invalid")}</AuthNotice>
          <Button asChild size="lg"><Link href="/login">{t("login")}</Link></Button>
        </div>
      ) : (
        <form className="mt-8 space-y-6" onSubmit={submit}>
          {issue && <AuthNotice tone="danger">{message(issue)}</AuthNotice>}
          <Field label={tx({ ko: "새 비밀번호", en: "New password", ja: "新しいパスワード" })} htmlFor="new-pw"
            hint={tx({ ko: "8자 이상, 다른 서비스에서 쓰지 않는 비밀번호", en: "At least 8 characters, not used on other services", ja: "8文字以上、他のサービスで使っていないもの" })}
            error={touched && problems.includes("length") ? tx({ ko: "8자 이상 입력해 주세요.", en: "Use at least 8 characters.", ja: "8文字以上入力してください。" }) : touched && problems.includes("spaces") ? tx({ ko: "앞뒤 공백은 쓸 수 없습니다.", en: "No spaces at the start or end.", ja: "前後に空白は使えません。" }) : undefined}>
            <PasswordField id="new-pw" autoComplete="new-password" required value={pw} invalid={touched && problems.length > 0} onChange={(e) => setPw(e.target.value)} disabled={hasSession === null} />
          </Field>
          <Field label={tx({ ko: "새 비밀번호 확인", en: "Confirm new password", ja: "新しいパスワード（確認）" })} htmlFor="new-pw2" error={mismatch ? tx({ ko: "두 비밀번호가 다릅니다.", en: "The passwords don't match.", ja: "パスワードが一致しません。" }) : undefined}>
            <PasswordField id="new-pw2" autoComplete="new-password" required value={pw2} invalid={mismatch} onChange={(e) => setPw2(e.target.value)} disabled={hasSession === null} />
          </Field>
          <Button type="submit" size="xl" className="h-[54px] w-full text-[16px]" loading={busy} disabled={hasSession !== true}>{tx({ ko: "비밀번호 바꾸기", en: "Change password", ja: "パスワードを変更" })}</Button>
        </form>
      )}
    </AuthFrame>
  );
}
