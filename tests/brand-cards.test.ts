import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CARD_SETS } from "@/features/brand/visuals";
import { SCENES } from "@/features/brand/scenes";

const root = path.resolve(__dirname, "..");
const photosDir = path.join(root, "public/images/photos");
const cards = Object.values(CARD_SETS).flat();

/** Every "/images/photos/<name>.jpg" written anywhere else in src (pages, help, …). */
function photosUsedOutsideCards(): string[] {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(tsx?|css)$/.test(e.name) && !p.endsWith(path.join("brand", "visuals.tsx"))) {
        for (const m of fs.readFileSync(p, "utf8").matchAll(/images\/photos\/([a-z0-9-]+)\.jpg/g)) found.push(m[1]);
      }
    }
  };
  walk(path.join(root, "src"));
  return found;
}

describe("brand photo cards", () => {
  it("never shows the same photo twice anywhere on the site", () => {
    const all = [...cards.map((c) => c.photo), ...photosUsedOutsideCards()];
    const dupes = all.filter((p, i) => all.indexOf(p) !== i);
    expect(dupes).toEqual([]);
  });

  it("uses only photos that exist and are credited", () => {
    const credits = fs.readFileSync(path.join(photosDir, "CREDITS.md"), "utf8");
    for (const p of [...cards.map((c) => c.photo), ...photosUsedOutsideCards()]) {
      expect(fs.existsSync(path.join(photosDir, `${p}.jpg`)), p).toBe(true);
      expect(credits.includes(`\`${p}.jpg\``), p).toBe(true);
    }
  });

  it("gives every step its own set of at least four cards", () => {
    const used = Object.values(SCENES).map((s) => ("visual" in s ? s.visual : undefined)).filter(Boolean);
    expect(new Set(used).size).toBe(used.length);
    for (const v of used) expect(CARD_SETS[v!].length).toBeGreaterThanOrEqual(4);
  });

  it("keeps each title phrase short enough for one card line", () => {
    for (const c of cards) {
      for (const lang of ["ko", "ja"] as const) for (const p of c.title[lang].split("|")) expect(p.length, `${c.photo} ${lang}: ${p}`).toBeLessThanOrEqual(12);
      for (const p of c.title.en.split("|")) expect(p.length, `${c.photo} en: ${p}`).toBeLessThanOrEqual(25);
    }
  });
});
