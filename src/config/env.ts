/**
 * Server-side environment access. NEVER import this file from a client component:
 * it reads secrets. Client code receives only `PublicConfig` via props.
 */
import "server-only";

export type AppMode = "demo" | "live";

export function getAppMode(): AppMode {
  return process.env.APP_MODE === "live" ? "live" : "demo";
}

const has = (v: string | undefined) => typeof v === "string" && v.trim().length > 0;

export const env = {
  get supabaseUrl() { return process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""; },
  get supabasePublishableKey() { return process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ""; },
  get supabaseSecretKey() { return process.env.SUPABASE_SECRET_KEY ?? ""; },
  get storageBucket() { return process.env.SUPABASE_STORAGE_BUCKET || "tradebridge-files"; },
  get livekitUrl() { return process.env.LIVEKIT_URL ?? ""; },
  get livekitApiKey() { return process.env.LIVEKIT_API_KEY ?? ""; },
  get livekitApiSecret() { return process.env.LIVEKIT_API_SECRET ?? ""; },
  get openaiApiKey() { return process.env.OPENAI_API_KEY ?? ""; },
  get translationModel() { return process.env.OPENAI_TRANSLATION_MODEL || "gpt-realtime-translate"; },
  get transcriptionModel() { return process.env.OPENAI_TRANSCRIPTION_MODEL || "gpt-realtime-whisper"; },
  get summaryModel() { return process.env.OPENAI_SUMMARY_MODEL ?? ""; },
  /** Specialist interpreting: prompt-capable realtime transcription, utterance translator, speech synthesis. */
  get specialistTranscribeModel() { return process.env.OPENAI_SPECIALIST_TRANSCRIBE_MODEL || "gpt-4o-transcribe"; },
  /** "none" (default): no hint; "context": one cosmetics-meeting sentence (made the recognizer invent product sentences in silence, 2026-12-01). */
  get specialistAsrPrompt() { return process.env.OPENAI_SPECIALIST_ASR_PROMPT || "none"; },
  get specialistModel() { return process.env.OPENAI_SPECIALIST_MODEL || "gpt-5.4-mini"; },
  /**
   * tts-1 (default): the same voice on every request. gpt-4o-mini-tts sounded slightly different on each request
   * (widely reported; no seed), which is wrong for a formal meeting where every sentence is its own request.
   */
  get ttsModel() { return process.env.OPENAI_TTS_MODEL || "tts-1"; },
  /** nova (default, female) or onyx (male) with tts-1; marin/cedar only work with gpt-4o-mini-tts. */
  get ttsVoice() { return process.env.OPENAI_TTS_VOICE || "nova"; },
  /** data.go.kr 국세청 사업자등록정보 진위확인 및 상태조회 서비스 — 일반 인증키(Decoding). Unset = business checks go to ops review. */
  get ntsServiceKey() { return process.env.NTS_SERVICE_KEY ?? ""; },
  /** UK Companies House Public Data API key (free, developer.company-information.service.gov.uk). Unset = UK numbers go to ops review. */
  get companiesHouseApiKey() { return process.env.COMPANIES_HOUSE_API_KEY ?? ""; },
  get resendApiKey() { return process.env.RESEND_API_KEY ?? ""; },
  get emailFrom() { return process.env.EMAIL_FROM ?? ""; },
  get appUrl() { return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"; },
  get translationDailyCap() { return Number(process.env.TRANSLATION_SESSIONS_PER_USER_PER_DAY || 20); },
  get summaryDailyCap() { return Number(process.env.SUMMARIES_PER_USER_PER_DAY || 30); },
  get agentModel() { return process.env.OPENAI_AGENT_MODEL || process.env.OPENAI_SUMMARY_MODEL || ""; },
  get assistantModel() { return process.env.OPENAI_ASSISTANT_MODEL || process.env.OPENAI_SUMMARY_MODEL || ""; },
  get assistantDailyCap() { return Number(process.env.ASSISTANT_QUESTIONS_PER_USER_PER_DAY || 60); },
  /** Explicit opt-in to allow the temporary test login on a hosted deployment (e.g. Vercel) for live trials. */
  get hostedTestLoginAllowed() { return process.env.TEST_LOGIN_ALLOW_HOSTED === "true"; },
  get localTestLoginEnabled() { return process.env.LOCAL_TEST_LOGIN_ENABLED === "true" && (!process.env.VERCEL || this.hostedTestLoginAllowed); },
  get localTestPassword() { return process.env.LOCAL_TEST_LOGIN_PASSWORD ?? ""; },
  get testAccountPassword() { return process.env.TEST_ACCOUNT_PASSWORD ?? ""; },
  /** Landing A/B page (/buyer-meeting). Pixel loads only when this is set AND the visitor opts in. */
  get metaPixelId() { const v = (process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "").trim(); return /^\d{5,20}$/.test(v) ? v : ""; },
};

/** Operator details shown in the landing page footer and privacy notice. Never invented: unset values show a placeholder. */
export function landingContact() {
  return {
    operator: (process.env.LANDING_OPERATOR_NAME ?? "").trim(),
    email: (process.env.LANDING_CONTACT_EMAIL ?? "").trim(),
    privacyOfficer: (process.env.LANDING_PRIVACY_OFFICER ?? "").trim(),
  };
}

export type IntegrationKey = "supabase" | "livekit" | "openaiTranslation" | "openaiSummary" | "resend";

export interface IntegrationStatus {
  key: IntegrationKey;
  configured: boolean;
  /** Names of missing variables. Values are never exposed. */
  missing: string[];
}

export function integrationStatus(): IntegrationStatus[] {
  const check = (key: IntegrationKey, vars: Record<string, string>): IntegrationStatus => {
    const missing = Object.entries(vars).filter(([, v]) => !has(v)).map(([k]) => k);
    return { key, configured: missing.length === 0, missing };
  };
  return [
    check("supabase", {
      NEXT_PUBLIC_SUPABASE_URL: env.supabaseUrl,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: env.supabasePublishableKey,
      SUPABASE_SECRET_KEY: env.supabaseSecretKey,
    }),
    check("livekit", { LIVEKIT_URL: env.livekitUrl, LIVEKIT_API_KEY: env.livekitApiKey, LIVEKIT_API_SECRET: env.livekitApiSecret }),
    check("openaiTranslation", { OPENAI_API_KEY: env.openaiApiKey, OPENAI_TRANSLATION_MODEL: env.translationModel }),
    check("openaiSummary", { OPENAI_API_KEY: env.openaiApiKey, OPENAI_SUMMARY_MODEL: env.summaryModel }),
    check("resend", { RESEND_API_KEY: env.resendApiKey, EMAIL_FROM: env.emailFrom }),
  ];
}

/** Safe-to-ship subset passed from the root layout to client code. */
export interface PublicConfig {
  mode: AppMode;
  supabaseUrl: string;
  supabasePublishableKey: string;
  livekitUrl: string;
  liveReady: boolean;
  missing: string[];
  localTestLogin?: boolean;
}

export function getPublicConfig(): PublicConfig {
  const mode = getAppMode();
  const sb = integrationStatus().find((s) => s.key === "supabase")!;
  return {
    mode,
    supabaseUrl: mode === "live" ? env.supabaseUrl : "",
    supabasePublishableKey: mode === "live" ? env.supabasePublishableKey : "",
    livekitUrl: mode === "live" ? env.livekitUrl : "",
    liveReady: mode === "live" ? sb.configured : false,
    missing: mode === "live" ? sb.missing : [],
    localTestLogin: mode === "live" && env.localTestLoginEnabled && !!env.localTestPassword && !!env.testAccountPassword,
  };
}
