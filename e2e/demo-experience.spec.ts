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
  await page.locator("#ob-website").fill("trialco.example");
  // business registration: a mistyped number is caught before any lookup, then the NTS check runs in the background
  await page.locator("#ob-bno").fill("2208112342");
  await page.locator("#ob-rep").fill("김대표");
  await page.locator("#ob-opened").fill("2019-03-02");
  await expect(page.locator("#ob-contactName")).toHaveValue("새 기업 담당자 (체험)");
  await page.getByTestId("onboarding-next").click();
  await expect(page.locator("#ob-bno")).toHaveAttribute("aria-invalid", "true");
  await page.locator("#ob-bno").fill("2208112341");
  await expect(page.locator("#ob-bno")).toHaveValue("220-81-12341");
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
  const countries = page.getByTestId("ob-countries").getByRole("combobox");
  await countries.fill("캐나다");
  await countries.press("Enter");
  await expect(page.getByRole("button", { name: "캐나다 빼기" })).toBeVisible();
  await nextStep(page);

  // 4. discover buyers → 5. meeting + pre-chat request
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await nextStep(page);
  await expect(page.getByTestId("composer-partner")).toBeVisible();
  const partner = (await page.getByTestId("composer-partner").innerText()).trim();
  // the request waits for the company check: business already confirmed in the background, the person confirms a work email
  await expect(page.getByTestId("composer-check-needed")).toBeVisible();
  await expect(page.getByTestId("composer-send")).toBeDisabled();
  await page.getByTestId("composer-check-open").click();
  await expect(page.getByTestId("check-business")).toHaveAttribute("data-state", "VERIFIED");
  await page.locator("#vf-email").fill("kim@gmail.com");
  await page.getByTestId("check-email-send").click();
  await expect(page.getByText("개인 메일(Gmail, 네이버 등)로는")).toBeVisible();
  await page.locator("#vf-email").fill("kim@trialco.example");
  await page.getByTestId("check-email-send").click();
  const code = (await page.getByTestId("check-email-demo-code").locator("strong").innerText()).trim();
  expect(code).toMatch(/^\d{6}$/);
  await page.locator("#vf-code").fill(code);
  await page.getByTestId("check-email-confirm").click();
  await expect(page.getByTestId("composer-check-needed")).toBeHidden();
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

test("a new buyer finishes a three-step setup and lands on Home", async ({ page }) => {
  await page.goto("/login?demo=new-buyer");
  await expect(page.getByTestId("onboarding")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("navigation", { name: "Setup steps" }).getByRole("listitem")).toHaveCount(3);
  await page.locator("#ob-b-name").fill("Lumen Retail GmbH");
  await page.locator("#ob-b-hq").click();
  await page.getByRole("option", { name: /Germany/ }).click();
  await page.locator("[data-testid=ob-b-type] [role=radio]").first().click();
  await page.locator("#ob-b-contact").fill("Anna Weber");
  await page.getByTestId("onboarding-next").click();
  // Step 2 asks only what matching needs; key accounts and track record live in the profile.
  await expect(page.locator("#onboarding-title")).toHaveText("Sales channels and countries");
  await expect(page.getByText("Import track record")).toHaveCount(0);
  await page.locator("[data-testid=ob-b-channels] [role=checkbox], [data-testid=ob-b-channels] button").first().click();
  await page.getByTestId("onboarding-next").click();
  await expect(page.locator("#onboarding-title")).toHaveText("What you source");
  await expect(page.getByText("Required certifications")).toHaveCount(0);
  await page.locator("button[aria-pressed], [role=checkbox]").filter({ hasText: /Skincare/ }).first().click();
  // The last step asks once whether to take meeting requests (on by default); the same switch is on the Meetings page.
  const taking = page.getByTestId("ob-b-taking-requests").getByRole("switch");
  await expect(taking).toBeChecked();
  await taking.click();
  await expect(taking).not.toBeChecked();
  await page.getByTestId("onboarding-next").click();
  await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 30_000 });
  await expect(page.getByText("No requests yet.", { exact: false })).toBeVisible();
  await expect(page.getByText("Company and contact check")).toBeVisible();
  await page.goto("/app/meetings");
  await expect(page.getByTestId("taking-requests").getByRole("switch")).not.toBeChecked();
});

test("demo visitors without company data fill each setup step with an example", async ({ page }) => {
  await page.goto("/login?demo=new-seller");
  await expect(page.getByTestId("onboarding")).toBeVisible({ timeout: 30_000 });
  for (const title of ["브랜드 정보", "제품 등록", "희망 바이어 조건"]) {
    await expect(page.locator("#onboarding-title")).toHaveText(title);
    await expect(page.getByTestId("brand-panel").last()).toHaveAttribute("data-visual", /.+/); // each step has its own still panel
    await page.getByTestId("onboarding-demo-fill").click();
    await page.getByTestId("onboarding-next").click();
  }
  await expect(page.locator("#onboarding-title")).toHaveText("추천 바이어", { timeout: 15_000 });
  // Finding buyers and requesting a meeting are optional: one skip goes straight to the review step.
  await page.getByTestId("onboarding-skip").click();
  await expect(page.locator("#onboarding-title")).toHaveText("설정 확인");
});
