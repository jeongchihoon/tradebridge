/** In-app help assistant ("도우미"). Same code in DEMO (guide retrieval) and LIVE (OpenAI grounded on guides). */
import type { ServiceContext } from "./context";
import { enforceDailyCap, logUsage, requireActor } from "./context";
import { AppError } from "@/lib/errors";
import type { AssistantAskInput } from "@/lib/validation/schemas";
import { guideById, pick } from "@/features/help/guides";

export async function askAssistant(ctx: ServiceContext, input: AssistantAskInput) {
  const a = requireActor(ctx);
  if (!ctx.assistant) throw new AppError("NOT_CONFIGURED", "The help assistant is not configured (OPENAI_API_KEY / OPENAI_SUMMARY_MODEL)");
  if (ctx.mode === "live") await enforceDailyCap(ctx, "ASSISTANT", ctx.limits.assistantDaily ?? 60);
  const locale = input.uiLocale ?? (a.locale === "en" ? "en" : "ko");
  const res = await ctx.assistant.answer({ question: input.question, history: input.history, role: a.role, locale, page: input.page });
  if (ctx.mode === "live") await logUsage(ctx, "ASSISTANT", "OPENAI");
  const guides = res.guideIds.map(guideById).filter((g) => !!g).map((g) => ({ id: g.id, title: pick(g.title, locale) }));
  return { answer: res.answer, source: res.source, guides };
}
