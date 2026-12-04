import type { BuyerDemand, Product } from "@/types/domain";

/** A preference is never treated as a hard ceiling. Unknown/negotiable supply stays in discovery. */
export function orderQuantityFit(product: Pick<Product, "sampleAvailable" | "trialSupply" | "trialMinimum">, demand: Pick<BuyerDemand, "orderPurpose" | "quantityUndecided" | "quantity" | "trialQuantityLimit"> | null): "fit" | "check" | "exclude" {
  if (demand?.orderPurpose === "SAMPLE") return product.sampleAvailable ? "fit" : "exclude";
  if (demand?.orderPurpose === "TRIAL") {
    if (product.trialSupply === "UNAVAILABLE") return "exclude";
    if (product.trialSupply !== "AVAILABLE" || product.trialMinimum == null) return "check";
    if (demand.trialQuantityLimit != null && product.trialMinimum > demand.trialQuantityLimit) return "exclude";
    if (demand.quantityUndecided || demand.quantity.max == null) return "check";
    return product.trialMinimum <= demand.quantity.max ? "fit" : "check";
  }
  return "check";
}
