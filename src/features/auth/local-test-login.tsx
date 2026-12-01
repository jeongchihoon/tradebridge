"use client";
import { useState, type FormEvent } from "react";
import { useMounted, useSession, useTx } from "@/components/providers/app-providers";
import { RoleName } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/primitives";

export function LocalTestLogin() {
  const tx = useTx();
  const mounted = useMounted();
  const session = useSession();
  const [account, setAccount] = useState<"1234" | "5678">("1234");
  const [password, setPassword] = useState("");
  const [destination, setDestination] = useState<"home" | "meeting" | "fresh">("home");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!session.config.localTestLogin) return null;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await session.loginLocalTest?.(account, password);
      // Home = use the app like a normal user. Meeting = both test accounts land in the same test meeting room.
      let target = "/app";
      if (destination !== "home") {
        try {
          const { meetingId } = await session.client.call("testing.quickMeeting", { fresh: destination === "fresh" });
          target = `/app/meetings/${meetingId}/room`;
        } catch { /* fall back to Home if the quick meeting is unavailable */ }
      }
      // Recreate the browser auth client from the newly issued server cookie.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- A new Supabase cookie needs a fresh browser auth client.
      window.location.assign(target);
    } catch {
      setError(tx({ ko: "로그인하지 못했습니다. 임시 비밀번호를 확인해 주세요. 여러 번 시도했다면 잠시 후 다시 해 주세요.", en: "Could not sign in. Check the temporary password. If you tried several times, wait before trying again." }));
    } finally { setBusy(false); }
  };
  return (
    <section className="mt-6 border-t pt-5">
      <h2 className="text-lg font-semibold">{tx({ ko: "실제 연결 테스트", en: "Live connection test" })}</h2>
      <p className="mt-1 text-[15px] text-muted-foreground">{tx({ ko: "임시 계정으로 실제 서비스를 써 볼 수 있습니다. '홈'은 일반 사용자처럼 쓰기, '테스트 회의 방'은 기업과 바이어가 같은 방으로 바로 들어가기입니다. 같은 컴퓨터라면 두 번째 역할은 시크릿 창에서 열어 주세요.", en: "Try the live service with a test account. 'Home' uses it like a normal user; 'Test meeting room' takes the company and the buyer straight into the same room. On one computer, open the second role in a private window." })}</p>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <Field label={tx({ ko: "임시 아이디", en: "Temporary account" })} htmlFor="test-account">
          <Select id="test-account" value={account} disabled={!mounted || busy} onChange={(event) => setAccount(event.target.value as "1234" | "5678")}>
            <option value="1234">1234 · <RoleName role="EXPORTER" /></option>
            <option value="5678">5678 · <RoleName role="BUYER" /></option>
          </Select>
        </Field>
        <Field label={tx({ ko: "임시 비밀번호", en: "Temporary password" })} htmlFor="test-password">
          <Input id="test-password" disabled={!mounted || busy} required type="password" autoComplete="off" value={password} onChange={(event) => setPassword(event.target.value)} />
        </Field>
        <Field label={tx({ ko: "로그인 후 갈 곳", en: "After sign-in" })} htmlFor="test-destination">
          <Select id="test-destination" data-testid="test-destination" value={destination} disabled={!mounted || busy} onChange={(event) => setDestination(event.target.value as "home" | "meeting" | "fresh")}>
            <option value="home">{tx({ ko: "홈 — 일반 사용자처럼 쓰기", en: "Home — use it like a normal user" })}</option>
            <option value="meeting">{tx({ ko: "테스트 회의 방 — 바로 미팅하기", en: "Test meeting room — meet right away" })}</option>
            <option value="fresh">{tx({ ko: "테스트 회의 방 — 새 회의로 시작 (이전 자막 없음)", en: "Test meeting room — start a new meeting (no earlier subtitles)", ja: "テスト商談ルーム — 新しい商談を開始（以前の字幕なし）" })}</option>
          </Select>
        </Field>
        {error && <p role="alert" className="text-[15px] text-danger">{error}</p>}
        <Button type="submit" className="w-full" disabled={!mounted || busy}>{busy ? tx({ ko: "로그인 중…", en: "Signing in…" }) : tx({ ko: "임시 계정으로 로그인", en: "Sign in with test account" })}</Button>
      </form>
    </section>
  );
}
