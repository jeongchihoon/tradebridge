/**
 * Company and contact verification rules (pure; shared by browser DEMO and LIVE server).
 *
 * Two separate questions, never merged into one badge:
 *   BUSINESS_EXISTS     — is the company registered and operating? (official registry)
 *   CONTACT_AFFILIATION — does this person work there? (code sent to a company-domain email, or a document reviewed by ops)
 *
 * Why: see docs/VERIFICATION.md (tradeKorea, Ankorstore, Faire, LinkedIn workplace verification, KYB practice).
 */
import type { VerificationRecord, VerificationState } from "@/types/domain";

// ── Korean business registration number (사업자등록번호) ─────────────
export const digitsOnly = (s: string) => s.replace(/\D/g, "");

/** NTS check-digit rule for the 10-digit number. Catches most typos before any lookup. */
export function isValidBrn(input: string): boolean {
  const d = digitsOnly(input);
  if (d.length !== 10 || /^0{10}$/.test(d)) return false;
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  const n = d.split("").map(Number);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += n[i] * w[i];
  sum += Math.floor((n[8] * 5) / 10);
  return (10 - (sum % 10)) % 10 === n[9];
}

/** Appends the check digit to a 9-digit prefix (used for fictional DEMO numbers and tests). */
export function withCheckDigit(nine: string): string {
  for (let c = 0; c < 10; c++) if (isValidBrn(`${nine}${c}`)) return `${nine}${c}`;
  throw new Error("invalid prefix");
}

/** "1234567890" → "123-45-67890" (also formats partial input while typing). */
export function formatBrn(input: string): string {
  const d = digitsOnly(input).slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 5) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}`;
}

// ── Email and website domains ───────────────────────────────────────
/** Free/consumer mailboxes: anyone can open one, so they never prove affiliation. */
export const FREE_MAIL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "naver.com", "daum.net", "hanmail.net", "kakao.com", "nate.com", "korea.com", "hotmail.co.kr",
  "outlook.com", "hotmail.com", "live.com", "msn.com", "yahoo.com", "yahoo.co.jp", "yahoo.co.kr", "yahoo.co.uk", "ymail.com",
  "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "pm.me", "gmx.com", "gmx.de", "gmx.net", "web.de",
  "mail.ru", "yandex.ru", "yandex.com", "qq.com", "163.com", "126.com", "sina.com", "sohu.com", "aliyun.com", "foxmail.com",
  "zoho.com", "fastmail.com", "hey.com", "tutanota.com", "tuta.io", "orange.fr", "free.fr", "laposte.net", "libero.it",
  "rediffmail.com", "docomo.ne.jp", "ezweb.ne.jp", "softbank.ne.jp", "mail.com", "inbox.com", "hushmail.com",
]);

/** Shop/blog/site builders: a sub-page there is not the company's own domain. */
const SHARED_HOSTS = [
  "naver.com", "instagram.com", "facebook.com", "linktr.ee", "linkedin.com", "youtube.com", "tiktok.com", "x.com", "twitter.com",
  "cafe24.com", "imweb.me", "wixsite.com", "wix.com", "myshopify.com", "shopify.com", "blogspot.com", "wordpress.com",
  "notion.site", "sites.google.com", "google.com", "kakao.com", "tistory.com", "coupang.com", "amazon.com", "qoo10.com", "shopee.com", "lazada.com",
];

/** Two-label endings that are public suffixes, not company domains (e.g. "co.kr"). */
const PUBLIC_SUFFIXES = new Set(["co.kr", "or.kr", "ne.kr", "go.kr", "ac.kr", "co.jp", "ne.jp", "or.jp", "co.uk", "org.uk", "com.au", "com.vn", "com.sg", "com.my", "co.th", "com.tw", "com.hk", "com.cn", "co.id", "com.ph", "com.br", "com.mx", "co.nz", "co.in", "com.tr"]);

export function emailDomain(email: string): string | null {
  const m = /^[^\s@]+@([^\s@]+\.[^\s@]+)$/.exec(email.trim().toLowerCase());
  return m ? m[1].replace(/\.$/, "") : null;
}

export function siteDomain(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
    const h = u.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
    return h.includes(".") ? h : null;
  } catch { return null; }
}

export const isFreeMail = (domain: string) => FREE_MAIL_DOMAINS.has(domain.toLowerCase());
export const isSharedHost = (domain: string) => SHARED_HOSTS.some((h) => domain === h || domain.endsWith(`.${h}`));

/**
 * True when a mailbox on `mail` belongs to the company whose website is on `site`:
 * same domain, or one is a subdomain of the other (mail.brand.com ↔ brand.com), never a public suffix.
 */
export function domainsMatch(mail: string, site: string): boolean {
  const a = mail.toLowerCase(), b = site.toLowerCase();
  if (a === b) return true;
  const parent = a.length < b.length ? a : b, child = a.length < b.length ? b : a;
  return child.endsWith(`.${parent}`) && parent.includes(".") && !PUBLIC_SUFFIXES.has(parent);
}

export type WorkEmailProblem = "INVALID" | "FREE_MAIL" | "NO_WEBSITE" | "SHARED_WEBSITE" | "DOMAIN_MISMATCH";
/** Can a code sent to `email` prove the person works for the company at `website`? */
export function workEmailProblem(email: string, website: string | null | undefined): WorkEmailProblem | null {
  const mail = emailDomain(email);
  if (!mail) return "INVALID";
  if (isFreeMail(mail)) return "FREE_MAIL";
  const site = siteDomain(website);
  if (!site) return "NO_WEBSITE";
  if (isSharedHost(site)) return "SHARED_WEBSITE";
  return domainsMatch(mail, site) ? null : "DOMAIN_MISMATCH";
}

// ── Overseas registration numbers ──────────────────────────────────────
const EU = ["AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "EL", "ES", "FI", "FR", "HR", "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK", "XI"];
const clean = (s: string) => s.toUpperCase().replace(/[\s.\-/]/g, "");
/** ISO 17442 LEI: 18 alphanumerics + 2 check digits (mod 97 = 1). */
export function isLei(input: string): boolean {
  const s = clean(input);
  if (!/^[A-Z0-9]{18}\d{2}$/.test(s)) return false;
  const num = s.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let r = 0;
  for (const ch of num) r = (r * 10 + Number(ch)) % 97;
  return r === 1;
}
/** EU VAT number for VIES: country prefix (Greece = EL) + national part. Uses the buyer's country when the prefix is missing. */
export function euVat(input: string, country: string): { country: string; number: string } | null {
  const s = clean(input);
  const prefix = s.slice(0, 2);
  const cc = EU.includes(prefix) ? prefix : (country === "GR" ? "EL" : country.toUpperCase());
  if (!EU.includes(cc)) return null;
  const rest = EU.includes(prefix) ? s.slice(2) : s;
  return /^[A-Z0-9]{2,13}$/.test(rest) ? { country: cc, number: rest } : null;
}

// ── Gate ─────────────────────────────────────────────────────────────
export const GATE_ITEMS = ["BUSINESS_EXISTS", "CONTACT_AFFILIATION"] as const;
const IN_REVIEW: VerificationState[] = ["VERIFIED", "EVIDENCE_SUBMITTED"];

export interface TrustState {
  business: VerificationState;
  contact: VerificationState;
  /** Both items at least in review: the request may be sent (ops still reviews before LIVE release). */
  canRequest: boolean;
  /** Both items checked. */
  verified: boolean;
}
export function trustState(records: Pick<VerificationRecord, "item" | "status">[]): TrustState {
  const get = (item: string) => records.find((r) => r.item === item)?.status ?? "UNVERIFIED";
  const business = get("BUSINESS_EXISTS"), contact = get("CONTACT_AFFILIATION");
  return { business, contact, canRequest: IN_REVIEW.includes(business) && IN_REVIEW.includes(contact), verified: business === "VERIFIED" && contact === "VERIFIED" };
}

/** Sources are stored as "한국어 · English": show the part for the reader's language. */
export function localSource(source: string, lang: "ko" | "en" | "ja"): string {
  const i = source.lastIndexOf(" · ");
  if (i < 0) return source;
  return lang === "ko" ? source.slice(0, i) : source.slice(i + 3);
}
