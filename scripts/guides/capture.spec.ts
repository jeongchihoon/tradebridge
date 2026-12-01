/**
 * Captures the how-to tours shown in Settings → 사용법 (src/features/help/tours.ts).
 * Runs the real app in DEMO mode, walks each flow, and for every step saves a sharp screenshot plus the
 * position of the button to press. Run: `npm run guides:capture` (rebuild first if the UI changed).
 * Output: public/guides/tours/<tour>/<locale>.json and <locale>-<n>.jpg
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { IDS, loginAs } from "../../e2e/helpers";
import { TOURS } from "../../src/features/help/tours";

type Loc = "ko" | "en" | "ja";
type Box = { x: number; y: number; w: number; h: number } | null;
const OUT = path.join(process.cwd(), "public/guides/tours");
const VIEW = { width: 1280, height: 800 };

class Recorder {
  steps = new Map<string, { img: string; box: Box }[]>();
  constructor(private page: Page, private loc: Loc) {}
  async shot(tour: string, target?: Locator | null, pad = 6) {
    const def = TOURS.find((t) => t.id === tour)!;
    if (!def.locales.includes(this.loc)) return;
    let box: Box = null;
    if (target) {
      // Center it so sticky headers never cover the button.
      await target.evaluate((el) => el.scrollIntoView({ block: "center", inline: "nearest" }));
      await this.page.waitForTimeout(250);
      const b = await target.boundingBox();
      if (b) box = { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), w: b.width + pad * 2, h: b.height + pad * 2 };
    }
    await this.page.mouse.move(VIEW.width - 2, VIEW.height - 2); // no stray hover states
    await this.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.());
    await this.page.waitForTimeout(350);
    const list = this.steps.get(tour) ?? [];
    const file = `${this.loc}-${list.length + 1}.jpg`;
    mkdirSync(path.join(OUT, tour), { recursive: true });
    await this.page.screenshot({ path: path.join(OUT, tour, file), type: "jpeg", quality: 82 });
    list.push({ img: `/guides/tours/${tour}/${file}`, box });
    this.steps.set(tour, list);
  }
  save() {
    for (const [tour, steps] of this.steps) {
      const def = TOURS.find((t) => t.id === tour)!;
      expect(steps.length, `${tour} ${this.loc}: captured steps must match captions`).toBe(def.steps.length);
      writeFileSync(path.join(OUT, tour, `${this.loc}.json`), JSON.stringify({ ...VIEW, steps }, null, 1) + "\n");
    }
  }
}

/** Calm stand-in camera (soft gradient + initials) instead of Chrome's green test pattern. */
const FAKE_CAMERA = () => {
  const real = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices);
  if (!real) return;
  navigator.mediaDevices.getUserMedia = async (c?: MediaStreamConstraints) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 1280, height: 720 });
    const g = canvas.getContext("2d")!;
    const draw = () => {
      const grd = g.createLinearGradient(0, 0, 1280, 720);
      grd.addColorStop(0, "#3a4a66"); grd.addColorStop(1, "#1d2433");
      g.fillStyle = grd; g.fillRect(0, 0, 1280, 720);
      g.fillStyle = "rgba(255,255,255,0.14)"; g.beginPath(); g.arc(640, 330, 120, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(640, 640, 230, 150, 0, Math.PI, 0); g.fill();
    };
    draw(); setInterval(draw, 500);
    const stream = canvas.captureStream(10);
    if (c?.audio) {
      const ac = new AudioContext(); const dest = ac.createMediaStreamDestination();
      const o = ac.createOscillator(); const gain = ac.createGain(); gain.gain.value = 0; o.connect(gain).connect(dest); o.start();
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    }
    return c?.video === false ? new MediaStream(stream.getAudioTracks()) : stream;
  };
};

async function setLocale(page: Page, loc: Loc) {
  await page.evaluate((l) => { document.cookie = `NEXT_LOCALE=${l}; path=/; max-age=31536000; samesite=lax`; }, loc);
  await page.reload();
}
async function as(page: Page, role: "EXPORTER" | "BUYER", loc: Loc) {
  await loginAs(page, role, role === "EXPORTER" ? IDS.exporter : IDS.buyerLionCity);
  await setLocale(page, loc);
}
async function consent(page: Page) {
  const card = page.getByTestId("consent-card");
  for (const s of await card.getByRole("switch").all()) if ((await s.getAttribute("aria-checked")) !== "true") await s.click();
  await page.getByTestId("save-consent").click();
  await page.waitForTimeout(400);
}

for (const loc of ["ko", "en", "ja"] as Loc[]) {
  test(`capture tours (${loc})`, async ({ page }) => {
    test.setTimeout(300_000);
    page.on("dialog", (d) => d.accept());
    await page.addInitScript(FAKE_CAMERA);
    await page.addInitScript(() => {
      const css = "[data-demo-mark]{display:none!important} [data-sonner-toaster]{display:none!important} *{caret-color:transparent!important}";
      document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); });
    });
    const rec = new Recorder(page, loc);
    const exLoc: Loc = loc === "ja" ? "en" : loc; // exporter screens are Korean/English only
    const viewer: "EXPORTER" | "BUYER" = loc === "ja" ? "BUYER" : "EXPORTER";
    const T = (ko: string, en: string, ja = en) => (loc === "ko" ? ko : loc === "ja" ? ja : en);

    // ── Exporter: add a product
    await as(page, "EXPORTER", exLoc);
    await page.goto("/app/products");
    await rec.shot("add-product", page.getByTestId("new-product"));
    await page.getByTestId("new-product").click();
    await page.locator("#pname").fill(T("시카 진정 크림", "Cica Calming Cream"));
    await rec.shot("add-product", page.locator("#pname"));
    await page.locator("#pnameEn").fill("Cica Calming Cream");
    await page.locator("#desc").fill(T("병풀 추출물로 예민한 피부를 진정시키는 크림", "Soothing cream with centella for sensitive skin"));
    await page.getByPlaceholder("Niacinamide…").fill("Centella Asiatica, Panthenol,");
    await page.getByPlaceholder("50ml").fill("50ml");
    await page.locator("#price").fill("3.2");
    await page.locator("#moq").fill("1000");
    await page.getByPlaceholder("CPNP, Vegan…").fill("CPNP,");
    await rec.shot("add-product", page.locator("#price").locator("xpath=ancestor::div[contains(@class,'grid')][1]"));
    await rec.shot("add-product", page.getByTestId("save-product"));
    await page.getByTestId("save-product").click();
    await expect(page).toHaveURL(/\/app\/products$/);
    await rec.shot("add-product", page.getByRole("row", { name: /Cica Calming Cream/ }));

    // ── Exporter: request a meeting
    await page.goto("/app/buyers");
    await expect(page.getByTestId("buyer-cards")).toBeVisible();
    await rec.shot("request-meeting", page.getByTestId("buyer-cards").locator(":scope > *").first());
    await rec.shot("request-meeting", page.getByTestId(`request-${IDS.lionCity}`));
    await page.getByTestId(`request-${IDS.lionCity}`).click();
    const dialog = page.getByRole("dialog");
    await rec.shot("request-meeting", dialog.locator('input[type="datetime-local"]').first().locator("xpath=ancestor::div[contains(@class,'space-y-2')][1]"));
    await page.locator("#req-msg").fill(T("병풀 진정 크림 싱가포르 유통 상담을 요청드립니다.", "We'd like to discuss distributing our cica cream in Singapore."));
    await rec.shot("request-meeting", page.getByTestId("submit-meeting-request"));
    await page.getByTestId("submit-meeting-request").click();
    await expect(page).toHaveURL(/\/app\/meetings\/[0-9a-f-]+$/);
    const meetingUrl = new URL(page.url()).pathname;

    // ── Buyer: answer the request
    await as(page, "BUYER", loc);
    await page.goto("/app/meetings");
    await rec.shot("answer-request", page.locator(`a[href="${meetingUrl}"]`).first().locator("xpath=ancestor::tr[1]"));
    await page.goto(meetingUrl);
    await rec.shot("answer-request", page.getByTestId("accept-proposal").first());
    await page.getByTestId("accept-proposal").first().click();
    await rec.shot("answer-request", page.getByTestId("confirm-schedule"));
    await page.getByTestId("confirm-schedule").click();
    const card = page.getByTestId("consent-card");
    for (const s of await card.getByRole("switch").all()) await s.click();
    await rec.shot("answer-request", page.getByTestId("save-consent"));
    await page.getByTestId("save-consent").click();
    await page.waitForTimeout(400);

    // ── Join the interpreted meeting (exporter view in ko/en, buyer view in ja)
    if (viewer === "BUYER") { await as(page, "EXPORTER", exLoc); await page.goto(meetingUrl); await consent(page); await as(page, "BUYER", loc); }
    else await as(page, "EXPORTER", exLoc);
    await page.goto(`${meetingUrl}/room?demoSpeed=3`);
    if (viewer === "EXPORTER") await consent(page);
    await expect.poll(() => page.evaluate(() => !!document.querySelector("video")?.srcObject)).toBe(true);
    await rec.shot("join-meeting", page.getByTestId("camera-preview"));
    await rec.shot("join-meeting", page.getByTestId("enter-room"));
    await page.getByTestId("enter-room").click();
    await expect(page.getByTestId("toggle-translation")).toBeVisible();
    await rec.shot("join-meeting", page.getByTestId("toggle-translation"));
    await page.getByTestId("toggle-translation").click();
    await expect(page.getByTestId("live-caption")).toBeVisible({ timeout: 60_000 });
    await rec.shot("join-meeting", page.getByTestId("live-caption"));
    const issue = page.getByTestId("subtitle-panel").getByTestId("issue").first();
    await expect(issue).toBeVisible({ timeout: 90_000 });
    await rec.shot("join-meeting", issue);
    await expect(page.getByTestId("segment")).toHaveCount(15, { timeout: 120_000 });
    await page.getByTestId("end-meeting").click();
    await expect(page).toHaveURL(new RegExp(`${meetingUrl}$`));

    // ── Notes after the meeting (same viewer)
    await rec.shot("after-meeting", page.getByTestId("generate-summary"));
    await page.getByTestId("generate-summary").click();
    await expect(page.getByTestId("summary")).toBeVisible();
    await rec.shot("after-meeting", page.getByTestId("summary"), 0);
    await rec.shot("after-meeting", page.getByTestId("approve-summary"));
    await page.getByTestId("approve-summary").click();

    // ── Buyer: find a product and ask for a quote
    await as(page, "BUYER", loc);
    await page.goto("/app/marketplace");
    const first = page.getByTestId("product-card").first();
    await rec.shot("request-quote", first);
    await first.locator("a").first().click();
    await expect(page.getByTestId("open-quote")).toBeVisible();
    await rec.shot("request-quote", page.getByRole("heading", { level: 1 }));
    await rec.shot("request-quote", page.getByTestId("open-quote"));
    await page.getByTestId("open-quote").click();
    await page.locator("#qd").fill("Singapore");
    await rec.shot("request-quote", page.getByRole("dialog").locator("form"), 0);

    rec.save();
  });
}
