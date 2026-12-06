import type { MatchReason, Role } from "@/types/domain";

/**
 * Match reasons are written from the brand's side ("Buyer is in a target export country"). When the buyer reads
 * them about a brand, the same facts are said to them as "you" / "your".
 */
const BUYER_EN: [RegExp, string][] = [
  [/^Buyer is in a target export country$/, "You're in one of the brand's target markets"],
  [/^Buyer distributes into a target country$/, "You sell into one of the brand's target markets"],
  [/^Buyer requires samples; not available$/, "You require samples; the brand can't provide them"],
  [/^Category not in buyer's sourcing list$/, "Not in your sourcing categories"],
  [/^Current demand is for other categories$/, "Your current demand is for other categories"],
  [/^Matches current demand: /, "Matches your current demand: "],
  [/^No current sourcing demand registered$/, "You haven't posted a current demand"],
  [/^All buyer markets /, "All your markets "],
  [/^Buyer's order quantity /, "Your order quantity "],
  [/ \(new buyer\)$/, ""],
  [/the buyer's /g, "your "],
  [/buyer's /g, "your "],
];
const BUYER_KO: [RegExp, string][] = [
  [/^바이어 유통 지역에 희망 국가 포함$/, "내 유통 지역에 브랜드 희망 국가 포함"],
  [/^희망 수출 국가 일치$/, "브랜드 희망 수출 국가에 있음"],
  [/^현재 구매 수요 일치: /, "내 구매 수요 일치: "],
  [/^현재 구매 수요는 다른 제품군$/, "내 구매 수요는 다른 제품군"],
  [/ \(신규 바이어\)$/, ""],
  [/바이어가 /g, "내가 "],
  [/바이어 /g, "내 "],
];

export function reasonLabelFor(label: MatchReason["label"], viewer: Role | null | undefined): MatchReason["label"] {
  if (viewer !== "BUYER") return label;
  const apply = (s: string, rules: [RegExp, string][]) => rules.reduce((acc, [re, to]) => acc.replace(re, to), s);
  return { ko: apply(label.ko, BUYER_KO), en: apply(label.en, BUYER_EN) };
}
