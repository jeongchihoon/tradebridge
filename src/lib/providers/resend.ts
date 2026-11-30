import "server-only";
import { Resend } from "resend";
import type { NotificationProvider } from "./types";
import { env } from "@/config/env";
import { renderEmail } from "./email-templates";

/** LIVE email via Resend. VERIFICATION: requires RESEND_API_KEY + verified sending domain. */
export function createResendProvider(): NotificationProvider {
  const client = new Resend(env.resendApiKey);
  return {
    name: "RESEND",
    async sendEmail(n, to, locale) {
      if (!to) return { status: "NOT_SENT", error: "no recipient email" };
      const { subject, html, text } = renderEmail(n, locale, env.appUrl);
      const { error } = await client.emails.send({ from: env.emailFrom, to, subject, html, text });
      if (error) return { status: "FAILED", to, error: error.message };
      return { status: "SENT", to };
    },
  };
}

/** Used in LIVE when Resend is not configured: in-app only, explicitly NOT_SENT (never faked). */
export const noEmailProvider: NotificationProvider = {
  name: "RESEND",
  async sendEmail(_n, to) { return { status: "NOT_SENT", to, error: "Resend not configured" }; },
};
