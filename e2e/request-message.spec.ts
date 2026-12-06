import { expect, test } from "@playwright/test";
import { IDS, loginAs } from "./helpers";

test("request keeps an IME draft across renders and sends the composed Korean text", async ({ page }) => {
  await loginAs(page, "EXPORTER", IDS.exporter);
  await page.goto("/app/buyers");
  await page.getByTestId(`request-${IDS.lionCity}`).click();
  const message = page.locator("#req-msg");
  await message.fill("ㅂㅗㄱㅗ ㅅㅣㅍㅇㅓ 1,500개 $3.50");
  await page.getByRole("button", { name: "한글 조합", exact: true }).click();
  await expect(message).toHaveValue("보고 싶어 1,500개 $3.50");
  await message.evaluate((element: HTMLTextAreaElement) => {
    element.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    element.value = "수출 상ㄷ";
    element.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true, inputType: "insertCompositionText", data: "ㄷ" }));
  });
  await page.locator("#dur").selectOption("45");
  await expect(message).toHaveValue("수출 상ㄷ");
  await page.getByTestId("submit-meeting-request").click();
  await expect(page.getByRole("alert")).toContainText("한글 입력을 마친 뒤");
  await message.evaluate((element: HTMLTextAreaElement) => {
    element.value = "수출 상담을 요청합니다. 최소 주문은 1,500개입니다.".normalize("NFD");
    element.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText" }));
  });
  await page.getByTestId("submit-meeting-request").click();
  await expect(page).toHaveURL(/\/app\/meetings\/[0-9a-f-]+$/);
  await expect(page.getByTestId("request-original")).toHaveText("수출 상담을 요청합니다. 최소 주문은 1,500개입니다.");
  await page.getByRole("button", { name: "상대방이 읽는 번역 보기" }).click();
  await page.getByLabel("번역 언어", { exact: true }).selectOption("ja");
  await expect(page.getByTestId("request-message")).toContainText("DEMO에서는 원문으로 확인합니다");
  await page.reload();
  await expect(page.getByTestId("request-original")).toHaveText("수출 상담을 요청합니다. 최소 주문은 1,500개입니다.");
});
