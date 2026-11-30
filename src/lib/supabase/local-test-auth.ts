import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { env } from "@/config/env";
import { AppError } from "@/lib/errors";
import type { LocalTestAuthProvider } from "@/lib/providers/types";
import { createSupabaseServiceClient, createSupabaseUserClient } from "./server";

const attempts = new Map<string, { count: number; until: number }>();

/** Explicit local test entry into the existing test accounts, with ordinary Supabase cookies. */
export const localTestAuth: LocalTestAuthProvider = {
  async signIn(account, password) {
    const requestHeaders = await headers();
    const host = requestHeaders.get("host") ?? "";
    const origin = requestHeaders.get("origin");
    const hostname = new URL(`http://${host || "invalid"}`).hostname;
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
    if (!env.localTestLoginEnabled || !env.localTestPassword || !env.testAccountPassword || !(local || env.hostedTestLoginAllowed) || !origin || new URL(origin).host !== host) {
      throw new AppError("FORBIDDEN", "임시 로그인은 테스트용으로 허용된 화면에서만 사용할 수 있습니다.");
    }
    const previous = attempts.get(account);
    const attempt = previous && previous.until > Date.now() ? previous : { count: 0, until: Date.now() + 600000 };
    attempts.set(account, attempt);
    if (++attempt.count > 10) throw new AppError("RATE_LIMITED", "로그인 시도가 많습니다. 잠시 후 다시 시도해 주세요.");
    const hash = (text: string) => createHash("sha256").update(text).digest();
    if (!timingSafeEqual(hash(password), hash(env.localTestPassword))) throw new AppError("UNAUTHENTICATED", "임시 아이디와 비밀번호를 확인해 주세요.");
    const email = account === "1234" ? "exporter@tradebridge.test" : "buyer@tradebridge.test";
    const role = account === "1234" ? "EXPORTER" : "BUYER";
    const { data: profile } = await createSupabaseServiceClient().from("profiles").select("role").eq("email", email).maybeSingle();
    if (profile?.role !== role) throw new AppError("FORBIDDEN", "테스트 계정 설정을 확인해 주세요.");
    const client = await createSupabaseUserClient();
    const { data, error } = await client.auth.signInWithPassword({ email, password: env.testAccountPassword });
    if (error || !data.session) throw new AppError("UNAUTHENTICATED", "테스트 계정에 로그인하지 못했습니다. 운영팀에 문의해 주세요.");
    return { role, session: { access_token: data.session.access_token, refresh_token: data.session.refresh_token } };
  },
};
