export const REQUEST_LANGUAGES = {
  ko: { ko: "한국어", en: "Korean" },
  en: { ko: "영어", en: "English" },
  ja: { ko: "일본어", en: "Japanese" },
  vi: { ko: "베트남어", en: "Vietnamese" },
  ar: { ko: "아랍어", en: "Arabic" },
  th: { ko: "태국어", en: "Thai" },
  ms: { ko: "말레이어", en: "Malay" },
  id: { ko: "인도네시아어", en: "Indonesian" },
  de: { ko: "독일어", en: "German" },
  fr: { ko: "프랑스어", en: "French" },
  es: { ko: "스페인어", en: "Spanish" },
  "zh-Hant": { ko: "중국어 번체", en: "Traditional Chinese" },
} as const;

export type RequestLanguage = keyof typeof REQUEST_LANGUAGES;

const COUNTRY_LANGUAGE: Record<string, RequestLanguage> = {
  KR: "ko", US: "en", CA: "en", JP: "ja", VN: "vi", AE: "ar", SA: "ar", SG: "en", TH: "th",
  MY: "ms", ID: "id", PH: "en", AU: "en", GB: "en", DE: "de", FR: "fr", MX: "es", TW: "zh-Hant",
};

/** A starting point for multilingual countries. Readers can choose another language. */
export function buyerRequestLanguage(country: string, language: "ko" | "en"): RequestLanguage {
  return language === "ko" ? "ko" : COUNTRY_LANGUAGE[country] ?? "en";
}
