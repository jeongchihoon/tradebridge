import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";

export const LOCALES = ["ko", "en"] as const;
export const LOCALE_COOKIE = "NEXT_LOCALE";

export default getRequestConfig(async () => {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  let locale: "ko" | "en" = c === "en" || c === "ko" ? c : "ko";
  if (!c) {
    const accept = (await headers()).get("accept-language") ?? "";
    locale = accept.toLowerCase().startsWith("ko") || !accept ? "ko" : "en";
  }
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default, timeZone: "UTC" };
});
