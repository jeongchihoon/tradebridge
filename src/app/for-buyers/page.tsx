import { notFound } from "next/navigation";
import { getAppMode } from "@/config/env";
import { BuyerTrialPage } from "@/features/buyer-trial/buyer-trial-page";

export const metadata = { title: "TradeBridge for buyers", robots: { index: false, follow: false } };

/** Buyer-only demo page: DEMO site only (user decision 2026-12-06: demo version only for now). */
export default function Page() {
  if (getAppMode() !== "demo") notFound();
  return <BuyerTrialPage />;
}
