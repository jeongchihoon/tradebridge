import { describe, expect, it } from "vitest";
import { COUNTRY_DATA, MAIN_MARKETS, searchCountries } from "@/config/countries";
import { COUNTRIES } from "@/config/catalog";

describe("countries", () => {
  it("covers every UN member and has names in all three languages", () => {
    expect(Object.keys(COUNTRY_DATA).length).toBeGreaterThanOrEqual(193);
    for (const [code, c] of Object.entries(COUNTRY_DATA)) {
      expect(code).toMatch(/^[A-Z]{2}$/);
      expect(c.ko && c.en && c.ja).toBeTruthy();
    }
    for (const c of MAIN_MARKETS) expect(COUNTRY_DATA[c]).toBeDefined();
    expect(COUNTRIES.CA).toEqual({ ko: "캐나다", en: "Canada", ja: "カナダ" });
  });

  it("finds a country by any language, code or common alias", () => {
    expect(searchCountries("캐나다")[0]).toBe("CA");
    expect(searchCountries("uk")[0]).toBe("GB");
    expect(searchCountries("두바이")[0]).toBe("AE");
    expect(searchCountries("ベトナム")[0]).toBe("VN");
    expect(searchCountries("cote")).toContain("CI");
    expect(searchCountries("ja")[0]).toBe("JP");
  });

  it("puts main markets first among equal matches and respects exclusions", () => {
    expect(searchCountries("베", { name: (c) => COUNTRY_DATA[c].ko })[0]).toBe("VN");
    expect(searchCountries("korea", { exclude: ["KR"] })).not.toContain("KR");
    expect(searchCountries("  ")).toEqual([]);
  });
});
