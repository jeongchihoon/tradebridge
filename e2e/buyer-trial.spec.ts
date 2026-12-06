import { expect, test } from "@playwright/test";
import { noHorizontalOverflow } from "./helpers";

/**
 * Buyer-only demo (/for-buyers, user decisions 2026-12-06): English only, demo version only, the brand side and
 * role switching hidden, and leaving the app returns to /for-buyers.
 */
test("the buyer-only page opens the demo as a buyer without the brand side", async ({ page }) => {
  // A Korean browser still gets the English page.
  await page.goto("/login");
  await page.context().addCookies([{ name: "NEXT_LOCALE", value: "ko", url: new URL(page.url()).origin }]);
  await page.goto("/for-buyers");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Meet Korean beauty brands in your language");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByText(/브랜드|기업/)).toHaveCount(0);
  await noHorizontalOverflow(page);

  await page.getByTestId("buyer-trial-start").click();
  await expect(page).toHaveURL(/\/app\//, { timeout: 30_000 });
  await expect(page.getByRole("link", { name: "Discover brands" }).first()).toBeVisible();

  // The DEMO menu offers only the buyer side.
  await page.getByTestId("demo-menu").click();
  await expect(page.getByTestId("demo-menu-restart-buyer")).toBeVisible();
  await expect(page.getByTestId("demo-menu-seller")).toHaveCount(0);
  await expect(page.getByTestId("demo-menu-other-tab")).toHaveCount(0);
  await expect(page.getByTestId("demo-menu-fresh-seller")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("demo-banner-start")).toHaveAttribute("href", "/for-buyers");

  // No role switching in the account menu; signing out goes back to the buyer page.
  await page.getByRole("button", { name: "Account menu" }).click();
  await expect(page.getByRole("menuitem", { name: /Switch role/ })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/for-buyers$/);
});

test("the buyer-only page fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/for-buyers");
  await expect(page.getByTestId("buyer-trial-start")).toBeVisible();
  await noHorizontalOverflow(page);
});

test("in the buyer trial, accepting a brand request schedules it and shows the buyer's own side as You", async ({ page }) => {
  await page.goto("/for-buyers");
  await page.getByTestId("buyer-trial-start").click();
  await expect(page).toHaveURL(/\/app\//, { timeout: 30_000 });
  await page.goto("/app/meetings");
  await expect(page.getByTestId("meeting-row").filter({ hasText: "SEORIDAM" })).toContainText("You");
  await page.getByRole("link", { name: "IROUN" }).click();
  await expect(page.getByTestId("request-translated")).toContainText("Melting Cleansing Balm");
  await page.getByTestId("accept-proposal").first().click();
  // The brand's confirmation is simulated, so the buyer never sees a "Confirm schedule" step of their own.
  await expect(page.locator('[data-status="SCHEDULED"]').first()).toBeVisible();
  await expect(page.getByTestId("confirm-schedule")).toHaveCount(0);
  await expect(page.getByTestId("join-room")).toBeVisible();
});
