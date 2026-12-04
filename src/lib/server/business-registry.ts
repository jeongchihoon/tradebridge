import "server-only";
/**
 * LIVE registry lookups. VERIFICATION: implemented, not yet run against the real services (needs NTS_SERVICE_KEY;
 * VIES and GLEIF are keyless public APIs). Never logs the number, name or response body.
 *
 *   Korea  — NTS 사업자등록정보 상태조회(status) + 진위확인(validate), data.go.kr dataset 15081808.
 *   EU     — VIES VAT number check (European Commission REST API).
 *   Global — GLEIF LEI record (only when the buyer gives an LEI).
 *   France — API Recherche d'entreprises (SIREN; keyless; fields confirmed with a live request 2026-12-06).
 *   UK     — Companies House company profile (needs COMPANIES_HOUSE_API_KEY; fields from the official spec).
 * Anything else returns null → ops review with the official registry of that country.
 */
import { env } from "@/config/env";
import { digitsOnly, euVat, isLei } from "@/features/verification/rules";
import { checkNumber, schemeFor } from "@/features/verification/schemes";
import type { BusinessRegistryProvider, CodeMailer, KrBusinessStatus } from "@/lib/providers/types";
import { Resend } from "resend";

const NTS = "https://api.odcloud.kr/api/nts-businessman/v1";
const TIMEOUT = 6000;

async function postJson(url: string, body: unknown): Promise<Record<string, unknown> | null> {
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT), cache: "no-store" });
    return r.ok ? ((await r.json()) as Record<string, unknown>) : null;
  } catch { return null; }
}
async function getJson(url: string): Promise<Record<string, unknown> | null> {
  try {
    const r = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT), cache: "no-store" });
    if (r.status === 404) return {};
    return r.ok ? ((await r.json()) as Record<string, unknown>) : null;
  } catch { return null; }
}
type Row = Record<string, unknown>;
const first = (j: Row | null) => (Array.isArray(j?.data) ? (j!.data as Row[])[0] : undefined);

export function createLiveBusinessRegistry(): BusinessRegistryProvider {
  return {
    name: "LIVE",
    async checkKorea({ bno, representativeName, openingDate }) {
      const key = env.ntsServiceKey;
      if (!key) return null;
      const b_no = digitsOnly(bno);
      const q = `serviceKey=${encodeURIComponent(key)}&returnType=JSON`;
      const st = first(await postJson(`${NTS}/status?${q}`, { b_no: [b_no] }));
      if (!st) throw new Error("NTS_UNAVAILABLE");
      const code = String(st.b_stt_cd ?? "");
      const status: KrBusinessStatus = code === "01" ? "ACTIVE" : code === "02" ? "SUSPENDED" : code === "03" ? "CLOSED" : "NOT_FOUND";
      let identityMatch: boolean | null = null;
      if (status === "ACTIVE" && representativeName?.trim() && openingDate) {
        const v = first(await postJson(`${NTS}/validate?${q}`, { businesses: [{ b_no, start_dt: openingDate.replace(/-/g, ""), p_nm: representativeName.trim() }] }));
        if (!v) throw new Error("NTS_UNAVAILABLE");
        identityMatch = String(v.valid ?? "") === "01";
      }
      return { status, identityMatch };
    },
    async checkIntl({ country, number }) {
      if (isLei(number)) {
        const j = await getJson(`https://api.gleif.org/api/v1/lei-records/${encodeURIComponent(number.toUpperCase().replace(/\s/g, ""))}`);
        if (!j) throw new Error("GLEIF_UNAVAILABLE");
        const a = (j.data as Row | undefined)?.attributes as Row | undefined;
        if (!a) return { found: false, active: false, registry: "GLEIF" };
        const entity = a.entity as Row | undefined;
        const legalName = ((entity?.legalName as Row | undefined)?.name as string | undefined) ?? undefined;
        return { found: true, active: entity?.status === "ACTIVE", registry: "GLEIF", legalName };
      }
      const scheme = schemeFor(country);
      const n = checkNumber(country, number);
      if (n.ok && !n.lei && scheme.registry === "FR_SIRENE") {
        // A number that does not exist comes back as a result with an empty name.
        const j = await getJson(`https://recherche-entreprises.api.gouv.fr/search?q=${encodeURIComponent(n.normalized)}&page=1&per_page=5`);
        if (!j || !Array.isArray(j.results)) throw new Error("SIRENE_UNAVAILABLE");
        const r = (j.results as Row[]).find((x) => x.siren === n.normalized && typeof x.nom_complet === "string" && x.nom_complet);
        if (!r) return { found: false, active: false, registry: "FR_SIRENE" };
        return { found: true, active: r.etat_administratif === "A", registry: "FR_SIRENE", legalName: String(r.nom_complet) };
      }
      if (n.ok && !n.lei && scheme.registry === "GB_COMPANIES_HOUSE") {
        const key = env.companiesHouseApiKey;
        if (!key) return null;
        try {
          const r = await fetch(`https://api.company-information.service.gov.uk/company/${encodeURIComponent(n.normalized)}`, {
            headers: { Accept: "application/json", Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}` }, signal: AbortSignal.timeout(TIMEOUT), cache: "no-store",
          });
          if (r.status === 404) return { found: false, active: false, registry: "GB_COMPANIES_HOUSE" };
          if (!r.ok) throw new Error("CH_UNAVAILABLE");
          const j = (await r.json()) as Row;
          return { found: true, active: j.company_status === "active", registry: "GB_COMPANIES_HOUSE", legalName: typeof j.company_name === "string" ? j.company_name : undefined };
        } catch { throw new Error("CH_UNAVAILABLE"); }
      }
      const vat = euVat(number, country);
      if (vat) {
        const j = await getJson(`https://ec.europa.eu/taxation_customs/vies/rest-api/ms/${vat.country}/vat/${encodeURIComponent(vat.number)}`);
        if (!j || (typeof j.userError === "string" && j.userError !== "VALID" && j.userError !== "INVALID")) throw new Error("VIES_UNAVAILABLE");
        const valid = j.isValid === true || j.valid === true;
        const name = typeof j.name === "string" && j.name !== "---" ? j.name : undefined;
        return { found: valid, active: valid, registry: "VIES", legalName: name };
      }
      return null;
    },
  };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** LIVE work-email code via Resend. Without Resend this mailer is not created (document review instead). */
export function createResendCodeMailer(): CodeMailer {
  const client = new Resend(env.resendApiKey);
  return {
    async send(to, code, locale) {
      const ko = locale === "ko";
      const subject = ko ? `TradeBridge 회사 메일 확인 코드 ${code}` : `TradeBridge work email code ${code}`;
      const line = ko ? "회사 메일 확인 코드입니다. 10분 안에 입력해 주세요." : "Your work email confirmation code. Enter it within 10 minutes.";
      const tail = ko ? "요청하지 않았다면 이 메일을 무시하세요." : "If you didn't ask for this, ignore this email.";
      const { error } = await client.emails.send({
        from: env.emailFrom, to, subject,
        text: `${line}\n\n${code}\n\n${tail}`,
        html: `<p>${esc(line)}</p><p style="font-size:24px;font-weight:600;letter-spacing:4px">${esc(code)}</p><p style="color:#61646A">${esc(tail)}</p>`,
      });
      return { delivered: !error };
    },
  };
}
