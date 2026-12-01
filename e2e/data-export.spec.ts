import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { IDS, loginAs } from "./helpers";

test("only admins can export data; each table downloads as CSV", async ({ page }) => {
  await loginAs(page, "EXPORTER", IDS.exporter);
  await page.goto("/app/admin/export");
  await expect(page.getByTestId("export-companies")).toHaveCount(0);

  await loginAs(page, "ADMIN");
  await page.goto("/app/admin/export");
  const download = page.waitForEvent("download");
  await page.getByTestId("export-companies").click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^tradebridge-companies-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = readFileSync((await file.path())!, "utf8");
  expect(csv.split("\n")[0]).toContain("nameEn");
  expect(csv).toContain("HANUL LAB");
  await page.goto("/app/admin/audit");
  await expect(page.getByText("data.export").first()).toBeVisible();
});
