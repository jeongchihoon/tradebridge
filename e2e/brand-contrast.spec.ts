import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { IDS, loginAs } from "./helpers";

/**
 * Matte Porcelain & Charcoal (user directive 2026-12-06; Blue Gunmetal before it): text on the brand material must meet WCAG AA against the colour that
 * is really behind it. For every text element on the brand material we hide the text, take a screenshot, and compare
 * the text colour with the background pixel inside its box that gives the LOWEST contrast. Photos in the stack are
 * skipped (their words sit on their own shade); buttons and links carry their own background.
 */

type Box = { x: number; y: number; w: number; h: number; rgba: number[]; large: boolean; text: string };

const lum = ([r, g, b]: number[]) => {
  const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a: number[], b: number[]) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

async function worstContrast(page: Page, container: string) {
  await page.locator(container).first().scrollIntoViewIfNeeded();
  const boxes: Box[] = await page.evaluate((sel) => {
    const out: Box[] = [];
    const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
    for (const root of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      if (!root.offsetParent && getComputedStyle(root).position !== "fixed") continue;
      for (const el of Array.from(root.querySelectorAll<HTMLElement>("*"))) {
        if (el.closest("[data-testid=photo-stack], a, button, [aria-hidden=true] figure")) continue;
        const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim());
        if (!own) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
        // Normalise any CSS colour syntax (rgb, color(srgb …), oklab) through a canvas pixel.
        ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = cs.color; ctx.fillRect(0, 0, 1, 1);
        const d = ctx.getImageData(0, 0, 1, 1).data;
        const m = [d[0], d[1], d[2], d[3] / 255];
        const size = parseFloat(cs.fontSize), weight = Number(cs.fontWeight);
        out.push({ x: r.left, y: r.top, w: r.width, h: r.height, rgba: [m[0], m[1], m[2], m[3] ?? 1], large: size >= 24 || (size >= 18.66 && weight >= 700), text: el.textContent!.trim().slice(0, 40) });
      }
    }
    return out;
  }, container);
  expect(boxes.length, `text found in ${container}`).toBeGreaterThan(0);

  const style = await page.addStyleTag({ content: `${container} * { color: transparent !important; text-shadow: none !important; } nextjs-portal { display: none !important; }` });
  const png = await page.screenshot();
  await style.evaluate((n) => (n as Element).remove());
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  const scale = info.width / page.viewportSize()!.width;

  const failures: string[] = [];
  for (const b of boxes) {
    let worst = Infinity;
    for (let y = Math.max(0, Math.floor(b.y * scale)); y < Math.min(info.height, Math.ceil((b.y + b.h) * scale)); y += 2) {
      for (let x = Math.max(0, Math.floor(b.x * scale)); x < Math.min(info.width, Math.ceil((b.x + b.w) * scale)); x += 2) {
        const i = (y * info.width + x) * info.channels;
        const bg = [data[i], data[i + 1], data[i + 2]];
        const a = b.rgba[3];
        const fg = [0, 1, 2].map((k) => b.rgba[k] * a + bg[k] * (1 - a));
        worst = Math.min(worst, ratio(fg, bg));
      }
    }
    const need = b.large ? 3 : 4.5;
    if (worst < need) failures.push(`"${b.text}" ${worst.toFixed(2)} < ${need}`);
  }
  expect(failures, `${container} on ${page.url()}`).toEqual([]);
}

test.describe("Brand material text contrast", () => {
  test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); });

  for (const [w, h] of [[1440, 900], [1280, 760], [1920, 1080]]) {
    test(`sign-in, sign-up and home at ${w}×${h}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      for (const path of ["/login?view=email", "/signup", "/signup?role=EXPORTER", "/signup?role=BUYER", "/signup?view=verify"]) {
        await page.goto(path);
        await expect(page.getByTestId("brand-panel").first()).toBeVisible();
        await worstContrast(page, "aside:not(.lg\\:hidden) [data-testid=brand-panel]");
      }
      await page.goto("/");
      await worstContrast(page, "section[aria-labelledby=hero-title]");
      await worstContrast(page, "section#buyers");
    });
  }

  test("phone: the short panel under the form", async ({ page }) => {
    for (const [w, h] of [[390, 844], [768, 1024]]) {
      await page.setViewportSize({ width: w, height: h });
      for (const path of ["/login?view=email", "/signup", "/signup?role=EXPORTER", "/signup?role=BUYER", "/signup?view=verify"]) {
        await page.goto(path);
        await worstContrast(page, "aside.lg\\:hidden [data-testid=brand-panel]");
      }
      await page.goto("/");
      await worstContrast(page, "section[aria-labelledby=hero-title]");
    }
  });

  test("onboarding panels for both roles", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const seller = "00000007-0000-4000-8000-000000000010";
    await loginAs(page, "EXPORTER", seller);
    for (const step of [0, 1, 2]) {
      await page.evaluate(({ seller, step }) => {
        const key = "tradebridge.demo.data.v1";
        const data = JSON.parse(localStorage.getItem(key)!);
        const done = ["company", "product", "market"].slice(0, step);
        data.onboarding_progress = [{ id: seller, role: "EXPORTER", step, doneSteps: done, completedAt: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }];
        localStorage.setItem(key, JSON.stringify(data));
      }, { seller, step });
      await page.goto("/app/onboarding");
      await expect(page.getByTestId("brand-panel").last()).toHaveAttribute("data-visual", /.+/);
      await worstContrast(page, ".hidden.lg\\:block [data-testid=brand-panel]");
    }
    await loginAs(page, "BUYER", IDS.buyerLionCity);
    for (const step of [0, 1, 2]) {
      await page.evaluate(({ id, step }) => {
        const key = "tradebridge.demo.data.v1";
        const data = JSON.parse(localStorage.getItem(key)!);
        const done = ["company", "distribution", "sourcing"].slice(0, step);
        data.onboarding_progress = [{ id, role: "BUYER", step, doneSteps: done, completedAt: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }];
        localStorage.setItem(key, JSON.stringify(data));
      }, { id: IDS.buyerLionCity, step });
      await page.goto("/app/onboarding");
      await expect(page.getByTestId("brand-panel").last()).toHaveAttribute("data-visual", /.+/);
      await worstContrast(page, ".hidden.lg\\:block [data-testid=brand-panel]");
    }
  });
});
