"use client";

import * as React from "react";
import { AnimatePresence } from "motion/react";
import { Search, X } from "lucide-react";
import { useTx } from "@/components/providers/app-providers";
import { Chip } from "@/components/ui/fields";
import { COUNTRIES } from "@/config/catalog";
import { COUNTRY_DATA, MAIN_MARKETS, fold, searchCountries, type CountryRegion } from "@/config/countries";
import { cn } from "@/lib/utils";

type T3 = { ko: string; en: string; ja: string };

/** Browsing tabs. Asia and the Americas are split into sub-groups inside the tab so long lists stay scannable. */
const TABS: { key: string; label: T3; groups: { label?: T3; region: CountryRegion }[] }[] = [
  { key: "asia", label: { ko: "아시아", en: "Asia", ja: "アジア" }, groups: [
    { label: { ko: "동아시아", en: "East Asia", ja: "東アジア" }, region: "eastAsia" },
    { label: { ko: "동남아시아", en: "Southeast Asia", ja: "東南アジア" }, region: "seAsia" },
    { label: { ko: "남아시아", en: "South Asia", ja: "南アジア" }, region: "southAsia" },
    { label: { ko: "중앙아시아", en: "Central Asia", ja: "中央アジア" }, region: "centralAsia" },
  ] },
  { key: "me", label: { ko: "중동", en: "Middle East", ja: "中東" }, groups: [{ region: "middleEast" }] },
  { key: "eu", label: { ko: "유럽", en: "Europe", ja: "ヨーロッパ" }, groups: [{ region: "europe" }] },
  { key: "am", label: { ko: "아메리카", en: "Americas", ja: "南北アメリカ" }, groups: [
    { label: { ko: "북미", en: "North America", ja: "北米" }, region: "northAmerica" },
    { label: { ko: "중남미", en: "Latin America", ja: "中南米" }, region: "latinAmerica" },
  ] },
  { key: "af", label: { ko: "아프리카", en: "Africa", ja: "アフリカ" }, groups: [{ region: "africa" }] },
  { key: "oc", label: { ko: "오세아니아", en: "Oceania", ja: "オセアニア" }, groups: [{ region: "oceania" }] },
];
const MAIN: T3 = { ko: "주요 시장", en: "Main markets", ja: "主要市場" };


/**
 * Country multi-select for every country in the world, kept compact:
 * picked countries as chips, main markets first, the rest by region tab, and a search box that finds a country by
 * its Korean, English or Japanese name (or a common alias such as "UK" or "두바이"). Enter adds the top result.
 */
export function CountryPicker({ value, onChange, label, exclude = ["KR"], single, testId, toolbar }: {
  value: string[]; onChange: (v: string[]) => void; label: string; exclude?: string[]; single?: boolean; testId?: string; toolbar?: React.ReactNode;
}) {
  const tx = useTx();
  const id = React.useId();
  const [q, setQ] = React.useState("");
  const [tab, setTab] = React.useState("main");
  const [active, setActive] = React.useState(0);
  const name = (c: string) => tx(COUNTRIES[c] ?? { ko: c, en: c, ja: c });
  const allowed = (c: string) => !!COUNTRY_DATA[c] && !exclude.includes(c);
  const toggle = (c: string) => onChange(single ? [c] : value.includes(c) ? value.filter((x) => x !== c) : [...value, c]);

  const term = fold(q.trim());
  const results = term ? searchCountries(q, { exclude, name }) : [];

  const pick = (c: string) => { toggle(c); setQ(""); };
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && results.length) { e.preventDefault(); setActive((i) => Math.min(i + 1, results.length - 1)); }
    if (e.key === "ArrowUp" && results.length) { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    if (e.key === "Enter") { e.preventDefault(); if (results[active]) pick(results[active]); }
    if (e.key === "Escape") setQ("");
  };

  const groups: { key: string; label?: T3; codes: string[] }[] = tab === "main"
    ? [{ key: "main", codes: MAIN_MARKETS.filter(allowed) }]
    : (TABS.find((t) => t.key === tab)?.groups ?? []).map((g) => ({ key: g.region, label: g.label, codes: Object.keys(COUNTRY_DATA).filter((c) => COUNTRY_DATA[c].r === g.region && allowed(c)).sort((a, b) => name(a).localeCompare(name(b))) }));
  const tabCodes = groups.flatMap((g) => g.codes);
  const allOn = tabCodes.length > 0 && tabCodes.every((c) => value.includes(c));
  const listId = `${id}-results`;

  const countryButton = (c: string) => {
    const on = value.includes(c);
    return (
      <button key={c} type="button" aria-pressed={on} onClick={() => toggle(c)}
        className={cn("h-9 rounded-full border px-3.5 text-[14px] transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97]",
          on ? "border-primary bg-selected font-medium text-primary" : "bg-card hover:border-silver hover:bg-porcelain")}>{name(c)}</button>
    );
  };

  return (
    <div className="overflow-hidden rounded-[14px] border bg-card" data-testid={testId}>
      <div className="flex items-center gap-2.5 border-b px-4 focus-within:bg-porcelain/40">
        <Search className="size-[18px] shrink-0 text-muted-foreground" aria-hidden />
        <input aria-label={label} role="combobox" aria-expanded={!!term} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={term && results[active] ? `${id}-opt-${results[active]}` : undefined}
          placeholder={tx({ ko: "국가 검색(예: 일본, Vietnam, 두바이)", en: "Search any country", ja: "国名で検索" })} value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={onKey}
          className="h-[52px] min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-subtle-foreground" />
        {q && <button type="button" onClick={() => setQ("")} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label={tx({ ko: "검색어 지우기", en: "Clear search", ja: "検索語を消去" })}><X className="size-4" aria-hidden /></button>}
        {!single && <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[13px] font-medium tabular-nums text-muted-foreground" aria-live="polite">{tx({ ko: `${value.length}개국 선택`, en: `${value.length} selected`, ja: `${value.length}か国選択` })}</span>}
      </div>

      {(toolbar || (!single && value.length > 0)) && (
        <div className="flex min-h-[52px] flex-wrap items-center gap-1.5 border-b bg-porcelain/40 px-3 py-2.5">
          <AnimatePresence initial={false}>
            {!single && value.map((c) => <Chip key={c} onRemove={() => toggle(c)} removeLabel={tx({ ko: `${name(c)} 빼기`, en: `Remove ${name(c)}`, ja: `${name(c)}を外す` })}>{name(c)}</Chip>)}
          </AnimatePresence>
          {toolbar && <div className="ml-auto flex items-center gap-1.5">{toolbar}</div>}
        </div>
      )}

      {term ? (
        <ul id={listId} role="listbox" aria-label={label} aria-multiselectable={!single} className="max-h-[300px] overflow-y-auto py-1.5">
          {results.map((c, i) => {
            const on = value.includes(c);
            return (
              <li key={c} id={`${id}-opt-${c}`} role="option" aria-selected={on}
                onMouseDown={(e) => e.preventDefault()} onClick={() => pick(c)} onMouseEnter={() => setActive(i)}
                className={cn("mx-1.5 flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 text-[15px]", i === active && "bg-porcelain")}>
                <span className={cn("flex-1", on && "font-medium text-primary")}>{name(c)}</span>
                <span className="text-[13px] text-subtle-foreground">{tx(regionLabel(COUNTRY_DATA[c].r))}</span>
                <span className={cn("w-12 text-right text-[13px]", on ? "font-medium text-primary" : "text-transparent")}>{tx({ ko: "선택됨", en: "Added", ja: "選択中" })}</span>
              </li>
            );
          })}
          {!results.length && <li className="px-4 py-6 text-center text-[14px] text-muted-foreground">{tx({ ko: "검색 결과가 없습니다", en: "No matches", ja: "該当なし" })}</li>}
        </ul>
      ) : (
        <div>
          <div role="tablist" aria-label={tx({ ko: "지역", en: "Region", ja: "地域" })} className="flex gap-1 overflow-x-auto border-b px-3 pt-2 [contain:inline-size] [scrollbar-width:none]">
            {[{ key: "main", label: MAIN }, ...TABS].map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
                className={cn("relative h-10 shrink-0 whitespace-nowrap px-3 text-[14px] transition-colors duration-150",
                  tab === t.key ? "font-semibold text-foreground after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:rounded-full after:bg-primary" : "text-muted-foreground hover:text-foreground")}>
                {tx(t.label)}
              </button>
            ))}
          </div>
          <div role="tabpanel" className="max-h-[260px] overflow-y-auto p-4">
            {!single && tabCodes.length > 1 && (
              <div className="-mt-1 mb-2 flex justify-end">
                <button type="button" onClick={() => onChange(allOn ? value.filter((c) => !tabCodes.includes(c)) : [...new Set([...value, ...tabCodes])])} className="rounded-md px-1.5 py-0.5 text-[13px] font-medium text-primary hover:bg-porcelain">
                  {allOn ? tx({ ko: "모두 해제", en: "Clear all", ja: "すべて解除" }) : tx({ ko: "모두 선택", en: "Select all", ja: "すべて選択" })}
                </button>
              </div>
            )}
            <div className="grid gap-4">
              {groups.filter((g) => g.codes.length).map((g) => (
                <div key={g.key}>
                  {g.label && <p className="mb-2 text-[12.5px] font-semibold text-subtle-foreground">{tx(g.label)}</p>}
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={g.label ? tx(g.label) : tx(MAIN)}>{g.codes.map(countryButton)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function regionLabel(r: CountryRegion): T3 {
  for (const t of TABS) for (const g of t.groups) if (g.region === r) return g.label ?? t.label;
  return MAIN;
}

/** Countries grouped by region, for single-choice lists (head office country). Sorted by the reader's language. */
export function useCountryGroups(exclude: string[] = []) {
  const tx = useTx();
  return TABS.flatMap((t) => t.groups.map((g) => ({
    label: tx(g.label ?? t.label),
    items: Object.keys(COUNTRY_DATA).filter((c) => COUNTRY_DATA[c].r === g.region && !exclude.includes(c)).map((c) => ({ value: c, label: tx(COUNTRIES[c]) })).sort((a, b) => a.label.localeCompare(b.label)),
  })));
}
