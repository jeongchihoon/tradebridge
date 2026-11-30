import type { MatchingWeights, RewardPolicy } from "@/types/domain";

/** Default matching weights (sum 100). Admins can override in platform settings. */
export const DEFAULT_MATCHING_WEIGHTS: MatchingWeights = {
  category: 30,
  country: 20,
  priceMoq: 20,
  channel: 15,
  engagement: 10,
  certification: 5,
};

export const DEFAULT_REWARD_POLICY: RewardPolicy = {
  enabled: true,
  amountPerMeeting: 50,
  currency: "USD",
  requireBothAttendance: true,
  responseGuaranteeEnabled: false,
};

export const DEFAULT_RESPONSE_HOURS = 72;

/**
 * Approximate FX to USD used ONLY to compare price ranges across currencies in matching.
 * Not for quotations. Update periodically or replace with a rates API.
 */
export const APPROX_USD_RATE: Record<string, number> = {
  USD: 1, KRW: 1 / 1380, JPY: 1 / 150, EUR: 1.08, VND: 1 / 25000, AED: 0.272, CAD: 0.73,
};
