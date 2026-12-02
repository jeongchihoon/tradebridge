import { expect, test } from "@playwright/test";
import { IDS, loginAs, noHorizontalOverflow } from "./helpers";

test("landing, login and dashboard render without horizontal overflow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.getByRole("button", { name: "EN" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Connecting your brand");
  // Sign-up asks for the role first; a homepage CTA preselects it.
  await page.getByTestId("home-cta-buyer").click();
  await expect(page.getByTestId("signup-role-chosen")).toContainText("Buyer");
  await page.getByRole("button", { name: "Change type" }).click();
  await expect(page.getByTestId("signup-role-EXPORTER")).toBeVisible();
  await noHorizontalOverflow(page);
  await loginAs(page, "EXPORTER", IDS.exporter);
  await expect(page.getByText("HANUL LAB").first().or(page.getByRole("heading").first())).toBeVisible();
  await noHorizontalOverflow(page);
  await page.goto("/app/buyers");
  await noHorizontalOverflow(page);
  await page.goto("/app/meetings");
  await noHorizontalOverflow(page);
  for (const path of ["/app/saved", "/app/messages", "/app/preferences"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await noHorizontalOverflow(page);
  }
});
