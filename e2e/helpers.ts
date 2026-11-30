import { expect, type Page } from "@playwright/test";

export const IDS = {
  exporter: "00000007-0000-4000-8000-000000000001", // 김지현 · HANUL LAB
  buyerLionCity: "00000007-0000-4000-8000-000000000207", // Tan Wei Ling · Lion City Beauty Hub
  lionCity: "00000002-0000-4000-8000-000000000007",
};

/** DEMO login: picks a persona on /login. Never available in LIVE mode. */
export async function loginAs(page: Page, role: "EXPORTER" | "BUYER" | "ADMIN", profileId?: string) {
  await page.goto("/login");
  const card = page.getByTestId(`demo-role-${role}`);
  if (profileId) await card.locator("select").selectOption(profileId);
  await card.getByRole("button").last().click();
  await expect(page).toHaveURL(/\/app\//);
}

export async function noHorizontalOverflow(page: Page) {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw).toBeLessThanOrEqual(iw + 1);
}
