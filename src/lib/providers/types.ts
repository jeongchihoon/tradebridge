/**
 * Provider (adapter) interfaces for external services. Each has a DEMO and a LIVE implementation.
 * Client-side media providers (video / translation) live in src/features/video and src/features/translation.
 */
import type { Actor, ExtractedTradeTerm, Notification, Role, TranscriptSegment } from "@/types/domain";
import type { SummaryDraft } from "@/features/summaries/rules";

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
    locale: "ko" | "en";
    page: string;
  }): Promise<AssistantAnswer>;
}

export interface AuthProvider {
  readonly name: "DEMO" | "SUPABASE";
  getActor(): Promise<Actor | null>;
}
