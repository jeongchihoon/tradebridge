import { checkNumber, schemeFor } from "@/features/verification/schemes";
import type { AssistantProvider, NotificationProvider, RequestTranslationProvider, SummaryProvider } from "./types";
import { guidesForPath, pick, searchGuides } from "@/features/help/guides";
import { demoSampleExtraction } from "@/features/profiles/extraction";
import type { ProfileExtractor } from "./types";
import { buildRuleSummary } from "@/features/summaries/rules";
import { rulePlan } from "@/features/agent/plan";
import { digitsOnly, euVat, isLei, isValidBrn } from "@/features/verification/rules";
import { demoTranslate } from "@/lib/demo/translations";

/** DEMO: fixed translations of the seeded messages only (see demo/translations.ts); anything else stays untranslated. */
export const demoRequestTranslator: RequestTranslationProvider = {
  async translate(message, language) { return demoTranslate(message, language); },
};

/** DEMO: never sends real email. Records a SIMULATED delivery in notification history. */
export const demoNotificationProvider: NotificationProvider = {
  name: "DEMO",
  async sendEmail(_n, to) {
    return { status: "SIMULATED", to: to ?? undefined };
  },
};

export const ruleSummaryProvider: SummaryProvider = {
  name: "DEMO_RULES",
  async summarize(input) {
    return buildRuleSummary(input);
  },
};

/** DEMO helper: answers from the built-in usage guides (keyword retrieval, no AI call). */
export const ruleAssistantProvider: AssistantProvider = {
  name: "DEMO_RULES",
  async answer({ question, role, locale, page }) {
    const found = searchGuides(question, role, page);
    const list = found.length ? found : guidesForPath(page, role);
    const top = list[0];
    if (!top) {
      return { source: "RULES", guideIds: [], answer: locale === "ja" ? "該当するガイドが見つかりませんでした。「商品」「商談」「見積」のような短い言葉で質問するか、使い方ガイドですべての案内をご覧ください。" : locale === "en" ? "I couldn't find a guide for that. Try words like \"product\", \"meeting\" or \"quote\", or open Help to see every guide." : "관련 안내를 찾지 못했어요. '제품', '미팅', '견적'처럼 짧은 단어로 다시 물어보시거나, 사용법 화면에서 전체 안내를 확인해 주세요." };
    }
    const lines = [
      found.length ? pick(top.summary, locale) : (locale === "ja" ? "この画面の使い方は次のとおりです。" : locale === "en" ? "Here is how this page works:" : "이 화면은 이렇게 사용합니다.") + "\n" + pick(top.summary, locale),
      "",
      ...top.steps.map((s, i) => `${i + 1}. ${pick(s.title, locale)} — ${pick(s.body, locale)}`),
    ];
    return { source: "RULES", guideIds: list.slice(0, 3).map((g) => g.id), answer: lines.join("\n") };
  },
};

/** DEMO: returns a fixed, clearly-labelled sample (DEMO makes no external calls). */
export const demoProfileExtractor: ProfileExtractor = {
  name: "DEMO_SAMPLE",
  async extract({ kind, url, file }) {
    return demoSampleExtraction(kind, file?.name ?? url ?? "");
  },
};

/** DEMO / fallback agent planner: rules over the notes and transcript, no model. */
export const ruleAgentPlanner: import("./types").AgentPlanner = {
  name: "DEMO_RULES",
  async plan(world) { return rulePlan(world); },
};

/**
 * DEMO registry: no network. A check-digit-valid business number is treated as an operating business,
 * except the documented closed sample number. Overseas: a valid LEI, EU VAT, SIREN or UK company number counts as found.
 */
export const DEMO_CLOSED_BRN = "9998100015"; // fictional sample used to show the "closed" result
export const demoBusinessRegistry: import("./types").BusinessRegistryProvider = {
  name: "DEMO",
  async checkKorea({ bno, representativeName, openingDate }) {
    const d = digitsOnly(bno);
    if (!isValidBrn(d)) return { status: "NOT_FOUND", identityMatch: null };
    if (d === DEMO_CLOSED_BRN) return { status: "CLOSED", identityMatch: null };
    return { status: "ACTIVE", identityMatch: representativeName?.trim() && openingDate ? true : null };
  },
  async checkIntl({ country, number }) {
    // Same coverage as LIVE: LEI, EU VAT, and the countries with an automatic register (France, UK) are "found";
    // other countries go to ops review, as they would in LIVE.
    if (isLei(number) || euVat(number, country)) return { found: true, active: true, registry: "DEMO" };
    const n = checkNumber(country, number);
    if (n.ok && schemeFor(country).registry !== "NONE") return { found: true, active: true, registry: "DEMO" };
    return null;
  },
};

/** DEMO: the code is shown on screen (labelled as a demo); nothing is emailed. */
export const demoCodeMailer: import("./types").CodeMailer = {
  async send(_to, code) { return { delivered: false, previewCode: code }; },
};
