/** AI profile auto-fill. Returns suggestions only — nothing is saved until the user confirms in the UI. */
import type { ServiceContext } from "./context";
import { enforceDailyCap, logUsage, requireActor } from "./context";
import { AppError } from "@/lib/errors";
import type { ProfileExtractInput } from "@/lib/validation/schemas";

const EXTRACT_DAILY_CAP = 20;

export async function extractProfile(ctx: ServiceContext, input: ProfileExtractInput) {
  const a = requireActor(ctx);
  if (input.kind === "company" && a.role !== "EXPORTER" && a.role !== "ADMIN") throw new AppError("FORBIDDEN", "Exporters only");
  if (input.kind === "buyer" && a.role !== "BUYER" && a.role !== "ADMIN") throw new AppError("FORBIDDEN", "Buyers only");
  if (!ctx.extractor) throw new AppError("NOT_CONFIGURED", "자동 입력 기능이 아직 설정되지 않았습니다 (OPENAI_API_KEY / OPENAI_SUMMARY_MODEL).");
  if (ctx.mode === "live") await enforceDailyCap(ctx, "EXTRACT", EXTRACT_DAILY_CAP);
  const ownerId = a.companyId ?? a.buyerId ?? a.userId;
  const result = await ctx.extractor.extract({ kind: input.kind, url: input.url, file: input.file, ownerId });
  if (ctx.mode === "live") await logUsage(ctx, "EXTRACT", "OPENAI");
  return result;
}
