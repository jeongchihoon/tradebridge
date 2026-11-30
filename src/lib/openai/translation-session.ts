import "server-only";
import { env } from "@/config/env";
import { AppError } from "@/lib/errors";

/**
 * Mints a short-lived client secret for gpt-realtime-translate (WebRTC).
 * POST https://api.openai.com/v1/realtime/translations/client_secrets
 * The API key never leaves the server. The docs show the token as either `value`
 * or `client_secret` depending on the example, so both shapes are accepted.
 * VERIFICATION: requires OPENAI_API_KEY (not verified without keys).
 */
export async function createTranslationClientSecret(targetLang: "ko" | "en", safetyId: string) {
  const res = await fetch("https://api.openai.com/v1/realtime/translations/client_secrets", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.openaiApiKey}`, "Content-Type": "application/json", "OpenAI-Safety-Identifier": safetyId },
    body: JSON.stringify({
      session: {
        model: env.translationModel,
        audio: {
          input: { transcription: { model: env.transcriptionModel }, noise_reduction: { type: "near_field" } },
          output: { language: targetLang },
        },
      },
    }),
  });
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) throw new AppError("UPSTREAM", `OpenAI translation session failed (${res.status})`);
  const secret =
    (typeof json?.value === "string" && json.value) ||
    (typeof json?.client_secret === "string" && json.client_secret) ||
    ((json?.client_secret as { value?: string } | undefined)?.value ?? "");
  if (!secret) throw new AppError("UPSTREAM", "OpenAI response did not include a client secret");
  return { clientSecret: secret, expiresAt: (json?.expires_at as number | undefined) ?? null, model: env.translationModel };
}
