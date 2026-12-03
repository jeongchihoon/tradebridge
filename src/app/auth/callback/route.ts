import { NextResponse, type NextRequest } from "next/server";
import { getAppMode } from "@/config/env";
import { createSupabaseUserClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/features/auth/auth-errors";

/**
 * Email links (sign-up confirmation, password reset) land here with a one-time PKCE code.
 * The code is exchanged on the server so the session cookie is set before the app loads.
 * Only same-site paths are followed afterwards (no open redirect). Nothing from the request is logged.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const to = (path: string) => NextResponse.redirect(new URL(path, url.origin));
  if (getAppMode() !== "live") return to("/login");
  const code = url.searchParams.get("code");
  if (!code) return to("/login?notice=link");

  const supabase = await createSupabaseUserClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return to("/login?notice=link");

  // A reset request from this browser marks the next link as "set a new password".
  if (req.cookies.get("tb_pw_reset")?.value === "1") {
    const res = to("/reset-password");
    res.cookies.set("tb_pw_reset", "", { path: "/", maxAge: 0 });
    return res;
  }
  return to(safeNextPath(url.searchParams.get("next"), "/app"));
}
