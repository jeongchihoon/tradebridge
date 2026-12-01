import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { IDS, loginAs } from "./helpers";
import { TOURS } from "../src/features/help/tours";

test("how-to tours have a frame per caption and play in Settings", async ({ page }) => {
  for (const t of TOURS) for (const loc of t.locales) {
    const m = JSON.parse(readFileSync(`public/guides/tours/${t.id}/${loc}.json`, "utf8")) as { steps: unknown[] };
    expect(m.steps.length, `${t.id} ${loc}`).toBe(t.steps.length);
  }
  await loginAs(page, "EXPORTER", IDS.exporter);
  await page.goto("/app/settings");
  const tours = page.getByRole("region", { name: "제품 등록하기" });
  await expect(tours.locator("img").first()).toHaveJSProperty("complete", true);
  expect(await tours.locator("img").first().evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(1000);
  await page.goto("/app/help/product");
  await expect(page.getByRole("region", { name: "제품 등록하기" })).toBeVisible();
});
