import { expect, test, type Page } from "@playwright/test";
import { noHorizontalOverflow } from "./helpers";

/** One-click DEMO experience: start screen, "start from scratch" brand setup, ongoing deal on both sides, demo menu. */

const nextStep = (page: Page) => page.getByTestId("onboarding-next").click();

test("one-click start: a new brand sets up, adds several products, finds buyers and requests a meeting with pre-chat", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/login");
  await expect(page.getByTestId("demo-scenario-deal")).toBeVisible();
  await expect(page.getByTestId("demo-scenario-fresh")).toBeVisible();
  await expect(page.getByTestId("demo-role-EXPORTER")).toBeVisible(); // the old account picker is still there
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await noHorizontalOverflow(page);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.getByTestId("demo-fresh-seller").click();
  await expect(page).toHaveURL(/\/app\/onboarding/);

  // 1. company
  await page.locator("#ob-brand").fill("체험 브랜드");
  await page.locator("#ob-name").fill("체험 주식회사");
  await page.locator("#ob-nameEn").fill("Demo Trial Co.");
  await expect(page.locator("#ob-contactName")).toHaveValue("새 기업 담당자 (체험)");
  await nextStep(page);

  // 2. several products
  const fillProduct = async (name: string, en: string) => {
    await page.locator("#ob-p-name").fill(name);
    await page.locator("#ob-p-nameEn").fill(en);
    await page.locator("#ob-p-cat").click();
    await page.getByRole("option", { name: /스킨케어/ }).click();
    await page.locator("#ob-p-vol").fill("50");
    await page.locator("#ob-p-desc").fill("해외 바이어에게 소개할 체험용 제품입니다.");
    await page.locator("#ob-p-moq").fill("500");
    await page.locator("#ob-p-lead").fill("21");
    await page.getByTestId("ob-p-sample").getByRole("radio", { name: "가능" }).click();
  };
  await expect(page.locator("#ob-p-name")).toBeVisible();
  await fillProduct("체험 세럼", "Trial Serum");
  await page.getByTestId("onboarding-add-product").click();
  await expect(page.getByTestId("onboarding-products")).toContainText("체험 세럼");
  await fillProduct("체험 크림", "Trial Cream");
  await page.getByTestId("onboarding-add-product").click();
  await expect(page.getByTestId("onboarding-products")).toContainText("등록한 제품 2개");
  await nextStep(page);

  // 3. target markets
  const countries = page.getByTestId("ob-countries").getByRole("textbox");
  await countries.fill("캐나다");
  await countries.press("Enter");
  await expect(page.getByRole("button", { name: "캐나다 빼기" })).toBeVisible();
  await nextStep(page);

  // 4. discover buyers → 5. meeting + pre-chat request
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await nextStep(page);
  await expect(page.getByTestId("composer-partner")).toBeVisible();
  const partner = (await page.getByTestId("composer-partner").innerText()).trim();
  await page.getByTestId("composer-confirm").check();
  await page.getByTestId("composer-send").click();

  // 6. done → the request shows up in Meetings with the pre-meeting chat open (simulated payment in DEMO)
  await expect(page.getByTestId("onboarding-summary")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "내 워크스페이스 시작하기" }).click();
  await expect(page).toHaveURL(/\/app\/dashboard/);
  await page.goto("/app/meetings");
  await expect(page.getByRole("tab", { name: /상대 응답 대기 \(1\)/ })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("link", { name: new RegExp(partner) }).first().click();
  const chat = page.getByTestId("meeting-messages");
  await expect(chat).toBeVisible();
  await chat.getByLabel("답장 쓰기").fill("안녕하세요. 체험 세럼 샘플 조건을 먼저 여쭙고 싶습니다.");
  await chat.getByRole("button", { name: "보내기", exact: true }).click();
  await expect(chat).toContainText("체험 세럼 샘플 조건");

  // Starting again from scratch clears the previous demo company.
  await page.getByTestId("demo-menu").click();
  await page.getByTestId("demo-menu-fresh-seller").click();
  await expect(page).toHaveURL(/\/app\/onboarding/);
  await expect(page.locator("#ob-brand")).toHaveValue("");
});

test("ongoing deal on both sides: links enter directly, the demo menu switches roles, notes are approved by both", async ({ page, context }) => {
  // Brand side: the seeded meeting with Maple Glow already has notes the brand approved.
  await page.goto("/login?demo=seller");
  await expect(page).toHaveURL(/\/app\/dashboard/);
  await expect(page.getByTestId("demo-menu")).toBeVisible();
  await page.goto("/app/meetings/00000004-0000-4000-8000-000000000001");
  await expect(page.getByTestId("summary")).toBeVisible();

  // "Open the buyer side in a new tab" enters the buyer in its own tab; this tab stays the brand.
  await page.getByTestId("demo-menu").click();
  const [buyerTab] = await Promise.all([context.waitForEvent("page"), page.getByTestId("demo-menu-other-tab").click()]);
  await expect(buyerTab).toHaveURL(/\/app\//, { timeout: 30_000 });
  await buyerTab.goto("/app/meetings/00000004-0000-4000-8000-000000000001");
  await buyerTab.getByTestId("approve-summary").click();
  await expect(buyerTab.getByText("Approved by both")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("summary")).toBeVisible();
  await expect(page.getByTestId("approve-summary")).toHaveCount(0);

  // The demo menu switches this tab to the buyer, and back.
  await page.getByTestId("demo-menu").click();
  await page.getByTestId("demo-menu-buyer").click();
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.getByTestId("demo-menu").click();
  await page.getByTestId("demo-menu-seller").click();
  await expect(page.getByRole("heading", { name: "홈", exact: true })).toBeVisible();

  // Mobile: the demo menu stays reachable.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId("demo-menu")).toBeVisible();
  await noHorizontalOverflow(page);
});
