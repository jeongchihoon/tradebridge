import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  headers: new Map<string, string>(),
  env: { localTestLoginEnabled: true, localTestPassword: "test-code", testAccountPassword: "real-account-password" },
  role: "EXPORTER",
  signIn: vi.fn().mockResolvedValue({ error: null, data: { session: { access_token: "test-access", refresh_token: "test-refresh" } } }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => state.headers }));
vi.mock("@/config/env", () => ({ env: state.env }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseUserClient: async () => ({ auth: { signInWithPassword: state.signIn } }),
  createSupabaseServiceClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { role: state.role } }) }) }) }) }),
}));

describe("local Supabase test authentication", () => {
  beforeEach(() => {
    vi.resetModules();
    state.headers = new Map([["host", "localhost:3216"], ["origin", "http://localhost:3216"]]);
    state.env.localTestLoginEnabled = true;
    state.role = "EXPORTER";
    state.signIn.mockClear();
  });

  it("uses a real test account password on the server", async () => {
    const { localTestAuth } = await import("@/lib/supabase/local-test-auth");
    expect(await localTestAuth.signIn("1234", "test-code")).toEqual({ role: "EXPORTER", session: { access_token: "test-access", refresh_token: "test-refresh" } });
    expect(state.signIn).toHaveBeenCalledWith({ email: "exporter@tradebridge.test", password: "real-account-password" });
  });

  it.each(["disabled", "public-host", "cross-origin", "wrong-password", "wrong-role"])("blocks %s before authenticating", async (scenario) => {
    if (scenario === "disabled") state.env.localTestLoginEnabled = false;
    if (scenario === "public-host") state.headers.set("host", "tradebridge.example");
    if (scenario === "cross-origin") state.headers.set("origin", "https://other.example");
    if (scenario === "wrong-role") state.role = "ADMIN";
    const { localTestAuth } = await import("@/lib/supabase/local-test-auth");
    await expect(localTestAuth.signIn("1234", scenario === "wrong-password" ? "wrong" : "test-code")).rejects.toThrow();
    expect(state.signIn).not.toHaveBeenCalled();
  });

  it("throttles repeated unsuccessful login attempts", async () => {
    const { localTestAuth } = await import("@/lib/supabase/local-test-auth");
    for (let attempt = 0; attempt < 10; attempt++) await expect(localTestAuth.signIn("1234", "wrong")).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    await expect(localTestAuth.signIn("1234", "test-code")).rejects.toMatchObject({ code: "RATE_LIMITED" });
    expect(state.signIn).not.toHaveBeenCalled();
  });
});
