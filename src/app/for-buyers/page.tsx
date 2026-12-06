import { notFound } from "next/navigation";
import { getAppMode } from "@/config/env";
import { BuyerTrialPage } from "@/features/buyer-trial/buyer-trial-page";

const description = "Brands that fit your products and markets ask to meet. Try the buyer demo: no sign-up, fictional data.";
export const metadata = {
  title: { absolute: "TradeBridge for buyers" },
  description,
  robots: { index: false, follow: false },
  openGraph: { title: "TradeBridge for buyers", description, images: [{ url: "/og/buyers", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title: "TradeBridge for buyers", description, images: ["/og/buyers"] },
};

/** Buyer-only demo page: DEMO site only (user decision 2026-12-06: demo version only for now). */
export default function Page() {
  if (getAppMode() !== "demo") notFound();
  return <BuyerTrialPage />;
}
