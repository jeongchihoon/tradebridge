import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { UI_LOCALES, isUiLocale, type UiLocale } from "./locales";

export const LOCALES = UI_LOCALES;
export const LOCALE_COOKIE = "NEXT_LOCALE";
export const FIRST_VISIT_LOCALE: UiLocale = "en";

export default getRequestConfig(async () => {
  // First visit (no language chosen yet) opens in English on every domain, LIVE and DEMO alike
  // (user decision 2026-12-07). The language switcher and sign-in (exporters → Korean) set the cookie afterwards.
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale: UiLocale = isUiLocale(c) ? c : FIRST_VISIT_LOCALE;
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default, timeZone: "UTC" };
});
