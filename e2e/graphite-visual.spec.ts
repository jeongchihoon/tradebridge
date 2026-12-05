import { expect, test } from "@playwright/test";

test("DEMO login and buyer sign-up keep their desktop and phone layouts", async ({ page }) => {
  // The brand panel photos move; reduced motion shows the whole stack, still, so the comparison is stable.
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    for (const [path, name] of [["/login?view=email", "login"], ["/signup?role=BUYER", "buyer-signup"]]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page).toHaveScreenshot(`${name}-${width}.png`, { animations: "disabled", fullPage: true });
    }
  }
});

test("DEMO account forms can be reached and used by keyboard", async ({ page }) => {
  await page.goto("/login?view=email");
  await page.locator("#password").focus();
  await page.keyboard.press("Tab");
  const reveal = page.getByRole("button", { name: /비밀번호 표시|Show password/i });
  await expect(reveal).toBeFocused();
  await expect.poll(() => reveal.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.locator("#password")).toHaveAttribute("type", "text");
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("login-forgot")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/비밀번호|password/i);

  await page.goto("/signup?role=BUYER");
  await page.locator("#fn").focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("#em")).toBeFocused();
  await page.locator("#pw").focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /비밀번호 표시|Show password/i })).toBeFocused();
});

test("home profile example: the company logo sits on top of the cover, not under it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const logo = page.getByTestId("profile-example-logo");
  await logo.scrollIntoViewIfNeeded();
  // The top edge of the logo overlaps the cover strip; the element drawn there must be the logo itself.
  const onTop = await logo.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + 8);
    return !!hit && (hit === el || el.contains(hit));
  });
  expect(onTop).toBe(true);
});
