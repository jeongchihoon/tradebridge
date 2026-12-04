import type { Meeting } from "@/types/domain";

export const awaitingBundlePayment = (m: Meeting) => m.bundlePayment === "PENDING";
export const chatAvailable = (m: Meeting) => !awaitingBundlePayment(m) && !["CANCELLED", "DECLINED", "EXPIRED", "NO_SHOW"].includes(m.status);
