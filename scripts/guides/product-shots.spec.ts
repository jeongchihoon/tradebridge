/** Captures actual TradeBridge DEMO screens for the Graphite brand panels. */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { IDS, loginAs } from "../../e2e/helpers";

const out = path.join(process.cwd(), "public/images/product");
const FAKE_CAMERA = () => {
  if (!navigator.mediaDevices?.getUserMedia) return;
  navigator.mediaDevices.getUserMedia = async (constraints?: MediaStreamConstraints) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 1280, height: 720 });
    const context = canvas.getContext("2d")!;
    const gradient = context.createLinearGradient(0, 0, 1280, 720);
    gradient.addColorStop(0, "#46515b"); gradient.addColorStop(1, "#25272b");
    context.fillStyle = gradient; context.fillRect(0, 0, 1280, 720);
    const stream = canvas.captureStream(10);
    if (constraints?.audio) {
      const audio = new AudioContext();
      const destination = audio.createMediaStreamDestination();
      const oscillator = audio.createOscillator(); const gain = audio.createGain();
      gain.gain.value = 0; oscillator.connect(gain).connect(destination); oscillator.start();
      destination.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
    }
    return constraints?.video === false ? new MediaStream(stream.getAudioTracks()) : stream;
  };
};
async function consent(page: Page) {
  const card = page.getByTestId("consent-card");
  await expect(card).toBeVisible();
  for (const s of await card.getByRole("switch").all()) if ((await s.getAttribute("aria-checked")) !== "true") await s.click();
  await page.getByTestId("save-consent").click();
  await expect(page.getByTestId("save-consent")).toHaveCount(0);
  await page.waitForTimeout(500);
}

async function readyMeeting(page: Page) {
  await loginAs(page, "EXPORTER", IDS.exporter);
  await page.goto("/app/buyers");
  await page.getByTestId(`request-${IDS.lionCity}`).click();
  await page.locator("#req-msg").fill("제품 유통에 관해 상담하고 싶습니다.");
  await page.getByTestId("submit-meeting-request").click();
  await expect(page).toHaveURL(/\/app\/meetings\/[0-9a-f-]+$/);
  const url = new URL(page.url()).pathname;
  await loginAs(page, "BUYER", IDS.buyerLionCity);
  await page.goto(url);
  await page.getByTestId("accept-proposal").first().click();
  await page.getByTestId("confirm-schedule").click();
  await consent(page);
  await loginAs(page, "EXPORTER", IDS.exporter);
  await page.goto(url);
  await consent(page);
  return url;
}

async function locale(page: Page, lang: "ko" | "en") {
  await page.getByRole("button", { name: lang === "ko" ? "한국어" : "EN", exact: true }).first().click();
}

async function shot(page: Page, id: string, lang: string) {
  await expect(page.locator("main").first()).toBeVisible();
  await page.waitForTimeout(550);
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: path.join(out, `${id}-${lang}.jpg`), type: "jpeg", quality: 82, scale: "css", clip: { x: 0, y: 0, width: 1200, height: 800 }, animations: "disabled" });
}

/** Close-up of one part of a screen for the setup panel: sharp at the device scale, no sidebar or banner. */
async function focus(page: Page, id: string, lang: string, locators: ReturnType<Page["locator"]>[], pad = 16) {
  await page.waitForTimeout(550);
  const boxes = (await Promise.all(locators.map((l) => l.boundingBox()))).filter((b): b is NonNullable<typeof b> => !!b);
  const x = Math.max(0, Math.min(...boxes.map((b) => b.x)) - pad), y = Math.max(0, Math.min(...boxes.map((b) => b.y)) - pad);
  const right = Math.max(...boxes.map((b) => b.x + b.width)) + pad, bottom = Math.max(...boxes.map((b) => b.y + b.height)) + pad;
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: path.join(out, `focus-${id}-${lang}.jpg`), type: "jpeg", quality: 86, scale: "device", clip: { x, y, width: right - x, height: bottom - y }, animations: "disabled" });
}

test("capture Graphite panel screens from DEMO", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(FAKE_CAMERA);
  const meeting = await readyMeeting(page);
  for (const lang of ["ko", "en"] as const) {
    await loginAs(page, "EXPORTER", IDS.exporter);
    await locale(page, lang);
    await page.goto("/app/dashboard");
    await shot(page, "workspace", lang);
    await page.goto("/app/buyers");
    await expect(page.getByTestId("buyer-cards")).toBeVisible();
    await shot(page, "discover-buyers", lang);
    await focus(page, "buyer", lang, [page.getByTestId("buyer-cards").locator(":scope > *").first()]);
    await page.goto("/app/marketplace");
    await shot(page, "marketplace", lang);
    await focus(page, "products", lang, [page.getByTestId("product-card").nth(0), page.getByTestId("product-card").nth(1)]);

    await page.goto(`${meeting}/room?demoSpeed=3`);
    await expect(page.getByTestId("enter-room")).toBeVisible();
    await page.getByTestId("enter-room").click();
    await page.getByTestId("toggle-translation").click();
    await expect(page.getByTestId("live-caption")).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(6000);
    await shot(page, "meeting-room", lang);
    await focus(page, "captions", lang, [page.getByTestId("subtitle-panel")], 0);

    await loginAs(page, "BUYER", IDS.buyerLionCity);
    await locale(page, lang);
    await page.goto("/app/discover");
    await shot(page, "discover-brands", lang);
    await focus(page, "brand", lang, [page.getByTestId("discover-item").first()]);
  }
});
