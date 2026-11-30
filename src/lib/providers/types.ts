/**
 * Provider (adapter) interfaces for external services. Each has a DEMO and a LIVE implementation.
 * Client-side media providers (video / translation) live in src/features/video and src/features/translation.
 */
import type { Actor, ExtractedTradeTerm, Notification, TranscriptSegment } from "@/types/domain";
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

export interface AuthProvider {
  readonly name: "DEMO" | "SUPABASE";
  getActor(): Promise<Actor | null>;
}
