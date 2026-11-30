import type { NotificationProvider, SummaryProvider } from "./types";
import { buildRuleSummary } from "@/features/summaries/rules";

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
