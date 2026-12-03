/**
 * Plain-language auth messages. Supabase's own English error text is never shown to users.
 * Messages never reveal whether an account exists (the same text for a wrong email and a wrong password).
 * Pure functions (no React) so they are unit-tested in tests/auth.test.ts.
 */
export type AuthIssue =
  | "invalid_credentials" | "email_not_confirmed" | "rate_limited" | "weak_password" | "signup_disabled"
  | "network" | "profile_unavailable" | "link_invalid" | "same_password" | "unknown";

type T3 = { ko: string; en: string; ja: string };

/** Maps a Supabase auth error (code / status / message) to one of our issues. */
export function classifyAuthError(err: unknown): AuthIssue {
  const e = (err ?? {}) as { code?: string; status?: number; message?: string; name?: string };
  const code = (e.code ?? "").toLowerCase();
  const msg = (e.message ?? "").toLowerCase();
  if (code === "profile_unavailable") return "profile_unavailable";
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) return "invalid_credentials";
  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) return "email_not_confirmed";
  if (code.startsWith("over_") || e.status === 429 || msg.includes("rate limit") || msg.includes("security purposes")) return "rate_limited";
  if (code === "weak_password" || msg.includes("password should")) return "weak_password";
  if (code === "same_password") return "same_password";
  if (code === "signup_disabled" || code === "email_provider_disabled") return "signup_disabled";
  if (code === "otp_expired" || code === "flow_state_expired" || code === "bad_code_verifier" || code === "flow_state_not_found") return "link_invalid";
  if (e.name === "TypeError" || msg.includes("failed to fetch") || msg.includes("network")) return "network";
  return "unknown";
}

export const AUTH_MESSAGES: Record<AuthIssue, T3> = {
  invalid_credentials: { ko: "이메일 또는 비밀번호가 맞지 않습니다. 다시 확인하거나 비밀번호를 재설정해 주세요.", en: "The email or password doesn't match. Check them, or reset your password.", ja: "メールアドレスまたはパスワードが一致しません。確認するか、パスワードを再設定してください。" },
  email_not_confirmed: { ko: "아직 이메일 확인이 끝나지 않았습니다. 받은 메일의 확인 링크를 눌러 주세요. 메일이 없으면 아래에서 다시 보낼 수 있습니다.", en: "Your email isn't confirmed yet. Open the link in the confirmation email — or send it again below.", ja: "メール確認が完了していません。確認メールのリンクを開いてください。届いていない場合は下から再送できます。" },
  rate_limited: { ko: "짧은 시간에 요청이 많았습니다. 1분쯤 뒤에 다시 시도해 주세요.", en: "Too many attempts in a short time. Please try again in about a minute.", ja: "短時間に試行が多すぎます。1分ほどおいて再度お試しください。" },
  weak_password: { ko: "더 안전한 비밀번호가 필요합니다. 8자 이상, 다른 곳에서 쓰지 않는 비밀번호로 정해 주세요.", en: "Please choose a stronger password: at least 8 characters, not used elsewhere.", ja: "より安全なパスワードが必要です。8文字以上で、他で使っていないものにしてください。" },
  same_password: { ko: "이전과 다른 비밀번호를 입력해 주세요.", en: "Please choose a password different from your current one.", ja: "以前と異なるパスワードを入力してください。" },
  signup_disabled: { ko: "지금은 새 가입을 받지 않습니다. 운영팀에 문의해 주세요.", en: "Sign-up is currently closed. Please contact us.", ja: "現在、新規登録を受け付けていません。お問い合わせください。" },
  network: { ko: "인터넷 연결을 확인한 뒤 다시 시도해 주세요. 입력한 내용은 그대로 있습니다.", en: "Check your connection and try again. What you typed is still here.", ja: "接続を確認して再度お試しください。入力内容はそのまま残っています。" },
  profile_unavailable: { ko: "로그인은 되었지만 계정 정보를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요. 계속되면 운영팀에 알려 주세요.", en: "You're signed in, but we couldn't load your account. Refresh in a moment; if it keeps happening, let us know.", ja: "ログインはできましたが、アカウント情報を読み込めませんでした。しばらくして再読み込みしてください。" },
  link_invalid: { ko: "링크가 만료되었거나 이미 사용되었습니다. 새 링크를 받아 주세요.", en: "This link has expired or was already used. Please request a new one.", ja: "リンクの有効期限が切れたか、すでに使用されています。新しいリンクを取得してください。" },
  unknown: { ko: "처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.", en: "Something went wrong. Please try again in a moment.", ja: "処理できませんでした。しばらくして再度お試しください。" },
};

/**
 * Only same-site paths are allowed after an auth link (no open redirect): "/app/..." yes;
 * "//evil.com", "https://evil.com", "/\\evil.com" and anything not starting with a single "/" fall back.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/app"): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\") || /[\r\n]/.test(next)) return fallback;
  try {
    const u = new URL(next, "http://x.local");
    if (u.origin !== "http://x.local") return fallback;
    return u.pathname + u.search + u.hash;
  } catch { return fallback; }
}

/** Seconds before another confirmation email may be requested (Supabase allows one per 60s per address by default). */
export const RESEND_COOLDOWN_S = 60;

/** Minimum password rules shown before typing; Supabase project rules still apply on the server. */
export function passwordProblems(pw: string): ("length" | "spaces")[] {
  const out: ("length" | "spaces")[] = [];
  if (pw.length < 8) out.push("length");
  if (/^\s|\s$/.test(pw)) out.push("spaces");
  return out;
}
