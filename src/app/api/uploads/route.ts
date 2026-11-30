import { randomUUID } from "node:crypto";
import { env, getAppMode } from "@/config/env";
import { AppError } from "@/lib/errors";
import { buildLiveContext } from "@/lib/server/context";
import { handle } from "@/lib/server/http";
import { createSupabaseServiceClient } from "@/lib/supabase/server";
import { UPLOAD_LIMITS } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

/** LIVE: uploads a file to Supabase Storage with type/size limits. DEMO uses local data URLs instead. */
export async function POST(req: Request) {
  return handle(async () => {
    if (getAppMode() !== "live") throw new AppError("DEMO_MODE_CLIENT_STORE", "DEMO mode stores files locally in the browser");
    const ctx = await buildLiveContext();
    if (!ctx.actor) throw new AppError("UNAUTHENTICATED", "Sign in required");
    const form = await req.formData();
    const file = form.get("file");
    const kind = form.get("kind") === "image" ? "image" : "document";
    if (!(file instanceof File)) throw new AppError("VALIDATION", "file is required");
    const allowed = kind === "image" ? UPLOAD_LIMITS.imageTypes : UPLOAD_LIMITS.docTypes;
    if (!allowed.includes(file.type)) throw new AppError("VALIDATION", `File type ${file.type} not allowed`);
    if (file.size > UPLOAD_LIMITS.liveMaxBytes) throw new AppError("VALIDATION", "File too large (max 10MB)");
    const ext = file.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "").slice(0, 8) || "bin";
    const owner = ctx.actor.companyId ?? ctx.actor.buyerId ?? ctx.actor.userId;
    const path = `${owner}/${kind}s/${randomUUID()}.${ext}`;
    const sb = createSupabaseServiceClient();
    // Images → public bucket (shown in the marketplace). Documents → private bucket, served by signed URL.
    const bucket = kind === "image" ? `${env.storageBucket}-public` : env.storageBucket;
    const { error } = await sb.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw new AppError("UPSTREAM", `Upload failed: ${error.message}`);
    const url = kind === "image" ? sb.storage.from(bucket).getPublicUrl(path).data.publicUrl : (await sb.storage.from(bucket).createSignedUrl(path, 60 * 60 * 24 * 7)).data?.signedUrl ?? path;
    return { name: file.name.slice(0, 200), size: file.size, mimeType: file.type, url };
  });
}
