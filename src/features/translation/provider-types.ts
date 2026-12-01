import type { Locale, Role } from "@/types/domain";

export type TranslationState = "CONNECTING" | "CONNECTED" | "TRANSLATING" | "DELAYED" | "RECONNECTING" | "DISCONNECTED" | "ERROR" | "DISABLED";

export interface LiveCaption { speakerRole: Role; sourceLang: Locale; source: string; translated: string; final: boolean }

export interface FinalSegment { speakerRole: Role; sourceLang: Locale; sourceText: string; translatedText: string; offsetMs: number }

/** What is happening with one speaker's voice: talking now, finished and being translated, or nothing. */
export type SpeakerActivity = "idle" | "speaking" | "translating";

export interface TranslationEvents {
  activity: (speakerRole: Role, a: SpeakerActivity) => void;
  /** The piece of translation being spoken right now (on-video subtitle follows the voice). */
  subtitle: (s: { speakerRole: Role; text: string }) => void;
  state: (s: TranslationState, detail?: string) => void;
  caption: (c: LiveCaption | null) => void;
  segment: (s: FinalSegment) => void;
  /** Text just recognized from the counterpart's mic (shared so they can drop their own voice coming back). */
  heard: (text: string) => void;
  /** Translated speech to be played LOCALLY only (never published, never re-translated). */
  audio: (track: MediaStreamTrack) => void;
}

export interface StartOptions {
  meetingId: string;
  /** The counterpart's ORIGINAL mic track. DEMO ignores it. */
  inputTrack: MediaStreamTrack | null;
  /** Language spoken by the counterpart; output goes to the local user's language. */
  sourceLang: Locale;
  targetLang: Locale;
  speakerRole: Role;
  /** Meeting start (ms since epoch): offsets count from here so both sides share one timeline. */
  clockBase?: number;
}

/**
 * One provider instance = one translation direction (counterpart → me).
 * Future alternative pipeline (ASR → glossary-aware MT → verification → TTS) implements the same interface
 * so latency/accuracy can be compared (see docs/ARCHITECTURE.md).
 */
export interface TranslationProvider {
  readonly kind: "DEMO_SCENARIO" | "OPENAI_REALTIME_TRANSLATE" | "PIPELINE_ASR_MT_TTS";
  start(opts: StartOptions): Promise<void>;
  stop(): Promise<void>;
  on<K extends keyof TranslationEvents>(event: K, cb: TranslationEvents[K]): () => void;
  /** Text from the other side (what their device played or recognized); if it comes back through their mic it is not new speech. */
  addEchoReference?(text: string): void;
}
