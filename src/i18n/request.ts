import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { UI_LOCALES, isUiLocale, type UiLocale } from "./locales";

export const LOCALES = UI_LOCALES;
export const LOCALE_COOKIE = "NEXT_LOCALE";

export default getRequestConfig(async () => {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  let locale: UiLocale = isUiLocale(c) ? c : "ko";
  if (!c) {
    const accept = ((await headers()).get("accept-language") ?? "").toLowerCase();
    locale = accept.startsWith("ko") || !accept ? "ko" : accept.startsWith("ja") ? "ja" : "en";
  }
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default, timeZone: "UTC" };
});
