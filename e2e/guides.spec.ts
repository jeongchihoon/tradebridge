import { expect, test } from "@playwright/test";
import { IDS, loginAs } from "./helpers";

test("guide videos load with Korean and English captions", async ({ page }) => {
  await loginAs(page, "EXPORTER", IDS.exporter);
  for (const id of ["product", "request", "meeting-room", "after-meeting"]) {
    await page.goto(`/app/help/${id}`);
    const video = page.locator("video");
    await expect(video).toBeVisible();
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState)).toBeGreaterThan(0);
    const duration = await video.evaluate((element: HTMLVideoElement) => element.duration);
    expect(duration, id).toBeGreaterThanOrEqual(30);
    expect(duration, id).toBeLessThanOrEqual(90);
    await video.evaluate((element: HTMLVideoElement) => {
      for (const track of Array.from(element.textTracks)) track.mode = "hidden";
    });
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => Array.from(element.textTracks, (track) => ({ language: track.language, loaded: (track.cues?.length ?? 0) > 0 })))).toEqual([
      { language: "ko", loaded: true },
      { language: "en", loaded: true },
    ]);
  }
});
