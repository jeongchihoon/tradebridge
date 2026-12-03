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
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;background:#fcfbfe;padding:24px"><table width="100%" style="max-width:560px;margin:auto;background:#fff;border:1px solid #e7e2f1;border-radius:8px"><tr><td style="padding:24px"><p style="color:#5945b5;font-weight:700;margin:0 0 16px">${esc(brand.name)}</p><h1 style="font-size:18px;margin:0 0 8px;color:#30265b">${esc(title)}</h1><p style="color:#211a3d;line-height:1.5">${esc(body)}</p><p style="margin:24px 0"><a href="${esc(url)}" style="background:#5945b5;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">${esc(cta)}</a></p><p style="color:#948daf;font-size:12px">${esc(footer)}</p></td></tr></table></body></html>`;
  return { subject: `[${brand.name}] ${title}`, html, text: `${title}\n\n${body}\n\n${url}` };
}
