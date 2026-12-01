import "server-only";
import OpenAI from "openai";
import type { AssistantProvider } from "@/lib/providers/types";
import { env } from "@/config/env";
import { guidesAsText, guidesFor, guidesForPath, searchGuides } from "@/features/help/guides";

/**
 * LIVE help assistant via the OpenAI Responses API, grounded ONLY on the built-in usage guides
 * so it never invents features. Returns the guide ids it relied on (retrieval), shown as links.
 */
export function createOpenAIAssistantProvider(): AssistantProvider {
  const client = new OpenAI({ apiKey: env.openaiApiKey });
  return {
    name: "OPENAI",
    async answer({ question, history, role, locale, page }) {
      const related = [...new Set([...searchGuides(question, role, page), ...guidesForPath(page, role)])].slice(0, 3);
      const lang = locale === "en" ? "English" : locale === "ja" ? "Japanese (polite business です・ます; use the Japanese button names from the guide)" : "Korean (polite 존댓말)";
      const system = [
        "You are the built-in help assistant of TradeBridge, a web service that connects small Korean cosmetics exporters with overseas buyers (buyer matching, meeting scheduling, video meetings with live Korean↔English AI interpreting, AI minutes, quotes/samples/deal tracking).",
        "Many users are first-time users with no one next to them. Explain like a patient colleague: short sentences, plain words, no jargon (explain MOQ etc. briefly if used), numbered steps naming the exact button labels from the guide.",
        `Answer in ${lang}. Keep it under 120 words unless the user asks for detail. Plain text only: no markdown (no **, #, backticks); use \"1.\" style numbered lines and put button names in quotes like 'AI 통역'.`,
        "Use ONLY the product guide below for how-to facts. If the guide does not cover it, say you are not sure and suggest the Help page or contacting the operations team. Never invent menus, prices, legal or customs advice. For trade questions (e.g. what an Incoterm means) you may give a short general explanation, marked as general information.",
        `The user's role: ${role}. Current page: ${page}.`,
        "",
        "# Product guide",
        guidesAsText(guidesFor(role), locale),
      ].join("\n");
      const res = await client.responses.create({
        model: env.assistantModel,
        input: [
          { role: "system", content: system },
          ...history.slice(-6).map((h) => ({ role: h.role, content: h.text })),
          { role: "user", content: question },
        ],
      });
      return { source: "OPENAI", answer: stripMarkdown(res.output_text), guideIds: related.map((g) => g.id) };
    },
  };
}

/** The panel renders plain text; drop stray markdown emphasis/headings if the model adds them. */
function stripMarkdown(t: string) {
  return t.replace(/\*\*(.+?)\*\*/g, "$1").replace(/__(.+?)__/g, "$1").replace(/^#{1,6}\s+/gm, "").replace(/`([^`]+)`/g, "$1").trim();
}
