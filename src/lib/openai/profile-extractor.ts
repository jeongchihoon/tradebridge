import "server-only";
import OpenAI from "openai";
import { env } from "@/config/env";
import { AppError } from "@/lib/errors";
import type { ProfileExtractor } from "@/lib/providers/types";
import { BUYER_FIELDS, COMPANY_FIELDS, TRANSLATION_EVIDENCE, sanitizeExtraction, type ExtractKind } from "@/features/profiles/extraction";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, CHANNEL_LABELS, COMPANY_BUSINESS_TYPE_LABELS } from "@/config/catalog";
import { fetchPublic, htmlToText } from "@/lib/server/safe-fetch";

const ARRAY_FIELDS = new Set(["productCategories", "targetCountries", "currentExportCountries", "targetChannels", "certifications", "distributionCountries", "channels", "brandsCarried", "preferredCategories"]);
const BOOL_FIELDS = new Set(["sampleAvailable", "moqNegotiable", "purchasesDirectly"]);
const NUM_FIELDS = new Set(["monthlyCapacityUnits"]);

function schemaFor(kind: ExtractKind) {
  const fields: readonly string[] = kind === "company" ? COMPANY_FIELDS : BUYER_FIELDS;
  const valueProps = Object.fromEntries(fields.map((f) => [f,
    ARRAY_FIELDS.has(f) ? { type: "array", items: { type: "string" } }
      : BOOL_FIELDS.has(f) ? { type: ["boolean", "null"] }
      : NUM_FIELDS.has(f) ? { type: ["number", "null"] }
      : { type: ["string", "null"] }]));
  const evidenceProps = Object.fromEntries(fields.map((f) => [f, { type: "string" }]));
  const product = {
    type: "object", additionalProperties: false,
    required: ["name", "nameEn", "category", "keyIngredients", "differentiators", "volume", "unitPrice", "currency", "moq", "evidence"],
    properties: {
      name: { type: "string" }, nameEn: { type: "string" }, category: { type: ["string", "null"] }, keyIngredients: { type: "array", items: { type: "string" } },
      differentiators: { type: "array", items: { type: "string" } }, volume: { type: ["string", "null"] }, unitPrice: { type: ["number", "null"] },
      currency: { type: ["string", "null"] }, moq: { type: ["number", "null"] }, evidence: { type: "string" },
    },
  };
  return {
    type: "object", additionalProperties: false, required: ["values", "evidence", "products", "notes"],
    properties: {
      values: { type: "object", additionalProperties: false, required: [...fields], properties: valueProps },
      evidence: { type: "object", additionalProperties: false, required: [...fields], properties: evidenceProps },
      products: { type: "array", items: product },
      notes: { type: "array", items: { type: "string" } },
    },
  };
}

function instructions(kind: ExtractKind) {
  return [
    `You extract a ${kind === "company" ? "Korean cosmetics exporter" : "overseas cosmetics buyer"} profile from the provided document or web page for a B2B matching service.`,
    "Use ONLY facts explicitly stated in the source. If a value is not stated, return null (or [] for lists) and an empty evidence string. Never guess, infer revenue/credit, or invent numbers.",
    "For every non-empty value, put a short exact quote (≤ 120 chars) from the source in evidence[field].",
    `Allowed product categories: ${Object.keys(CATEGORY_LABELS).join(", ")}. Channels: ${Object.keys(CHANNEL_LABELS).join(", ")}. Countries: ISO-3166 alpha-2 codes.`,
    kind === "company" ? `businessType one of ${Object.keys(COMPANY_BUSINESS_TYPE_LABELS).join(", ")}.` : `buyerType one of ${Object.keys(BUYER_TYPE_LABELS).join(", ")}.`,
    kind === "company"
      ? `Language pairs: description and name must be Korean; descriptionEn and nameEn must be English. Put source text in the field of its language with a quote. If the source has only one language, fill the other field with a faithful translation and set its evidence to "${TRANSLATION_EVIDENCE}". Never put English text in description/name or Korean text in descriptionEn/nameEn. Do not translate anything that is not in the source.`
      : "Write description in the source language (English preferred).",
    kind === "company" ? "List products only when named in the source; leave price/moq null unless stated." : "Return an empty products array.",
    "Use notes for short warnings (e.g. 'catalog is image-only, text could not be read').",
  ].join("\n");
}

/** LIVE extractor: reads a public page (SSRF-guarded) or the user's own uploaded PDF and asks the model for quoted facts only. */
export function createOpenAIProfileExtractor(): ProfileExtractor {
  const client = new OpenAI({ apiKey: env.openaiApiKey });
  return {
    name: "OPENAI",
    async extract({ kind, url, file, ownerId }) {
      let content: OpenAI.Responses.ResponseInputContent[];
      let source: string;
      if (file) {
        // Only the caller's own uploads in this project's storage (path starts with the owner id).
        const base = env.supabaseUrl.replace(/\/$/, "");
        if (!file.url.startsWith(`${base}/storage/v1/object/sign/`) || !file.url.includes(`/${ownerId}/`)) throw new AppError("FORBIDDEN", "본인이 올린 자료만 분석할 수 있습니다.");
        const res = await fetch(file.url, { signal: AbortSignal.timeout(15_000) });
        if (!res.ok) throw new AppError("UPSTREAM", "올린 자료를 읽지 못했습니다. 다시 올려 주세요.");
        const b64 = Buffer.from(await res.arrayBuffer()).toString("base64");
        content = file.mimeType === "application/pdf"
          ? [{ type: "input_file", filename: file.name, file_data: `data:application/pdf;base64,${b64}` }]
          : [{ type: "input_image", detail: "high", image_url: `data:${file.mimeType};base64,${b64}` }];
        source = file.name;
      } else if (url) {
        const page = await fetchPublic(url);
        source = page.finalUrl;
        content = page.contentType === "application/pdf"
          ? [{ type: "input_file", filename: "page.pdf", file_data: `data:application/pdf;base64,${Buffer.from(page.bytes).toString("base64")}` }]
          : [{ type: "input_text", text: `Source URL: ${page.finalUrl}\n\n${htmlToText(new TextDecoder().decode(page.bytes))}` }];
      } else throw new AppError("VALIDATION", "자료 파일이나 주소를 넣어 주세요.");
      const res = await client.responses.create({
        model: env.assistantModel,
        input: [{ role: "system", content: instructions(kind) }, { role: "user", content }],
        text: { format: { type: "json_schema", name: `${kind}_profile_extract`, schema: schemaFor(kind) as Record<string, unknown>, strict: true } },
      });
      const raw = JSON.parse(res.output_text) as { values: Record<string, unknown>; evidence: Record<string, unknown>; products: unknown[]; notes: unknown[] };
      return sanitizeExtraction(kind, raw, { source, provider: "OPENAI" });
    },
  };
}
