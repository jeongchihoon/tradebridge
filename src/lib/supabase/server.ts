import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/config/env";

/** User-scoped client (RLS applies). Used to resolve the authenticated user from cookies. */
export async function createSupabaseUserClient(): Promise<SupabaseClient> {
  const store = await cookies();
  return createServerClient(env.supabaseUrl, env.supabasePublishableKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => { try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* called from a Server Component */ } },
    },
  });
}

/**
 * Service-role client. SERVER ONLY. Used by repositories after the service layer has
 * performed authorization; RLS policies protect any direct access with the publishable key.
 */
let admin: SupabaseClient | null = null;
export function createSupabaseServiceClient(): SupabaseClient {
  admin ??= createClient(env.supabaseUrl, env.supabaseSecretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}
