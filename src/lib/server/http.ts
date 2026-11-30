import "server-only";
import { NextResponse } from "next/server";
import { toErrorBody } from "@/lib/errors";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function handle(fn: () => Promise<unknown>) {
  try {
    return json(await fn());
  } catch (e) {
    const { status, body } = toErrorBody(e);
    // Log code + message only: never request bodies (may contain personal data) or secrets.
    if (status >= 500) console.error("[api]", body.error.code, (e as Error)?.message);
    return json(body, status);
  }
}
