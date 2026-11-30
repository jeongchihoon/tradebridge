"use client";
import { createBrowserClient } from "@supabase/ssr";

/** Browser Supabase client — used for AUTH ONLY. Data goes through /api route handlers. */
export function createSupabaseBrowserClient(url: string, publishableKey: string) {
  return createBrowserClient(url, publishableKey);
}
