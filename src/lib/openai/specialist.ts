import "server-only";
import OpenAI from "openai";
import { env } from "@/config/env";
import { AppError } from "@/lib/errors";
import { asrPromptFor, keepRepair, scrubUntranslated } from "@/features/translation/specialist-vocab";

/**
 * Specialist (accuracy-first) interpreting pipeline, server side:
 *   1. realtime TRANSCRIPTION session with a cosmetics/trade vocabulary prompt (browser connects by WebRTC)
 *   2. per-utterance translation with a cosmetics B2B interpreter instruction + glossary + recent context
 *   3. speech synthesis of the translation (played locally by the listener only)
 * The recognizer never receives a vocabulary LIST (it leaked into transcripts). It may receive one plain
 * context sentence (OPENAI_SPECIALIST_ASR_PROMPT=context, default), which measurably helps in noise; the
 * glossary itself is applied only during translation. Events are conversation.item.input_audio_transcription.*.
 */
/**
 * The recognizer detects the language itself. Forcing it (tried 2026-12-01) made it rewrite the OTHER person's
 * voice leaking into this mic as an invented sentence in the forced language ("We're looking for your product"
 * → "이 제품의 주요 성분은 무엇인가요?"). Lines in the wrong language for this speaker are dropped on the
 * client instead (`isOtherLanguage`), which removes that leak and keeps what the person really said.
 */
export async function createSpecialistTranscriptionSecret(safetyId: string) {
  const asrPrompt = asrPromptFor(env.specialistAsrPrompt);
  const res = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.openaiApiKey}`, "Content-Type": "application/json", "OpenAI-Safety-Identifier": safetyId },
    body: JSON.stringify({
      session: {
        type: "transcription",
        audio: {
          input: {
            // Keep ASR independent from the translation glossary. A comma-separated
            // vocabulary prompt caused the recognizer to transcribe that list as speech.
            transcription: { model: env.specialistTranscribeModel, ...(asrPrompt ? { prompt: asrPrompt } : {}) },
            // far_field = laptop / room microphones (OpenAI docs); near_field is for headsets and cut quiet
            // laptop speech. The sender's browser already removes noise and echo (WebRTC).
            noise_reduction: { type: "far_field" },
            // Semantic turn detection: a sentence ends when the thought is finished, not at every short pause.
            // "high" still cut a trailing list ("…toners or cream essence. | Serum, like that."); OpenAI's VAD
            // guide: high = cut as early as possible, medium/low = more room to keep talking.
            turn_detection: { type: "semantic_vad", eagerness: "medium" },
          },
        },
      },
    }),
  });
  const json = (await res.json().catch(() => null)) as { value?: string; expires_at?: number; error?: { message?: string } } | null;
  if (!res.ok || !json?.value) throw new AppError("UPSTREAM", `OpenAI transcription session failed (${res.status}) ${json?.error?.message ?? ""}`.trim());
  return { clientSecret: json.value, expiresAt: json.expires_at ?? null, model: env.specialistTranscribeModel };
}

const SYSTEM = `You are a professional interpreter for B2B cosmetics export meetings between Korean brands (exporters) and overseas buyers.
The input is a live speech-recognition transcript of ONE utterance and may contain mis-heard words.
1) Detect the spoken language (ko or en).
2) Repair recognition errors, but never invent:
   a. A garbled word may be repaired to a glossary term, a listed known recognition slip, or one of this meeting's names when it sounds alike (about one or two syllables or letters differ) AND the surrounding words fit that term (e.g. 히알루롱산 → 히알루론산 next to 보습; 때럼 → 세럼).
   b. Certification, regulatory and trade abbreviations are a closed set: CPNP, CGMP, GMP, ISO 22716, FDA, MoCRA, OEM, ODM, MOQ, SKU, FOB, CIF, EXW, DDP, T/T, L/C, SPF, PA. In a certification, regulation or trade context, an unknown abbreviation one or two letters away from one of these is that abbreviation (e.g. CMGP → CGMP).
   c. Any other word that is not a real word in that language and cannot be repaired by (a) or (b) must NOT be transliterated or turned into a made-up name. Keep it as heard followed by [?] in corrected_source, and write [?] in its place in the translation. Never pick an ordinary word from meaning alone.
3) Translate into the listener's language as a skilled business interpreter would: natural, polite, concise.
   - Into English: use the glossary's standard industry terms (e.g. 병풀 추출물 → Centella Asiatica extract, 단가 → unit price).
   - Into Korean: write product types, ingredients, claims and sales channels with the Korean terms Korean cosmetics professionals use (e.g. cleansing balm → 클렌징 밤, lotion → 로션, bakuchiol → 바쿠치올, online marketplace → 온라인 마켓플레이스). Do not leave such English words untranslated. Keep abbreviations (MOQ, FOB, CPNP, SKU) and this meeting's brand and product names as written.
4) Speak AS the speaker, in the first person, like a real interpreter. Never report speech ("they say…", "~라고 합니다", "~다고 합니다").
5) The utterance may be only a trailing piece of the speaker's previous sentence (extra list items, "like that", "and so on", "등등이요"), because speech recognition splits at pauses. Read it together with the recent conversation and translate it as that continuation (e.g. after "…toners or cream, essence." the piece "Serum, like that." → "세럼 같은 거요."). Never turn such a piece into a new statement or opinion, and repair sound-alike mishearings in it ("liked dat" → "like that").
Hard rules: keep every number, quantity, unit, price, currency, date, Incoterm and certification exactly; never add facts, opinions or politeness that changes meaning.
The translation must be written entirely in the listener's language: never copy words in the other language's script into it, except brand and product names and abbreviations; an unrepairable word becomes [?].
If the utterance is already in the listener's language, the translation is the corrected text unchanged.
Return JSON only, fields in this order: source_language, translation, corrected_source.`;

const SCHEMA = {
  type: "object", additionalProperties: false, required: ["source_language", "translation", "corrected_source"],
  // translation before corrected_source: the listener's text is streamed out the moment it is complete.
  properties: { source_language: { type: "string", enum: ["ko", "en"] }, translation: { type: "string" }, corrected_source: { type: "string" } },
} as const;

let client: OpenAI | null = null;
const openai = () => (client ??= new OpenAI({ apiKey: env.openaiApiKey }));

type Interpretation = { sourceLang: "ko" | "en"; correctedSource: string; translation: string };

/** Closed JSON string value of `key` in a partial JSON text, or null while it is still being written. */
function completedField(json: string, key: string): string | null {
  const m = new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(json);
  if (!m) return null;
  try { return JSON.parse(`"${m[1]}"`) as string; } catch { return null; }
}

/**
 * Translates one utterance. `onTranslation` fires as soon as the listener's text is complete (streamed),
 * before the repaired original is written, so captions and voice can start earlier.
 */
export async function translateUtterance(
  input: { meetingId: string; text: string; targetLang: "ko" | "en"; glossary: string; names: string[]; history: { speaker: string; text: string }[] },
  onTranslation?: (first: { sourceLang: "ko" | "en"; translation: string }) => void,
): Promise<Interpretation> {
  // The long part that is the same for every sentence of a meeting goes first so OpenAI's prompt cache can
  // reuse it (faster first token); only the short changing part follows.
  const meeting = [
    SYSTEM,
    input.names.length ? `This meeting's companies/brands/products: ${input.names.join(", ")}` : "",
    `Glossary (Korean = English):\n${input.glossary}`,
  ].filter(Boolean).join("\n\n");
  const user = [
    `Listener's language: ${input.targetLang === "ko" ? "Korean (ko)" : "English (en)"}`,
    input.history.length ? `Recent conversation (oldest first):\n${input.history.map((h) => `- ${h.speaker}: ${h.text}`).join("\n")}` : "",
    `Utterance transcript:\n${input.text}`,
  ].filter(Boolean).join("\n\n");
  const stream = await openai().responses.create({
    model: env.specialistModel,
    prompt_cache_key: `interp-${input.meetingId}`,
    ...(env.specialistModel.startsWith("gpt-5") || env.specialistModel.startsWith("gpt-6") ? { reasoning: { effort: env.specialistModel.startsWith("gpt-5") ? "none" : "low" } } : {}),
    input: [{ role: "system", content: meeting }, { role: "user", content: user }],
    text: { format: { type: "json_schema", name: "interpretation", schema: SCHEMA as unknown as Record<string, unknown>, strict: true } },
    stream: true,
  } as OpenAI.Responses.ResponseCreateParamsStreaming);
  let text = "";
  let sent = false;
  for await (const ev of stream) {
    if (ev.type !== "response.output_text.delta") continue;
    text += ev.delta;
    if (sent || !onTranslation) continue;
    const lang = completedField(text, "source_language");
    const tr = completedField(text, "translation");
    if ((lang === "ko" || lang === "en") && tr != null) {
      sent = true;
      onTranslation({ sourceLang: lang, translation: scrubUntranslated(tr.trim(), input.targetLang, input.names) });
    }
  }
  const out = JSON.parse(text) as { source_language: "ko" | "en"; corrected_source: string; translation: string };
  return { sourceLang: out.source_language, correctedSource: keepRepair(input.text, out.corrected_source), translation: scrubUntranslated(out.translation.trim(), input.targetLang, input.names) };
}

/** Same voice and style for every sentence so the interpreter never sounds like a different person. */
const VOICE_STYLE = {
  ko: "자연스러운 한국어 비즈니스 대화처럼, 사람이 말하듯 편안하고 따뜻한 톤으로 말해 주세요. 처음부터 끝까지 같은 목소리, 같은 보통 속도를 유지하고 빨라지지 마세요. 숫자와 제품명은 또렷하게 발음하세요.",
  en: "Speak like a friendly, natural business interpreter in a real conversation: warm and relaxed, not robotic. Keep the same voice and the same moderate pace from start to end; never speed up. Pronounce numbers and product names clearly.",
} as const;

/** Raw 24 kHz 16-bit mono PCM, streamed as it is generated so playback can start on the first chunk. */
export async function synthesizeSpeech(text: string, lang: "ko" | "en") {
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.openaiApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.ttsModel, voice: env.ttsVoice, input: text.slice(0, 1500), response_format: "pcm",
      // Style instructions only exist on the gpt-*-tts models.
      ...(env.ttsModel.startsWith("gpt-") ? { instructions: VOICE_STYLE[lang] } : {}),
    }),
  });
  if (!res.ok || !res.body) throw new AppError("UPSTREAM", `Speech synthesis failed (${res.status})`);
  return res.body;
}
