import type { Notification } from "@/types/domain";
import { brand } from "@/config/brand";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Bilingual-ready email template (KO/EN). Content is escaped to prevent HTML injection. */
export function renderEmail(n: Notification, locale: "ko" | "en", appUrl: string) {
  const title = n.title[locale];
  const body = n.body[locale];
  const url = n.link ? `${appUrl}${n.link}` : appUrl;
  const cta = locale === "ko" ? "TradeBridge에서 확인하기" : "Open in TradeBridge";
  const footer = locale === "ko" ? "이 메일은 TradeBridge 알림 설정에 따라 발송되었습니다." : "You received this because of your TradeBridge notification settings.";
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;background:#f6f7f9;padding:24px"><table width="100%" style="max-width:560px;margin:auto;background:#fff;border:1px solid #e2e8f0;border-radius:8px"><tr><td style="padding:24px"><p style="color:#2459d3;font-weight:700;margin:0 0 16px">${esc(brand.name)}</p><h1 style="font-size:18px;margin:0 0 8px;color:#0f172a">${esc(title)}</h1><p style="color:#334155;line-height:1.5">${esc(body)}</p><p style="margin:24px 0"><a href="${esc(url)}" style="background:#2459d3;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">${esc(cta)}</a></p><p style="color:#94a3b8;font-size:12px">${esc(footer)}</p></td></tr></table></body></html>`;
  return { subject: `[${brand.name}] ${title}`, html, text: `${title}\n\n${body}\n\n${url}` };
}
