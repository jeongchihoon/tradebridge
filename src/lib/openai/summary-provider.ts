import "server-only";
import OpenAI from "openai";
import type { SummaryProvider } from "@/lib/providers/types";
import type { SummaryDraft } from "@/features/summaries/rules";
import { buildRuleSummary } from "@/features/summaries/rules";
import { env } from "@/config/env";

/**
 * LIVE summary via OpenAI Responses API with a strict JSON schema.
 * Guardrails: the model may only restate what appears in the transcript and must cite
 * segment ids; trade terms come from the deterministic extractor (not invented by the model).
 * VERIFICATION: requires OPENAI_API_KEY + OPENAI_SUMMARY_MODEL (not verified without keys).
 */
const bi = { type: "object", additionalProperties: false, required: ["ko", "en"], properties: { ko: { type: "string" }, en: { type: "string" } } } as const;
const item = { type: "object", additionalProperties: false, required: ["text", "segmentIds"], properties: { text: bi, segmentIds: { type: "array", items: { type: "string" } } } } as const;
const SCHEMA = {
  type: "object", additionalProperties: false,
  required: ["qa", "buyerInterests", "open", "followUps", "sampleRequested", "quoteRequested", "followUpMeetingNeeded"],
  properties: {
    qa: { type: "array", items: item }, buyerInterests: { type: "array", items: item }, open: { type: "array", items: item },
    followUps: { type: "array", items: { type: "object", additionalProperties: false, required: ["text", "owner"], properties: { text: bi, owner: { type: "string", enum: ["EXPORTER", "BUYER"] } } } },
    sampleRequested: { type: ["boolean", "null"] }, quoteRequested: { type: ["boolean", "null"] }, followUpMeetingNeeded: { type: ["boolean", "null"] },
  },
} as const;

export function createOpenAISummaryProvider(): SummaryProvider {
  const client = new OpenAI({ apiKey: env.openaiApiKey });
  return {
    name: "OPENAI",
    async summarize(input) {
      const base = buildRuleSummary(input); // deterministic terms/agreed/participants
      const transcript = input.segments.map((s) => `[${s.id}] ${s.speakerRole} (${s.sourceLang}): ${s.sourceText}\n  → ${s.correctedText ?? s.translatedText}`).join("\n");
      const res = await client.responses.create({
        model: env.summaryModel,
        input: [
          { role: "system", content: "You summarize a Korean↔English B2B cosmetics export meeting. Use ONLY facts stated in the transcript. Never invent prices, quantities, dates or agreements. Cite the [segment id]s you used in segmentIds. If something was not mentioned, use null or an empty list. Write each text in both Korean (ko) and English (en). The ORIGINAL speech (before →) is authoritative over the translation. followUps: one short imperative action per item for its owner (ko e.g. \"전성분표 확인 후 보내기\", en e.g. \"Check and send the ingredient list\"), never a third-person report like \"The exporter said…\"." },
          { role: "user", content: transcript },
        ],
        text: { format: { type: "json_schema", name: "meeting_summary", schema: SCHEMA as unknown as Record<string, unknown>, strict: true } },
      });
      const parsed = JSON.parse(res.output_text) as Pick<SummaryDraft, "qa" | "buyerInterests" | "open" | "sampleRequested" | "quoteRequested" | "followUpMeetingNeeded"> & { followUps: { text: { ko: string; en: string }; owner: "EXPORTER" | "BUYER" }[] };
      const validIds = new Set(input.segments.map((s) => s.id));
      const clean = <T extends { segmentIds: string[] }>(arr: T[]) => arr.map((x) => ({ ...x, segmentIds: x.segmentIds.filter((id) => validIds.has(id)) }));
      return {
        ...base, provider: "OPENAI",
        qa: clean(parsed.qa), buyerInterests: clean(parsed.buyerInterests), open: [...base.open, ...clean(parsed.open)],
        sampleRequested: parsed.sampleRequested, quoteRequested: parsed.quoteRequested, followUpMeetingNeeded: parsed.followUpMeetingNeeded,
        followUps: parsed.followUps.map((f) => ({ ...f, dueDate: null })),
      };
    },
  };
}
