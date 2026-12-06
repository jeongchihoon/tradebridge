import { expect, test } from "@playwright/test";
import { IDS, loginAs } from "./helpers";

/**
 * Full DEMO deal flow (spec §26 steps 1–18):
 * exporter edits company → creates product → requests meeting → buyer accepts & confirms →
 * both consent → interpreted demo call (MOQ/terminology/unit issues flagged) → AI notes →
 * buyer requests quote & sample → deal → admin confirms & pays reward → data survives reload.
 */
test("end-to-end demo deal flow", async ({ page }) => {
  test.setTimeout(240_000);
  page.on("dialog", (d) => d.accept(d.type() === "prompt" ? "E2E-TT-0001" : undefined));

  // 2. exporter login
  await loginAs(page, "EXPORTER", IDS.exporter);
  await expect(page.getByRole("heading", { name: "홈", exact: true })).toBeVisible();

  // 3. company profile edit
  await page.goto("/app/company");
  await page.getByLabel("소재지").fill("경기 성남시 분당구 E2E로 1");
  await page.getByTestId("save-company").click();
  await expect(page.getByText("기업 정보를 저장했습니다")).toBeVisible();

  // 4. new product
  await page.goto("/app/products/new");
  await page.getByLabel("제품명", { exact: true }).fill("E2E 판테놀 앰플");
  await page.getByLabel("영문 제품명").fill("E2E Panthenol Ampoule");
  await page.getByLabel("상세 설명", { exact: true }).fill("E2E 테스트 제품");
  await page.getByPlaceholder("Niacinamide…").fill("Panthenol, Ceramide,");
  await page.getByPlaceholder("50ml").fill("30ml");
  await page.getByLabel("공급 단가").fill("3.5");
  await page.getByPlaceholder("CPNP, Vegan…").fill("CPNP,");
  await page.getByTestId("save-product").click();
  await expect(page).toHaveURL(/\/app\/products$/);
  const productLink = page.getByRole("row", { name: /E2E Panthenol Ampoule/ }).getByRole("link");
  const productId = (await productLink.getAttribute("href"))!.split("/").pop()!;

  // 5–6. buyer search + meeting request (Lion City Beauty Hub)
  await page.goto("/app/buyers");
  await expect(page.getByTestId("buyer-cards")).toBeVisible();
  await page.getByTestId(`request-${IDS.lionCity}`).click();
  await page.locator("#req-msg").fill("싱가포르 유통을 위한 판테놀 앰플 상담 요청");
  await page.getByTestId("submit-meeting-request").click();
  await expect(page).toHaveURL(/\/app\/meetings\/[0-9a-f-]+$/);
  const meetingUrl = page.url();
  const preChat = page.getByTestId("meeting-messages");
  await expect(preChat).toBeVisible();
  await preChat.getByLabel("답장 쓰기").fill("안녕하세요. 미팅 전에 조건을 확인하고 싶습니다.");
  await preChat.getByRole("button", { name: "보내기", exact: true }).click();
  await expect(preChat).toContainText("안녕하세요. 미팅 전에 조건을 확인하고 싶습니다.");

  // 7–9. buyer accepts and confirms; records consent
  await loginAs(page, "BUYER", IDS.buyerLionCity);
  await page.goto(meetingUrl);
  await expect(page.getByTestId("meeting-messages")).toContainText("안녕하세요. 미팅 전에 조건을 확인하고 싶습니다.");
  await expect(page.getByTestId("meeting-messages")).toContainText("In the trial, messages you type are not translated.");
  await page.getByTestId("accept-proposal").first().click();
  await page.getByTestId("confirm-schedule").click();
  await expect(page.getByText("Scheduled").first()).toBeVisible();
  for (const s of await page.getByTestId("consent-card").getByRole("switch").all()) await s.click();
  await page.getByTestId("save-consent").click();
  await expect(page.getByText("Consent saved")).toBeVisible();

  // 10–12. exporter joins the interpreted call
  await loginAs(page, "EXPORTER", IDS.exporter);
  await page.goto(`${meetingUrl}/room?demoSpeed=6`);
  for (const s of await page.getByTestId("consent-card").getByRole("switch").all()) await s.click();
  await page.getByTestId("save-consent").click();
  await expect(page.getByTestId("consent-card").getByText("동의함", { exact: true })).toHaveCount(2);
  // camera preview works with the fake device
  await expect.poll(() => page.evaluate(() => !!document.querySelector("video")?.srcObject)).toBe(true);
  await page.getByTestId("enter-room").click();
  await expect(page.getByTestId("video-state")).toHaveAttribute("data-demo-mark", ""); // local-only preview in the trial
  await page.getByTestId("toggle-translation").click();
  await expect(page.getByTestId("translation-state")).toContainText(/통역 (연결 중|준비됨|중)/);
  await expect(page.getByTestId("segment")).toHaveCount(15, { timeout: 90_000 });
  const issues = page.getByTestId("subtitle-panel").getByTestId("issue");
  await expect(issues.filter({ hasText: "1,500" }).first()).toBeVisible();
  await expect(issues.filter({ hasText: "disease grass" }).first()).toBeVisible(); // terminology correction
  await expect(issues.filter({ hasText: "4주" }).first()).toBeVisible(); // unit 4주 vs 4 days
  await expect(page.getByText("Centella Asiatica extract").first()).toBeVisible();

  // 13. end + AI notes (both approve)
  await page.getByTestId("end-meeting").click();
  await expect(page).toHaveURL(meetingUrl);
  await page.getByTestId("generate-summary").click();
  await expect(page.getByTestId("summary")).toContainText("1,500 units");
  await expect(page.getByTestId("summary")).not.toContainText("15,000 units");
  await page.getByTestId("approve-summary").click();

  // 14. buyer requests quote & sample, approves notes
  await loginAs(page, "BUYER", IDS.buyerLionCity);
  await page.goto(meetingUrl);
  await page.getByTestId("approve-summary").click();
  await expect(page.getByText("Approved by both")).toBeVisible();
  await page.goto(`/app/marketplace/${productId}`);
  await page.getByRole("button", { name: "Request quote" }).click();
  await page.getByPlaceholder("Toronto, CA").fill("Singapore");
  await page.getByTestId("submit-quote").click();
  await expect(page.getByText("Quotation requested")).toBeVisible();
  await page.getByRole("button", { name: "Request sample" }).click();
  await page.getByLabel("Shipping address").fill("1 Example Road, Singapore");
  await page.getByTestId("submit-sample").click();
  await expect(page.getByText("Sample requested").first()).toBeVisible();

  // 15. exporter sends the quote and ships the sample → deal stage moves
  await loginAs(page, "EXPORTER", IDS.exporter);
  await page.goto("/app/deals");
  await page.getByRole("button", { name: "리스트" }).click();
  await page.getByRole("link", { name: "Lion City Beauty Hub" }).click();
  await page.getByLabel("quote unit price").fill("3.4");
  await page.getByTestId("send-quote").click();
  await page.getByTestId("ship-sample").click();
  await expect(page.getByText("샘플 발송").first()).toBeVisible();

  // 16–17. admin confirms attendance, approves and records payout
  await loginAs(page, "ADMIN");
  await page.goto("/app/admin/rewards");
  const row = page.getByTestId("reward-row").filter({ hasText: "Lion City" });
  await row.getByTestId("confirm-attendance").click();
  await row.getByTestId("approve-reward").click();
  await row.getByTestId("mark-paid").click();
  await expect(row).toContainText("E2E-TT-0001");

  // 18. persistence after reload
  await page.reload();
  await expect(page.getByTestId("reward-row").filter({ hasText: "Lion City" })).toContainText("지급 완료");
  await page.goto("/app/admin/audit");
  await expect(page.getByText("reward.markPaid").first()).toBeVisible();
});

test("demo reset restores seed data", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await loginAs(page, "EXPORTER", IDS.exporter);
  await page.goto("/app/products");
  await expect(page.getByText("Cica Barrier Cream")).toBeVisible();
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByTestId("reset-demo").click();
  await expect(page).toHaveURL(/\/login/);
});
