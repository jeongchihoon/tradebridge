import { expect, test } from "@playwright/test";
import { IDS, loginAs } from "./helpers";

/** The buyer's "taking meeting requests" switch lives on the Meetings page and saves at once (user directive 2026-12-06). */
test("buyer pauses new meeting requests from Meetings, and brands can no longer request", async ({ page }) => {
  await loginAs(page, "BUYER", IDS.buyerLionCity);
  await page.goto("/app/meetings");
  const sw = page.getByTestId("taking-requests").getByRole("switch");
  await expect(sw).toBeChecked();
  await sw.click();
  await expect(sw).not.toBeChecked();
  // Sentences are typeset with no-break spaces (localize), so match spaces with \s.
  await expect(page.getByText(/New\smeeting\srequests\sare\soff|새\s미팅\s요청을\s받지\s않습니다/)).toBeVisible();
  // Stays off after a reload (saved, no Save button needed).
  await page.reload();
  await expect(page.getByTestId("taking-requests").getByRole("switch")).not.toBeChecked();

  await loginAs(page, "EXPORTER");
  await page.goto(`/app/buyers/${IDS.lionCity}`);
  await expect(page.getByRole("button", { name: /미팅 요청|Request meeting/ }).first()).toBeDisabled();
});

test("the switch is only on the buyer's Meetings page, not in the profile form", async ({ page }) => {
  await loginAs(page, "EXPORTER");
  await page.goto("/app/meetings");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("taking-requests")).toHaveCount(0);
  await loginAs(page, "BUYER", IDS.buyerLionCity);
  await page.goto("/app/profile");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(/미팅 요청 받기|Accept meeting requests/)).toHaveCount(0);
});
