import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { AppError } from "@/lib/errors";

const PRIVATE_V4 = [/^10\./, /^127\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^0\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./];
const isPrivate = (ip: string) => (isIP(ip) === 4 ? PRIVATE_V4.some((r) => r.test(ip)) : /^(::1|fc|fd|fe80|::ffff:(10|127|192\.168|169\.254)\.)/i.test(ip));

/**
 * Fetches a public web page or PDF for profile extraction.
 * Blocks non-http(s), credentials in URLs, private/loopback addresses (SSRF), redirects to them,
 * and limits time (10s) and size (default 5MB).
 */
export async function fetchPublic(url: string, maxBytes = 5 * 1024 * 1024): Promise<{ contentType: string; bytes: Uint8Array; finalUrl: string }> {
  let current = url;
  for (let hop = 0; hop < 4; hop++) {
    let u: URL;
    try { u = new URL(current); } catch { throw new AppError("VALIDATION", "주소 형식이 올바르지 않습니다."); }
    if (!["http:", "https:"].includes(u.protocol) || u.username || u.password) throw new AppError("VALIDATION", "http(s) 주소만 사용할 수 있습니다.");
    const host = u.hostname.replace(/^\[|\]$/g, "");
    if (/^(localhost|.*\.local|.*\.internal)$/i.test(host)) throw new AppError("VALIDATION", "내부 주소는 사용할 수 없습니다.");
    const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => { throw new AppError("VALIDATION", "주소를 찾을 수 없습니다."); });
    if (addrs.some((a) => isPrivate(a.address))) throw new AppError("VALIDATION", "내부 주소는 사용할 수 없습니다.");
    const res = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(10_000), headers: { "User-Agent": "TradeBridgeProfileReader/1.0", Accept: "text/html,application/pdf;q=0.9,*/*;q=0.5" } });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) { current = new URL(res.headers.get("location")!, u).toString(); continue; }
    if (!res.ok) throw new AppError("UPSTREAM", `페이지를 열 수 없습니다 (${res.status}).`);
    const len = Number(res.headers.get("content-length") || 0);
    if (len > maxBytes) throw new AppError("VALIDATION", "자료가 너무 큽니다.");
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); throw new AppError("VALIDATION", "자료가 너무 큽니다."); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let off = 0; for (const c of chunks) { bytes.set(c, off); off += c.byteLength; }
    return { contentType: (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase(), bytes, finalUrl: u.toString() };
  }
  throw new AppError("UPSTREAM", "리디렉션이 너무 많습니다.");
}

/** Very small HTML → text: drops scripts/styles/tags, keeps title and meta description. */
export function htmlToText(html: string, max = 60_000) {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
  const meta = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1] ?? "";
  const body = html
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  return `${title}\n${meta}\n${body}`.slice(0, max);
}
