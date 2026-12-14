import { defineConfig, devices } from "@playwright/test";

/**
 * Máy cloud thường thiếu lib hệ thống cho WebKit — đặt PW_USE_WEBKIT=1 để thử WebKit.
 * Mặc định: Chromium cùng viewport iPad Pro 11 như kế hoạch.
 */
const browserName =
  process.env.PW_USE_WEBKIT === "1" ? ("webkit" as const) : ("chromium" as const);

const previewPort = 4173;
const baseURL = `http://127.0.0.1:${previewPort}`;

export default defineConfig({
  testDir: "./e2e",
  testIgnore: [/roomio-capture\.spec\.ts/],
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run build && npm run preview -- --port ${previewPort}`,
    url: baseURL,
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: "ipad-ngang",
      use: {
        ...devices["iPad Pro 11 landscape"],
        browserName,
      },
    },
    {
      name: "ipad-doc",
      use: {
        ...devices["iPad Pro 11"],
        browserName,
      },
    },
  ],
});