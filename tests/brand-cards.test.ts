import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CARD_SETS, HOME_PHOTOS } from "@/features/brand/photos";
import { SCENES } from "@/features/brand/scenes";

const root = path.resolve(__dirname, "..");
const cards = Object.values(CARD_SETS).flat();
const slots = [...cards.map((c) => ({ slot: c.slot, photo: c.photo })), ...Object.values(HOME_PHOTOS).map((h) => ({ slot: h.slot, photo: h.photo }))];

/** Every "/images/photos/<name>.jpg" or "/images/brand/<name>.jpg" written anywhere else in src (pages, help, …). */
function photosUsedOutsideSlots(): string[] {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(tsx?|css)$/.test(e.name) && !p.endsWith(path.join("brand", "photos.ts"))) {
        for (const m of fs.readFileSync(p, "utf8").matchAll(/images\/((?:photos|brand)\/[a-z0-9-]+)\.jpg/g)) found.push(m[1]);
      }
    }
  };
  walk(path.join(root, "src"));
  return found;
}

describe("brand photos", () => {
  it("never shows the same photo twice anywhere on the site", () => {
    const all = [...slots.map((s) => s.photo), ...photosUsedOutsideSlots()];
    const dupes = all.filter((p, i) => all.indexOf(p) !== i);
    expect(dupes).toEqual([]);
  });

  it("gives every slot its own id, listed with a prompt in docs/PHOTO_BRIEF.md", () => {
    const ids = slots.map((s) => s.slot);
    expect(new Set(ids).size).toBe(ids.length);
    const brief = fs.readFileSync(path.join(root, "docs/PHOTO_BRIEF.md"), "utf8");
    const headings = [...brief.matchAll(/^#### ([a-z0-9-]+) /gm)].map((m) => m[1]);
    expect(headings.sort()).toEqual([...ids].sort());
  });

  it("uses only photos that exist and are credited", () => {
    for (const { slot, photo } of slots) {
      const [dir, name] = photo.split("/");
      expect(["photos", "brand"], photo).toContain(dir);
      if (dir === "brand") expect(name, `${slot} must use its own file`).toBe(slot);
      expect(fs.existsSync(path.join(root, "public/images", dir, `${name}.jpg`)), photo).toBe(true);
      const credits = fs.readFileSync(path.join(root, "public/images", dir, "CREDITS.md"), "utf8");
      expect(credits.includes(`\`${name}.jpg\``), photo).toBe(true);
    }
  });

  it("gives every step its own set of 3 to 5 photos, not the same number everywhere", () => {
    const used = Object.values(SCENES).map((s) => ("visual" in s ? s.visual : undefined)).filter(Boolean);
    expect(new Set(used).size).toBe(used.length);
    const counts = Object.values(CARD_SETS).map((set) => set.length);
    for (const n of counts) {
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(5);
    }
    expect(new Set(counts).size).toBeGreaterThan(1);
  });

  it("keeps each title phrase short enough for one line", () => {
    for (const c of cards) {
      for (const lang of ["ko", "ja"] as const) for (const p of c.title[lang].split("|")) expect(p.length, `${c.slot} ${lang}: ${p}`).toBeLessThanOrEqual(12);
      for (const p of c.title.en.split("|")) expect(p.length, `${c.slot} en: ${p}`).toBeLessThanOrEqual(25);
    }
  });
});
