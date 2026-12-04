/**
 * Provider (adapter) interfaces for external services. Each has a DEMO and a LIVE implementation.
 * Client-side media providers (video / translation) live in src/features/video and src/features/translation.
 */
import type { Actor, ExtractedTradeTerm, Notification, Role, TranscriptSegment } from "@/types/domain";
import type { SummaryDraft } from "@/features/summaries/rules";
import type { RequestLanguage } from "@/config/request-languages";

export interface RequestTranslationProvider {
  translate(message: string, language: RequestLanguage): Promise<string | null>;
}

export interface LocalTestAuthProvider {
  signIn(account: "1234" | "5678", password: string): Promise<{ role: "EXPORTER" | "BUYER"; session: { access_token: string; refresh_token: string } }>;
}

export interface NotificationProvider {
  readonly name: "DEMO" | "RESEND";
  /** Returns the email delivery status to store on the notification record. */
  sendEmail(n: Notification, to: string | undefined, locale: "ko" | "en"): Promise<Notification["email"]>;
}

export interface SummaryProvider {
  readonly name: "DEMO_RULES" | "OPENAI";
  summarize(input: {
    segments: TranscriptSegment[];
    terms: ExtractedTradeTerm[];
    participants: string[];
    productNames: string[];
    heldAt: string;
  }): Promise<SummaryDraft>;
}

export interface AssistantAnswer { answer: string; guideIds: string[]; source: "RULES" | "OPENAI" }
export interface AssistantProvider {
  readonly name: "DEMO_RULES" | "OPENAI";
  answer(input: {
    question: string;
    history: { role: "user" | "assistant"; text: string }[];
    role: Role;
    locale: "ko" | "en" | "ja";
    page: string;
  }): Promise<AssistantAnswer>;
}

export interface ProfileExtractor {
  readonly name: "DEMO_SAMPLE" | "OPENAI";
  extract(input: { kind: "company" | "buyer"; url?: string; file?: import("@/types/domain").FileRef; ownerId: string }): Promise<import("@/features/profiles/extraction").ExtractionResult>;
}

export interface AuthProvider {
  readonly name: "DEMO" | "SUPABASE";
  getActor(): Promise<Actor | null>;
}

/** Post-meeting agent planner: DEMO rules or OpenAI tool calls. Returns tool calls only; the service validates and runs them. */
export interface AgentPlanner {
  readonly name: "DEMO_RULES" | "OPENAI";
  plan(world: import("@/features/agent/plan").AgentWorld): Promise<import("@/features/agent/plan").RawProposal[]>;
}

/** Official business registry lookups. Return null when no automatic source applies (the item then goes to ops review). */
export type KrBusinessStatus = "ACTIVE" | "SUSPENDED" | "CLOSED" | "NOT_FOUND";
export interface KrRegistryResult {
  status: KrBusinessStatus;
  /** Representative name + opening date match the registry (null = not checked). */
  identityMatch: boolean | null;
}
export interface IntlRegistryResult { found: boolean; active: boolean; registry: "VIES" | "GLEIF" | "FR_SIRENE" | "GB_COMPANIES_HOUSE" | "DEMO"; legalName?: string }
export interface BusinessRegistryProvider {
  readonly name: "DEMO" | "LIVE";
  checkKorea(input: { bno: string; representativeName?: string | null; openingDate?: string | null }): Promise<KrRegistryResult | null>;
  checkIntl(input: { country: string; number: string }): Promise<IntlRegistryResult | null>;
}

/** Sends the one-time work-email code. DEMO shows the code on screen instead (no email leaves the browser). */
export interface CodeMailer {
  send(to: string, code: string, locale: "ko" | "en"): Promise<{ delivered: boolean; previewCode?: string }>;
}
