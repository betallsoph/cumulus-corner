import { defineConfig, devices } from "@playwright/test";

/** Chạy tay: PW preview đã bật; không qua webServer npm run build. */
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
      name: "ipad-ngang",
      use: { ...devices["iPad Pro 11 landscape"], browserName: "chromium" },
    },
    {
      name: "ipad-doc",
      use: { ...devices["iPad Pro 11"], browserName: "chromium" },
    },
  ],
});