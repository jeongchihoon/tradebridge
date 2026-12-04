import { expect, test } from "@playwright/test";
import { IDS, loginAs, noHorizontalOverflow } from "./helpers";

test("sample and small trial filters do not use the regular minimum quantity", async ({ page }) => {
  await loginAs(page, "BUYER", IDS.buyerLionCity);
  await page.goto("/app/marketplace");
  const product = page.getByTestId("product-card").filter({ hasText: "Daily Eye Palette" });
  await expect(product).toBeVisible();
  await page.getByLabel("Purchase purpose").selectOption("TRIAL");
  await page.getByLabel("Preferred trial quantity").fill("100");
  await expect(product).toBeVisible();
  await page.getByLabel("Purchase purpose").selectOption("SAMPLE");
  await expect(product).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await noHorizontalOverflow(page);
});
