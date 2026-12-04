import { redirect } from "next/navigation";
import { LoginView, type LoginNotice } from "@/features/auth/login-view";
import { isDemoEntry } from "@/features/auth/demo-entries";
export const metadata = { title: "Sign in" };

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function Page({ searchParams }: { searchParams: Search }) {
  const q = await searchParams;
  // Supabase confirmation / reset links return here with a one-time code: exchange it on the server (PKCE).
  const code = one(q.code);
  if (code) redirect(`/auth/callback?code=${encodeURIComponent(code)}`);
  // Supabase reports a failed or expired link with ?error=…&error_code=otp_expired
  const raw = one(q.notice) ?? (one(q.error) || one(q.error_code) ? "link" : undefined);
  const notice: LoginNotice = raw === "verified" || raw === "link" ? raw : null;
  // One-click DEMO entry links (/login?demo=seller|buyer|new-seller|new-buyer|admin). The view ignores it outside DEMO.
  const demo = one(q.demo);
  const demoEntry = isDemoEntry(demo) ? demo : null;
  return <LoginView notice={notice} emailPreview={one(q.view) === "email"} demoEntry={demoEntry} />;
}
