import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { intlLocale } from "@/i18n/locales";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function newId(): string {
  return globalThis.crypto.randomUUID();
}

export const nowIso = () => new Date().toISOString();

export function formatDateTime(iso: string | null | undefined, locale: string, timeZone?: string) {
  if (!iso) return "-";
  try {
    return new Intl.DateTimeFormat(intlLocale(locale), {
      dateStyle: "medium", timeStyle: "short", timeZone,
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString();
  }
}

export function formatDate(iso: string | null | undefined, locale: string, timeZone?: string) {
  if (!iso) return "-";
  return new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeZone }).format(new Date(iso));
}

export function formatMoney(amount: number | null | undefined, currency: string, locale: string) {
  if (amount == null) return "-";
  return new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
}

export function formatNumber(n: number, locale: string) {
  return new Intl.NumberFormat(intlLocale(locale)).format(n);
}

export function pct(numerator: number, denominator: number): number | null {
  return denominator > 0 ? Math.round((numerator / denominator) * 1000) / 10 : null;
}
