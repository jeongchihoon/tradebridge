/**
 * Rule-based trade-term extraction from transcript segments (DEMO provider and LIVE fallback).
 * Extracts only values that are literally present in the speaker's ORIGINAL words.
 * Results are candidates; nothing becomes a contract term automatically.
 */
import type { Locale, TradeTermField, TranscriptSegment } from "@/types/domain";
import { detectCurrencies, detectIncoterms, extractDates, extractDurations, extractNumbers } from "./numbers";
import type { GlossaryEntry } from "./verify";

export interface TermCandidate { field: TradeTermField; value: string; segmentIds: string[]; sourceQuote: string }

const fmt = (n: number) => n.toLocaleString("en-US");

function numberNear(text: string, lang: Locale, keyword: RegExp): number | null {
  const k = text.search(keyword);
  if (k < 0) return null;
  const nums = extractNumbers(text, lang).filter((n) => n.index >= k - 2);
  return nums[0]?.value ?? null;
}

export function extractTradeTerms(segments: TranscriptSegment[], glossary: GlossaryEntry[] = []): TermCandidate[] {
  const out = new Map<string, TermCandidate>();
  const put = (field: TradeTermField, value: string, seg: TranscriptSegment) => {
    const key = `${field}:${value}`;
    const prev = out.get(key);
    if (prev) { if (!prev.segmentIds.includes(seg.id)) prev.segmentIds.push(seg.id); return; }
    out.set(key, { field, value, segmentIds: [seg.id], sourceQuote: seg.sourceText });
  };

  for (const seg of segments) {
    const t = seg.sourceText;
    const lang = seg.sourceLang;

    const moq = numberNear(t, lang, /MOQ|최소\s*주문\s*수량|minimum order/i);
    if (moq != null) put("moq", `${fmt(moq)} units`, seg);

    const priceKw = lang === "ko" ? /(개당|단가|공급가|가격)/ : /(per unit|unit price|price|each)/i;
    const cur = detectCurrencies(t);
    if (cur.length && priceKw.test(t)) {
      const m = t.match(/\$\s?(\d+(?:\.\d+)?)/) ?? t.match(/(\d+(?:\.\d+)?)\s*(달러|USD|dollars?)/i) ?? t.match(/USD\s?(\d+(?:\.\d+)?)/i);
      if (m) { put("unitPrice", `${m[1]}`, seg); put("currency", cur[0], seg); }
    }

    const qty = lang === "ko" ? t.match(/(?:첫\s*주문|주문|발주)[^.?!]*?(\d[\d,]*(?:\s*[천만]\s*\d*)?)\s*개/) : t.match(/(?:order|purchase)[^.?!]*?(\d[\d,]*)\s*(?:units|pcs|pieces)/i);
    if (qty && !/MOQ|최소|minimum/i.test(t.slice(0, qty.index ?? 0) + qty[0])) {
      const v = extractNumbers(qty[1], lang)[0]?.value;
      const after = t.slice((qty.index ?? 0) + qty[0].length, (qty.index ?? 0) + qty[0].length + 4);
      // "1,500개부터" / "from 1,500 units" describes a minimum, not an order quantity.
      if (v) put(/부터|이상/.test(after) || /from\s+\d/i.test(qty[0]) ? "moq" : "quantity", `${fmt(v)} units`, seg);
    }

    for (const inc of detectIncoterms(t)) {
      const port = t.match(new RegExp(`${inc}\\s+([A-Z][a-z]+|[가-힣]+항)`));
      put("incoterms", port ? `${inc} ${port[1]}` : inc, seg);
    }

    if (/리드\s*타임|납기|생산\s*기간|lead time|production time|ship within/i.test(t)) {
      const d = extractDurations(t, lang)[0];
      if (d) put("leadTime", `${d.days} days`, seg);
    }

    const date = extractDates(t, lang)[0];
    if (date && /납품|도착|배송|선적|deliver|arrive|ship/i.test(t)) put("deliveryDate", `${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`, seg);

    const pay = t.match(/T\/T[^.,?!]*|L\/C[^.,?!]*|(\d{1,3})\s*%\s*(?:deposit|선금|계약금|advance)[^.?!]*|(?:선금|계약금)\s*(\d{1,3})\s*%[^.?!]*/i);
    if (pay) put("paymentTerms", pay[0].trim(), seg);

    if (/샘플|sample/i.test(t) && /요청|보내|받|request|send|need|could/i.test(t)) put("sampleRequested", "yes", seg);

    const docs = new Set<string>();
    for (const g of glossary.filter((x) => x.category === "CERTIFICATION")) if (t.toLowerCase().includes(g.en.toLowerCase())) docs.add(g.en);
    for (const d of ["CPNP", "MoCRA", "PIF", "COA", "MSDS", "CFS", "GMP", "ISO 22716", "Certificate of Origin", "원산지 증명서"]) if (t.includes(d)) docs.add(d === "원산지 증명서" ? "Certificate of Origin" : d);
    if (docs.size) put("requiredDocuments", [...docs].join(", "), seg);

    if (/독점|exclusiv/i.test(t)) {
      const region = t.match(/(캐나다|미국|일본|베트남|Canada|United States|US|Japan|Vietnam|UAE)/);
      put("exclusivity", region ? `discussed (${region[1]})` : "discussed", seg);
    }

    for (const g of glossary.filter((x) => x.category === "PRODUCT")) {
      if (t.includes(g.ko) || t.toLowerCase().includes(g.en.toLowerCase())) put("product", g.en, seg);
    }
  }
  return [...out.values()];
}
