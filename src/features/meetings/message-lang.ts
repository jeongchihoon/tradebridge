/**
 * Which language version of a message each side reads. Pure (DEMO, LIVE, tests).
 * The exporter reads Korean; the buyer reads the non-Korean version. The other version stays one tap away.
 */
import type { MeetingMessage, Role } from "@/types/domain";

export const hasHangul = (s: string) => /[가-힣]/.test(s);

/** Whether a message written as `body` needs translating for a reader of `target` ("ko" or a buyer language). */
export function needsTranslation(body: string, target: string): boolean {
  if (!body.trim()) return false;
  return target === "ko" ? !hasHangul(body) : hasHangul(body);
}

export function pickVersion(m: Pick<MeetingMessage, "body" | "translation">, viewer: Role): { text: string; other: string | null; translated: boolean } {
  const t = m.translation?.text?.trim() ? m.translation : null;
  if (!t || viewer === "ADMIN") return { text: m.body, other: t?.text ?? null, translated: false };
  const bodyIsKo = hasHangul(m.body);
  const wantKo = viewer === "EXPORTER";
  const useTranslation = wantKo ? !bodyIsKo && t.lang === "ko" : bodyIsKo && t.lang !== "ko";
  return useTranslation ? { text: t.text, other: m.body, translated: true } : { text: m.body, other: t.text, translated: false };
}
