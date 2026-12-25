import { defineConfig, devices } from "@playwright/test";

/** Manual run: preview already up; no webServer npm run build. */
const baseURL = process.env.POS_PREVIEW_URL ?? "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "./e2e",
  testMatch: /roomio-capture\.spec\.ts/,
  timeout: 180_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL, trace: "off" },
  projects: [
    {
      name: "ipad-13",
      use: {
        ...devices["iPad Pro 11 landscape"],
        viewport: { width: 1366, height: 1024 },
        browserName: "chromium",
      },
    },
  ],
});
