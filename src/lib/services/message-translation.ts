/** Translates a message for the side that will read it. Never blocks sending: on failure the original goes. */
import type { MeetingMessage } from "@/types/domain";
import { buyerRequestLanguage, type RequestLanguage } from "@/config/request-languages";
import { needsTranslation } from "@/features/meetings/message-lang";
import type { ServiceContext } from "./context";

export async function translateFor(
  ctx: ServiceContext, m: { buyerId: string }, recipient: "EXPORTER" | "BUYER", body: string,
): Promise<MeetingMessage["translation"]> {
  if (!ctx.requestTranslator) return null;
  let target: RequestLanguage = "ko";
  if (recipient === "BUYER") {
    const b = await ctx.repos.buyers.get(m.buyerId);
    target = buyerRequestLanguage(b?.country ?? "", b?.language ?? "en");
  }
  if (!needsTranslation(body, target)) return null;
  try {
    const text = await ctx.requestTranslator.translate(body, target);
    return text && text.trim() && text.trim() !== body.trim() ? { lang: target, text: text.trim() } : null;
  } catch {
    return null;
  }
}
