import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * LIVE only: refreshes the Supabase auth session cookie on each request (per @supabase/ssr guidance).
 * DEMO: no-op, except the English-only locale for /for-buyers. Route protection itself is enforced in API handlers + RLS, not here.
 */
export async function proxy(req: NextRequest) {
  // The buyer-only page (/for-buyers) is in English only (user decision 2026-12-06): render it, and the demo it opens, in English.
  const buyerPage = req.nextUrl.pathname === "/for-buyers";
  if (buyerPage) req.cookies.set("NEXT_LOCALE", "en");
  const res = NextResponse.next({ request: req });
  if (buyerPage) res.cookies.set("NEXT_LOCALE", "en", { path: "/", maxAge: 31536000, sameSite: "lax" });
  if (process.env.APP_MODE !== "live" || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return res;
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => list.forEach(({ name, value, options }) => res.cookies.set(name, value, options)),
    },
  });
  await supabase.auth.getUser();
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|demo/|logo.svg|icon.svg).*)"] };
