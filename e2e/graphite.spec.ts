import { expect, test } from "@playwright/test";
import { loginAs, noHorizontalOverflow } from "./helpers";

const seller = "00000007-0000-4000-8000-000000000010";
const company = "00000001-0000-4000-8000-000000000010";

test("DEMO auth previews, local sign-up validation, and responsive pages", async ({ page }) => {
  for (const width of [1920, 1440, 1280, 1024, 768, 390, 375, 320]) {
    await page.setViewportSize({ width, height: 850 });
    for (const path of ["/", "/login", "/login?view=email", "/signup", "/signup?role=BUYER", "/signup?view=verify", "/reset-password"]) {
      await page.goto(path);
      await noHorizontalOverflow(page);
      if ((width === 1440 || width === 390) && (path === "/login?view=email" || path === "/signup?role=BUYER")) {
        await test.info().attach(`${path.replace(/[^a-z]+/g, "-")}-${width}`, { body: await page.screenshot({ fullPage: true, animations: "disabled" }), contentType: "image/png" });
      }
    }
  }

  await page.setViewportSize({ width: 1440, height: 850 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/login?view=email");
  await page.locator("#password").fill("temporary password");
  await page.getByRole("button", { name: /비밀번호 표시|Show password/i }).click();
  await expect(page.locator("#password")).toHaveAttribute("type", "text");
  await page.getByTestId("login-forgot").click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/비밀번호|password/i);

  await page.goto("/signup?role=BUYER");
  await page.locator("#fn").fill("Test Buyer");
  await page.locator("#em").fill("buyer@example.com");
  await page.locator("#pw").fill("validpass123");
  await page.getByTestId("signup-submit").click();
  await expect(page.locator("fieldset [role=alert]")).toContainText(/필수|agree/i);
  await page.getByTestId("signup-consent").check();
  await page.getByTestId("signup-submit").click();
  await expect(page.getByText(/계정이나 메일을 만들지 않습니다|does not create an account/i)).toBeVisible();
  await page.goto("/signup?view=verify");
  await expect(page.getByTestId("signup-verify")).toBeVisible();
});

test("DEMO onboarding keeps an unfinished product draft after save and exit", async ({ page }) => {
  await loginAs(page, "EXPORTER", seller);
  await page.evaluate(({ seller, company }) => {
    const key = "tradebridge.demo.data.v1";
    const data = JSON.parse(localStorage.getItem(key)!);
    data.products = data.products.filter((p: { companyId: string }) => p.companyId !== company);
    data.onboarding_progress = [{ id: seller, role: "EXPORTER", step: 1, doneSteps: ["company"], completedAt: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }];
    localStorage.setItem(key, JSON.stringify(data));
  }, { seller, company });
  await page.goto("/app/onboarding");
  await expect(page.getByTestId("brand-panel").last()).toHaveAttribute("data-scene", "sellerProduct");
  await expect(page.locator("#ob-p-lead")).toHaveValue("");
  await expect(page.getByTestId("ob-p-sample").getByRole("radio", { checked: true })).toHaveCount(0);
  await page.getByTestId("onboarding-preview-open").click();
  await expect(page.getByTestId("product-preview")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await page.locator("#ob-p-name").fill("임시 제품명");
  await page.getByTestId("ob-p-sample").getByRole("radio", { name: "불가" }).click();
  await page.getByRole("group", { name: "거래 조건" }).getByRole("button", { name: "CIF" }).click();
  await page.getByTestId("onboarding-exit").click();
  await expect(page).toHaveURL(/\/$/);
  await loginAs(page, "EXPORTER", seller);
  await expect(page.getByTestId("onboarding")).toBeVisible();
  await expect(page.locator("#ob-p-name")).toHaveValue("임시 제품명");
  await expect(page.getByTestId("ob-p-sample").getByRole("radio", { name: "불가" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("group", { name: "거래 조건" }).getByRole("button", { name: "CIF" })).toHaveAttribute("aria-pressed", "true");
});

test("DEMO save and exit stores a valid product with the existing product operation", async ({ page }) => {
  await loginAs(page, "EXPORTER", seller);
  await page.evaluate((seller) => {
    const key = "tradebridge.demo.data.v1";
    const data = JSON.parse(localStorage.getItem(key)!);
    data.onboarding_progress = [{ id: seller, role: "EXPORTER", step: 1, doneSteps: ["company"], completedAt: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }];
    localStorage.setItem(key, JSON.stringify(data));
  }, seller);
  await page.goto("/app/onboarding");
  await expect(page.locator("#ob-p-name")).not.toHaveValue("");
  await page.locator("#ob-p-name").fill("저장 확인 제품");
  await page.getByTestId("onboarding-exit").click();
  await expect(page).toHaveURL(/\/$/);
  await loginAs(page, "EXPORTER", seller);
  await expect(page.locator("#ob-p-name")).toHaveValue("저장 확인 제품");
  await expect.poll(() => page.evaluate((seller) => localStorage.getItem(`tb_onboarding_draft:${seller}:1`), seller)).toBeNull();
});

test("DEMO onboarding saves several products before continuing", async ({ page }) => {
  await loginAs(page, "EXPORTER", seller);
  await page.evaluate(({ seller, company }) => {
    const key = "tradebridge.demo.data.v1";
    const data = JSON.parse(localStorage.getItem(key)!);
    data.products = data.products.filter((product: { companyId: string }) => product.companyId !== company);
    data.onboarding_progress = [{ id: seller, role: "EXPORTER", step: 1, doneSteps: ["company"], completedAt: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }];
    localStorage.setItem(key, JSON.stringify(data));
  }, { seller, company });
  await page.goto("/app/onboarding");

  await page.getByTestId("onboarding-next").click();
  await expect(page.locator("#ob-p-name")).toHaveAttribute("aria-invalid", "true");
  const fillProduct = async (name: string, englishName: string) => {
    await page.locator("#ob-p-name").fill(name);
    await page.locator("#ob-p-nameEn").fill(englishName);
    await page.locator("#ob-p-cat").click();
    await page.getByRole("option", { name: /스킨케어/ }).click();
    await page.locator("#ob-p-vol").fill("50");
    await page.locator("#ob-p-desc").fill("해외 바이어에게 소개할 제품입니다.");
    await page.locator("#ob-p-moq").fill("100");
    await page.locator("#ob-p-lead").fill("14");
    await page.getByTestId("ob-p-sample").getByRole("radio", { name: "가능" }).click();
  };

  await fillProduct("첫 번째 제품", "First Product");
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    await noHorizontalOverflow(page);
    if (width === 390) await test.info().attach("multiple-products-390", { body: await page.screenshot({ fullPage: true, animations: "disabled" }), contentType: "image/png" });
  }
  await page.getByTestId("onboarding-add-product").click();
  await expect(page.getByTestId("onboarding-products")).toContainText("첫 번째 제품");
  await expect(page.locator("#ob-p-name")).toHaveValue("");
  await page.getByTestId("onboarding-exit").click();
  await expect(page).toHaveURL(/\/$/);
  await loginAs(page, "EXPORTER", seller);
  await expect(page.getByTestId("onboarding-products")).toContainText("첫 번째 제품");
  await expect(page.locator("#ob-p-name")).toHaveValue("");

  await fillProduct("두 번째 제품", "Second Product");
  await page.getByTestId("onboarding-add-product").click();
  await expect(page.getByTestId("onboarding-products")).toContainText("등록한 제품 2개");
  await expect(page.getByTestId("onboarding-products")).toContainText("두 번째 제품");
  await expect(page.locator("#ob-p-name")).toHaveValue("");
  await page.getByTestId("onboarding-next").click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("희망 바이어 조건");

  const names = await page.evaluate((company) => {
    const data = JSON.parse(localStorage.getItem("tradebridge.demo.data.v1")!);
    return data.products.filter((product: { companyId: string }) => product.companyId === company).map((product: { name: string }) => product.name);
  }, company);
  expect(names).toEqual(expect.arrayContaining(["첫 번째 제품", "두 번째 제품"]));
  expect(names).toHaveLength(2);
});
