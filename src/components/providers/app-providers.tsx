"use client";
import { isTestPairActor } from "@/lib/testing-pair";
import * as React from "react";
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient, type UseQueryOptions } from "@tanstack/react-query";
import { toast, Toaster } from "sonner";
import { useLocale } from "next-intl";
import type { Actor, Profile, Role } from "@/types/domain";
import { localize, type Localized, type UiLocale } from "@/i18n/locales";
import type { PublicConfig } from "@/config/env";
import { createDemoClient, createLiveClient, type ApiClient } from "@/lib/api/client";
import type { OpInput, OpName, OpOutput } from "@/lib/api/operations";
import { getDemoSession, localSnapshotStore, onExternalDemoChange, resetDemoData, setDemoSession, subscribeDemoSession } from "@/lib/demo/store";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { AppError } from "@/lib/errors";
import type { DataSnapshot } from "@/lib/repositories/memory";

interface SessionValue {
  config: PublicConfig;
  client: ApiClient;
  actor: Actor | null;
  ready: boolean;
  /** DEMO only. Never available in LIVE (role switching cannot bypass auth). */
  loginDemo?: (profileId: string) => void;
  demoProfiles?: () => Profile[];
  demoData?: () => DataSnapshot;
  resetDemo?: () => void;
  loginLive?: (email: string, password: string) => Promise<void>;
  loginLocalTest?: (account: "1234" | "5678", password: string) => Promise<void>;
  signupLive?: (email: string, password: string, fullName: string, role: "EXPORTER" | "BUYER") => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const SessionCtx = React.createContext<SessionValue | null>(null);

export function setLocaleCookie(l: UiLocale) {
  document.cookie = `NEXT_LOCALE=${l}; path=/; max-age=31536000; samesite=lax`;
}

/** Exporters and admins work in Korean. Buyers read English, or keep Japanese if they chose it. */
function localeAfterLogin(role: Role): UiLocale {
  if (role !== "BUYER") return "ko";
  return typeof document !== "undefined" && document.documentElement.lang === "ja" ? "ja" : "en";
}

function profileToActor(p: Profile): Actor {
  return { userId: p.id, role: p.role, name: p.fullName, email: p.email, locale: p.locale, timezone: p.timezone, companyId: p.companyId ?? null, buyerId: p.buyerId ?? null };
}

const SERVER = "__server__";
const sessionSnapshot = () => getDemoSession()?.profileId ?? "";

function demoActor(): Actor | null {
  const id = getDemoSession()?.profileId;
  const p = id ? localSnapshotStore.read().profiles.find((x) => x.id === id) : null;
  return p ? profileToActor(p) : null;
}

/** Mounted flag without setState-in-effect (false during SSR/hydration, true after). */
export function useMounted() {
  return React.useSyncExternalStore(() => () => {}, () => true, () => false);
}

function DemoSession({ config, children }: { config: PublicConfig; children: React.ReactNode }) {
  const qc = useQueryClient();
  const sessionId = React.useSyncExternalStore(subscribeDemoSession, sessionSnapshot, () => SERVER);
  const ready = sessionId !== SERVER;
  // Bumped by refresh() so a profile change (e.g. the company created during setup) reaches the actor.
  const [version, setVersion] = React.useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const actor = React.useMemo(() => (ready ? demoActor() : null), [sessionId, ready, version]);
  // The client resolves the actor at call time so it is never stale.
  const client = React.useMemo(() => createDemoClient(demoActor), []);

  React.useEffect(() => onExternalDemoChange(() => { qc.invalidateQueries(); }), [qc]);

  const value: SessionValue = {
    config, client, actor, ready,
    loginDemo: (profileId) => {
      const p = localSnapshotStore.read().profiles.find((x) => x.id === profileId);
      if (p) setLocaleCookie(localeAfterLogin(p.role));
      qc.clear();
      setDemoSession(profileId);
    },
    demoProfiles: () => localSnapshotStore.read().profiles,
    demoData: () => localSnapshotStore.read(),
    resetDemo: () => { resetDemoData(); qc.invalidateQueries(); },
    logout: async () => { qc.clear(); setDemoSession(null); },
    refresh: async () => { setVersion((v) => v + 1); await qc.invalidateQueries(); },
  };
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}

function LiveSession({ config, children }: { config: PublicConfig; children: React.ReactNode }) {
  const qc = useQueryClient();
  const client = React.useMemo(() => createLiveClient(), []);
  const supabase = React.useMemo(() => (config.liveReady ? createSupabaseBrowserClient(config.supabaseUrl, config.supabasePublishableKey) : null), [config]);
  const [actor, setActor] = React.useState<Actor | null>(null);
  const [ready, setReady] = React.useState(!config.liveReady);

  const refresh = React.useCallback(async () => {
    if (!supabase) return;
    try {
      const me = await client.call("me", {});
      setActor(me.actor);
    } catch { setActor(null); }
    setReady(true);
  }, [client, supabase]);

  React.useEffect(() => {
    if (!supabase) return;
    void Promise.resolve().then(refresh);
    const { data } = supabase.auth.onAuthStateChange(() => { refresh(); qc.invalidateQueries(); });
    return () => data.subscription.unsubscribe();
  }, [refresh, supabase, qc]);

  const need = () => { if (!supabase) throw new AppError("NOT_CONFIGURED", "Supabase is not configured"); return supabase; };
  const value: SessionValue = {
    config, client, actor, ready, refresh,
    loginLocalTest: async (account, password) => {
      const result = await client.call("auth.localTestLogin", { account, password });
      // Synchronize the browser auth client as well as the server cookie, as in a normal sign-in.
      const { error } = await need().auth.setSession(result.session);
      if (error) throw new AppError("UNAUTHENTICATED", "임시 로그인 연결을 마치지 못했습니다. 다시 시도해 주세요.");
      qc.clear();
      setLocaleCookie(localeAfterLogin(result.role));
      await refresh();
    },
    loginLive: async (email, password) => {
      const { error } = await need().auth.signInWithPassword({ email, password });
      if (error) throw new AppError("UNAUTHENTICATED", error.message);
      await refresh();
    },
    signupLive: async (email, password, fullName, role) => {
      // role is stored in user metadata; the DB trigger only accepts EXPORTER/BUYER (never ADMIN).
      const { error } = await need().auth.signUp({ email, password, options: { data: { full_name: fullName, role }, emailRedirectTo: `${window.location.origin}/login` } });
      if (error) throw new AppError("VALIDATION", error.message);
    },
    logout: async () => {
      // Test accounts only: close the open test meeting so the next login starts clean (see endTestMeeting).
      if (isTestPairActor(actor)) await client.call("testing.endMeeting", {}).catch(() => undefined);
      await supabase?.auth.signOut(); setActor(null); qc.clear();
    },
  };
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}

export function AppProviders({ config, children }: { config: PublicConfig; children: React.ReactNode }) {
  const [qc] = React.useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: config.mode === "demo" ? 0 : 15_000, retry: config.mode === "demo" ? 0 : 1, refetchOnWindowFocus: config.mode === "live" } } }));
  const Session = config.mode === "demo" ? DemoSession : LiveSession;
  return (
    <QueryClientProvider client={qc}>
      <Session config={config}>{children}</Session>
      <Toaster position="top-right" richColors closeButton />
    </QueryClientProvider>
  );
}

export function useSession() {
  const v = React.useContext(SessionCtx);
  if (!v) throw new Error("useSession outside AppProviders");
  return v;
}

/** Typed query hook over the operations registry. */
export function useOp<N extends OpName>(name: N, input?: OpInput<N>, opts?: Partial<UseQueryOptions<OpOutput<N>, AppError>>) {
  const { client, actor } = useSession();
  return useQuery<OpOutput<N>, AppError>({
    queryKey: [name, input ?? {}, actor?.userId],
    queryFn: () => client.call(name, input),
    enabled: !!actor && (opts?.enabled ?? true),
    ...opts,
  });
}

/** Typed mutation hook. Invalidates all queries on success (simple and correct for MVP scale). */
export function useMutate<N extends OpName>(name: N, opts?: { success?: string; onSuccess?: (data: OpOutput<N>) => void; silent?: boolean }) {
  const { client } = useSession();
  const qc = useQueryClient();
  return useMutation<OpOutput<N>, AppError, OpInput<N>>({
    mutationFn: (input) => client.call(name, input),
    onSuccess: async (data) => {
      await qc.invalidateQueries();
      if (opts?.success) toast.success(opts.success);
      opts?.onSuccess?.(data);
    },
    onError: (e) => { if (!opts?.silent) toast.error(e.message); },
  });
}

/** Inline copy helper: tx({ ko: "...", en: "..." }). Japanese screens use `ja` if given, else the dictionary (i18n/ja.ts). */
export function useTx() {
  const locale = useLocale();
  return React.useCallback((l: Localized) => localize(l, locale), [locale]);
}
