import type { CollectionName, Collections } from "@/types/domain";

/**
 * Generic repository. DEMO (localStorage / memory) and LIVE (Supabase)
 * implement the same interface so services are shared across modes.
 */
export interface Repo<T extends { id: string }> {
  list(where?: Partial<T>): Promise<T[]>;
  get(id: string): Promise<T | null>;
  insert(item: T): Promise<T>;
  update(id: string, patch: Partial<T>, where?: Partial<T>): Promise<T>;
  remove(id: string): Promise<void>;
}

export type Repositories = { [K in CollectionName]: Repo<Collections[K]> };

export type CompanyRepository = Repositories["companies"];
export type BuyerRepository = Repositories["buyers"];
export type ProductRepository = Repositories["products"];
export type MeetingRepository = Repositories["meetings"];

export const COLLECTIONS: CollectionName[] = [
  "profiles", "companies", "buyers", "products", "favorites", "matches", "meetings", "meeting_messages",
  "meeting_consents", "transcripts", "glossary_terms", "meeting_glossaries", "translation_issues",
  "extracted_trade_terms", "meeting_summaries", "deals", "deal_activities", "tasks", "sample_requests",
  "quotation_requests", "rewards", "notifications", "platform_settings", "usage_logs", "audit_logs",
  "buyer_demands", "verification_records", "meeting_feedback", "agent_suggestions", "onboarding_progress", "saved_partners", "verification_challenges", "business_identities",
];
