/**
 * Company registration numbers by country (pure; shared by browser DEMO and LIVE server).
 *
 * Why (user directive 2026-12-06): buyers must be checked as real, active companies without extra hassle. Asking
 * "the number your country uses", by its local name and format, is the fastest check: buyers know it by heart or
 * have it on every invoice. Check digits catch typos on the spot; where the country has a free official lookup the
 * server checks it in seconds (see lib/server/business-registry.ts), otherwise our team checks it in the country's
 * official register. Sources for each rule are in docs/VERIFICATION.md §2.
 */
import { euVat, isLei } from "./rules";

type T3 = { ko: string; en: string; ja: string };
/** Automatic official lookups the LIVE server can run. NONE = our team checks the official register. */
export type RegistrySource = "VIES" | "FR_SIRENE" | "GB_COMPANIES_HOUSE" | "NONE";
// Japan (NTA 法人番号 Web-API, free app ID) and Australia (ABN Lookup, free GUID) also have official APIs, but their
// response fields were not confirmed from the specs (2026-12-06), so they stay with our team for now; both have
// public search sites that answer in seconds. See docs/VERIFICATION.md §7.

export interface NumberScheme {
  /** Local name of the number, in the reader's language. */
  name: T3;
  example: string;
  /** Upper-cased, separators removed. */
  normalize: (s: string) => string;
  /** Format and check digit, on the normalized value. */
  valid: (n: string) => boolean;
  registry: RegistrySource;
}

const clean = (s: string) => s.toUpperCase().replace(/[\s.\-/]/g, "");
const digits = (n: string, len: number | number[]) => (Array.isArray(len) ? len : [len]).some((l) => new RegExp(`^\\d{${l}}$`).test(n));

/** Luhn (mod 10), used by the French SIREN. */
export function luhn(n: string): boolean {
  let sum = 0;
  for (let i = 0; i < n.length; i++) {
    let d = Number(n[n.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}
/** Japan 法人番号 (13 digits): the first digit checks the other 12 (NTA rule). */
export function isJpCorporateNumber(n: string): boolean {
  if (!digits(n, 13)) return false;
  const base = n.slice(1);
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(base[11 - i]) * (i % 2 === 0 ? 1 : 2);
  return 9 - (sum % 9) === Number(n[0]);
}
/** Australia ABN (11 digits): weighted sum mod 89 (ATO rule). */
export function isAbn(n: string): boolean {
  if (!digits(n, 11)) return false;
  const w = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  const d = n.split("").map(Number); d[0] -= 1;
  return d.reduce((s, x, i) => s + x * w[i], 0) % 89 === 0;
}
/** China 统一社会信用代码 (18 characters, GB 32100-2015 check character). */
export function isUscc(n: string): boolean {
  const cs = "0123456789ABCDEFGHJKLMNPQRTUWXY";
  if (!/^[0-9A-HJ-NPQRTUWXY]{18}$/.test(n)) return false;
  const w = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28];
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += cs.indexOf(n[i]) * w[i];
  return cs[(31 - (sum % 31)) % 31] === n[17];
}
/** Taiwan 統一編號 (8 digits). Since 2023 the sum must be divisible by 5. */
export function isTwUbn(n: string): boolean {
  if (!digits(n, 8)) return false;
  const w = [1, 2, 1, 2, 1, 2, 4, 1];
  const parts = n.split("").map((c, i) => { const p = Number(c) * w[i]; return Math.floor(p / 10) + (p % 10); });
  const sum = parts.reduce((a, b) => a + b, 0);
  return sum % 5 === 0 || (n[6] === "7" && (sum + 1) % 5 === 0);
}
/** Thailand 13-digit juristic person / tax ID (mod 11). */
export function isThTaxId(n: string): boolean {
  if (!digits(n, 13)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(n[i]) * (13 - i);
  return (11 - (sum % 11)) % 10 === Number(n[12]);
}
/** Brazil CNPJ (14 digits, two check digits). */
export function isCnpj(n: string): boolean {
  if (!digits(n, 14) || /^(\d)\1{13}$/.test(n)) return false;
  const calc = (len: number) => {
    const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = w.reduce((a, x, i) => a + x * Number(n[i]), 0) % 11;
    return s < 2 ? 0 : 11 - s;
  };
  return calc(12) === Number(n[12]) && calc(13) === Number(n[13]);
}
/** New Zealand NZBN (13 digits, GS1 check digit). */
export function isNzbn(n: string): boolean {
  if (!digits(n, 13)) return false;
  const s = n.slice(0, 12).split("").reduce((a, c, i) => a + Number(c) * (i % 2 === 0 ? 1 : 3), 0);
  return (10 - (s % 10)) % 10 === Number(n[12]);
}

const S = (name: T3, example: string, valid: (n: string) => boolean, registry: RegistrySource = "NONE", normalize = clean): NumberScheme => ({ name, example, valid, registry, normalize });

const EU_VAT = (cc: string, example: string): NumberScheme => S(
  { ko: "VAT 번호", en: "VAT number", ja: "VAT番号" }, example,
  (n) => !!euVat(n, cc), "VIES", (s) => { const c = clean(s); return c.startsWith(cc === "GR" ? "EL" : cc) ? c : `${cc === "GR" ? "EL" : cc}${c}`; },
);

/** Countries with a known number. Others: any company number, checked by our team. */
export const SCHEMES: Record<string, NumberScheme> = {
  JP: S({ ko: "법인번호(13자리)", en: "Corporate Number (13 digits)", ja: "法人番号（13桁）" }, "7000012050002", isJpCorporateNumber),
  US: S({ ko: "EIN(사업자 납세번호, 9자리)", en: "EIN (9 digits)", ja: "EIN（9桁）" }, "12-3456789", (n) => digits(n, 9) && !n.startsWith("00")),
  GB: S({ ko: "Companies House 회사번호", en: "Companies House number", ja: "Companies House 登録番号" }, "01234567", (n) => /^([0-9]{2}|[A-Z]{2})[0-9]{6}$/.test(n), "GB_COMPANIES_HOUSE"),
  FR: S({ ko: "SIREN(9자리)", en: "SIREN (9 digits)", ja: "SIREN（9桁）" }, "123 456 782", (n) => digits(n, 9) && luhn(n), "FR_SIRENE"),
  AU: S({ ko: "ABN(11자리)", en: "ABN (11 digits)", ja: "ABN（11桁）" }, "51 824 753 556", isAbn),
  CN: S({ ko: "통일사회신용코드(18자리)", en: "Unified Social Credit Code (18 characters)", ja: "統一社会信用コード（18桁）" }, "91350100M000100Y43", isUscc),
  TW: S({ ko: "통일편호(8자리)", en: "Business ID / UBN (8 digits)", ja: "統一編號（8桁）" }, "22099131", isTwUbn),
  HK: S({ ko: "사업자등록번호 BR(8자리)", en: "Business Registration number (8 digits)", ja: "商業登記番号（8桁）" }, "12345678", (n) => digits(n, 8)),
  SG: S({ ko: "UEN", en: "UEN", ja: "UEN" }, "201912345K", (n) => /^(\d{8}[A-Z]|\d{9}[A-Z]|[TSR]\d{2}[A-Z]{2}\d{4}[A-Z])$/.test(n)),
  TH: S({ ko: "법인 납세자번호(13자리)", en: "Tax ID (13 digits)", ja: "法人納税者番号（13桁）" }, "0105536000003", isThTaxId),
  VN: S({ ko: "기업 세금코드 MST(10자리)", en: "Enterprise code / MST (10 digits)", ja: "企業コード MST（10桁）" }, "0101234567", (n) => digits(n, [10, 13])),
  MY: S({ ko: "SSM 회사 등록번호(12자리)", en: "SSM registration number (12 digits)", ja: "SSM登録番号（12桁）" }, "201901012345", (n) => digits(n, 12) || /^\d{6,7}[A-Z]$/.test(n)),
  ID: S({ ko: "NIB(13자리)", en: "NIB (13 digits)", ja: "NIB（13桁）" }, "9120001234567", (n) => digits(n, 13)),
  PH: S({ ko: "TIN(9~12자리)", en: "TIN (9–12 digits)", ja: "TIN（9〜12桁）" }, "123456789000", (n) => digits(n, [9, 12])),
  IN: S({ ko: "GSTIN(15자리)", en: "GSTIN (15 characters)", ja: "GSTIN（15桁）" }, "27AAPFU0939F1ZV", (n) => /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(n)),
  AE: S({ ko: "TRN(15자리)", en: "TRN (15 digits)", ja: "TRN（15桁）" }, "100123456700003", (n) => digits(n, 15)),
  SA: S({ ko: "상업등록번호 CR(10자리)", en: "Commercial Registration (10 digits)", ja: "商業登記番号 CR（10桁）" }, "1010123456", (n) => digits(n, 10)),
  CA: S({ ko: "사업자번호 BN(9자리)", en: "Business Number (9 digits)", ja: "事業者番号 BN（9桁）" }, "123456789", (n) => digits(n, 9)),
  MX: S({ ko: "RFC(12자리)", en: "RFC (12 characters)", ja: "RFC（12桁）" }, "ABC010203AB1", (n) => /^[A-Z&Ñ]{3}\d{6}[A-Z0-9]{3}$/.test(n)),
  BR: S({ ko: "CNPJ(14자리)", en: "CNPJ (14 digits)", ja: "CNPJ（14桁）" }, "11.222.333/0001-81", isCnpj),
  NZ: S({ ko: "NZBN(13자리)", en: "NZBN (13 digits)", ja: "NZBN（13桁）" }, "9429041234563", isNzbn),
  ...Object.fromEntries((["AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "GR", "ES", "FI", "HR", "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK"] as const)
    .map((cc) => [cc, EU_VAT(cc, cc === "DE" ? "DE123456789" : `${cc === "GR" ? "EL" : cc}12345678`)])),
};

const GENERIC = S({ ko: "회사 등록번호", en: "Company registration number", ja: "会社登録番号" }, "", (n) => /^[A-Z0-9]{4,30}$/.test(n));

export const schemeFor = (country: string): NumberScheme => SCHEMES[country.toUpperCase()] ?? GENERIC;

export type NumberCheck = { ok: true; normalized: string; lei: boolean } | { ok: false; reason: "EMPTY" | "FORMAT" };
/**
 * Validates a number for the buyer's country. An LEI (ISO 17442) is accepted from any country as an alternative,
 * since some groups know theirs better than the local number.
 */
export function checkNumber(country: string, input: string): NumberCheck {
  const raw = clean(input);
  if (!raw) return { ok: false, reason: "EMPTY" };
  if (isLei(raw)) return { ok: true, normalized: raw, lei: true };
  const s = schemeFor(country);
  const n = s.normalize(input);
  return s.valid(n) ? { ok: true, normalized: n, lei: false } : { ok: false, reason: "FORMAT" };
}
