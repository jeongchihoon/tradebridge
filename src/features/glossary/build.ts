import type { Company, GlossaryTerm, Product } from "@/types/domain";
import type { GlossaryEntry } from "@/features/translation/verify";

/** Builds a per-meeting glossary from the base dictionary + the meeting's products/brand. */
export function buildMeetingGlossary(base: GlossaryTerm[], company: Company | null, products: Product[]): GlossaryEntry[] {
  const entries: GlossaryEntry[] = [];
  const seen = new Set<string>();
  const push = (e: GlossaryEntry) => {
    const k = `${e.ko}|${e.en}`.toLowerCase();
    if (!seen.has(k) && e.ko && e.en) { seen.add(k); entries.push(e); }
  };
  // The brand name itself ("IROUN") is a correct rendering too; only the legal English name was accepted before.
  if (company) push({ ko: company.brandName, en: company.nameEn, aliases: [company.name, company.brandName], category: "BRAND" });
  const ingredientText = products.flatMap((p) => [...p.keyIngredients, p.fullIngredients ?? ""]).join(" ").toLowerCase();
  for (const p of products) {
    push({ ko: p.name, en: p.nameEn, aliases: [], category: "PRODUCT" });
    if (p.volume) push({ ko: p.volume, en: p.volume, aliases: [], category: "SPEC" });
  }
  // Product-relevant ingredients first, then every other base term: speakers often mention
  // ingredients/terms that aren't in the selected products, and verification must still catch them.
  const isRelevant = (t: GlossaryTerm) => t.category !== "INGREDIENT" || [t.en, ...t.aliases].some((a) => ingredientText.includes(a.toLowerCase()));
  for (const t of [...base.filter(isRelevant), ...base.filter((t) => !isRelevant(t))]) {
    push({ ko: t.ko, en: t.en, aliases: t.aliases, category: t.category, avoid: t.avoid });
  }
  return entries;
}
