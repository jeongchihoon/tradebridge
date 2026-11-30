import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * LIVE only: refreshes the Supabase auth session cookie on each request (per @supabase/ssr guidance).
 * DEMO: no-op. Route protection itself is enforced in API handlers + RLS, not here.
 */
export async function proxy(req: NextRequest) {
  const res = NextResponse.next({ request: req });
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
