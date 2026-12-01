import { defineConfig } from "@playwright/test";

/** `npm run guides:capture`: records the how-to tours (scripts/guides/capture.spec.ts) against a DEMO build. */
const PORT = 3200;
export default defineConfig({
  testDir: "./scripts/guides",
  timeout: 300_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1.5,
    permissions: ["camera", "microphone"],
    launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"] },
  },
  webServer: { command: `npm run start -- -p ${PORT}`, port: PORT, reuseExistingServer: false, env: { APP_MODE: "demo" } },
});
