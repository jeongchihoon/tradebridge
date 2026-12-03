import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

test("DEMO login and sign-up meet automated WCAG AA checks", async ({ page }) => {
  for (const path of ["/login?view=email", "/signup", "/signup?role=BUYER", "/signup?view=verify", "/reset-password"]) {
    await page.goto(path);
    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), path).toEqual([]);
  }
});

test("DEMO onboarding editor and preview meet automated WCAG AA checks", async ({ page }) => {
  const seller = "00000007-0000-4000-8000-000000000010";
  await loginAs(page, "EXPORTER", seller);
  await page.evaluate((seller) => {
    const key = "tradebridge.demo.data.v1";
    const data = JSON.parse(localStorage.getItem(key)!);
    data.onboarding_progress = [{ id: seller, role: "EXPORTER", step: 1, doneSteps: ["company"], completedAt: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }];
    localStorage.setItem(key, JSON.stringify(data));
  }, seller);
  await page.goto("/app/onboarding");
  await expect(page.locator("#ob-p-name")).toBeVisible();
  for (const open of [false, true]) {
    if (open) await page.getByTestId("onboarding-preview-open").click();
    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), open ? "preview" : "editor").toEqual([]);
  }
});
