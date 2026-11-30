"use client";
/** Small, reusable inputs for the optional match-ready profile details (select-first, with "undecided" options). */
import { useTx } from "@/components/providers/app-providers";
import { Field, Select } from "@/components/ui/primitives";
import { COUNTRIES, READINESS_LABELS, VISIBILITY_LABELS } from "@/config/catalog";
import type { CountryReadiness, ReadinessStatus, Visibility, VisibilitySettings } from "@/types/domain";

/** Yes / No / Not decided (null). */
export function TriStateSelect({ id, value, onChange, yes, no, unset }: {
  id: string; value: boolean | null | undefined; onChange: (v: boolean | null) => void;
  yes: { ko: string; en: string }; no: { ko: string; en: string }; unset?: { ko: string; en: string };
}) {
  const tx = useTx();
  return (
    <Select id={id} value={value == null ? "" : value ? "yes" : "no"} onChange={(e) => onChange(e.target.value === "" ? null : e.target.value === "yes")}>
      <option value="">{tx(unset ?? { ko: "미정 · 협의 가능", en: "Not decided / open" })}</option>
      <option value="yes">{tx(yes)}</option>
      <option value="no">{tx(no)}</option>
    </Select>
  );
}

const DEFAULT_VIS: VisibilitySettings = { pricing: "PUBLIC", trackRecord: "MATCHED", evidence: "PRIVATE" };

export function VisibilityFields({ value, onChange, buyer }: { value: VisibilitySettings | undefined; onChange: (v: VisibilitySettings) => void; buyer?: boolean }) {
  const tx = useTx();
  const v = { ...DEFAULT_VIS, ...value };
  const rows: { key: keyof VisibilitySettings; label: { ko: string; en: string } }[] = [
    { key: "pricing", label: buyer ? { ko: "희망 구매 가격대", en: "Target purchase prices" } : { ko: "제품 공급 가격", en: "Product supply prices" } },
    { key: "trackRecord", label: buyer ? { ko: "매출·수입 실적, 회사소개서", en: "Revenue / import record, company deck" } : { ko: "판매 실적", en: "Sales track record" } },
    { key: "evidence", label: { ko: "검증 증빙 자료", en: "Verification evidence" } },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {rows.map((r) => (
        <Field key={r.key} label={tx(r.label)} htmlFor={`vis-${r.key}`}>
          <Select id={`vis-${r.key}`} value={v[r.key]} onChange={(e) => onChange({ ...v, [r.key]: e.target.value as Visibility })}>
            {(Object.keys(VISIBILITY_LABELS) as Visibility[]).map((k) => <option key={k} value={k}>{tx(VISIBILITY_LABELS[k])}</option>)}
          </Select>
        </Field>
      ))}
    </div>
  );
}

/** One status row per target country. Countries not listed stay "not provided". */
export function RegistrationReadinessFields({ countries, value, onChange }: { countries: string[]; value: CountryReadiness[] | undefined; onChange: (v: CountryReadiness[]) => void }) {
  const tx = useTx();
  const locale = tx({ ko: "ko", en: "en" }) as "ko" | "en";
  if (countries.length === 0) return <p className="text-sm text-muted-foreground">{tx({ ko: "희망 수출 국가를 먼저 고르면 나라별로 표시됩니다.", en: "Pick target countries first; each will be listed here." })}</p>;
  const get = (c: string) => value?.find((x) => x.country === c)?.status ?? "UNKNOWN";
  const set = (c: string, status: ReadinessStatus) => onChange([...(value ?? []).filter((x) => x.country !== c), { country: c, status }]);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {countries.map((c) => (
        <Field key={c} label={COUNTRIES[c]?.[locale] ?? c} htmlFor={`reg-${c}`}>
          <Select id={`reg-${c}`} value={get(c)} onChange={(e) => set(c, e.target.value as ReadinessStatus)}>
            {(Object.keys(READINESS_LABELS) as ReadinessStatus[]).map((k) => <option key={k} value={k}>{tx(READINESS_LABELS[k])}</option>)}
          </Select>
        </Field>
      ))}
    </div>
  );
}
