import { expect, test } from "@playwright/test";
import { noHorizontalOverflow } from "./helpers";

const AD_B = "/buyer-meeting?utm_source=facebook&utm_medium=paid_social&utm_campaign=buyer_validation&utm_content=ad_b";

test("ad landing: tracks the visit, validates, and accepts an application", async ({ page }) => {
  const pageView = page.waitForRequest((r) => r.url().endsWith("/api/landing/event") && r.postDataJSON()?.event === "page_view");
  await page.goto(AD_B);
  const pv = (await pageView).postDataJSON();
  expect(pv.utm).toMatchObject({ utm_source: "facebook", utm_content: "ad_b" });
  // Visitors from ad B see ad B's own words first.
  await expect(page.getByRole("heading", { level: 1 })).toContainText("직접 고른 해외 바이어");
  await expect(page.getByText("정식 출시를 준비하고 있습니다").first()).toBeVisible();
  await noHorizontalOverflow(page);

  // CTA click is recorded with its location and lands on the form.
  const cta = page.waitForRequest((r) => r.url().endsWith("/api/landing/event") && r.postDataJSON()?.event === "cta_click");
  await page.locator('[data-lp-cta="hero"]').click();
  expect((await cta).postDataJSON().ctaLocation).toBe("hero");

  const form = page.getByTestId("lp-apply-form");
  await form.getByRole("button", { name: "사전 이용 신청하기" }).click();
  await expect(form.getByText("기업명을 입력해 주세요.")).toBeVisible();
  await expect(form.getByText("개인정보 수집·이용에 동의해 주셔야")).toBeVisible();

  await form.getByLabel("기업명").fill("테스트 화장품");
  await form.getByLabel("연락처").fill("e2e@example.com");
  await form.getByText("일본", { exact: true }).click();
  await form.getByText("베트남", { exact: true }).click();
  await form.getByText("[필수] 개인정보 수집·이용에 동의합니다.").click();
  const apply = page.waitForResponse((r) => r.url().endsWith("/api/landing/apply"));
  await form.getByRole("button", { name: "사전 이용 신청하기" }).click();
  expect((await apply).status()).toBe(200);
  await expect(page.getByTestId("lp-apply-success")).toContainText("접수되었습니다");
});

test("ad landing: server rejects an invalid application with field messages", async ({ request }) => {
  const res = await request.post("/api/landing/apply", {
    data: {
      sessionId: crypto.randomUUID(), visitorId: crypto.randomUUID(), utm: {}, privacyVersion: "x",
      fields: { companyName: "", contact: "bad", targetCountries: [], privacyConsent: false },
    },
  });
  expect(res.status()).toBe(400);
  const body = await res.json();
  expect(Object.keys(body.error.details.fields).sort()).toEqual(["companyName", "contact", "privacyConsent", "targetCountries"]);
});

test("ad landing: direct visits keep the general title; ad A sees its own words", async ({ page }) => {
  await page.goto("/buyer-meeting");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("해외 바이어와의 만남");
  await page.goto(AD_B.replace("ad_b", "ad_a"));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("우리 브랜드에 맞는 해외 바이어");
  await noHorizontalOverflow(page);
});

test("privacy policy page renders", async ({ page }) => {
  await page.goto("/buyer-meeting/privacy");
  await expect(page.getByRole("heading", { level: 1, name: "개인정보처리방침" })).toBeVisible();
  await noHorizontalOverflow(page);
});
