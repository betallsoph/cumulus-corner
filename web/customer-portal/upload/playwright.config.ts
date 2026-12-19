import { defineConfig, devices } from "@playwright/test";

const previewPort = 4321;

export default defineConfig({
  testDir: "./e2e",
  testMatch: /(?:mock|look)\.spec\.ts/,
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    trace: "retain-on-failure",
    baseURL: `http://127.0.0.1:${previewPort}`,
  },
  webServer: {
    command: `npm run build && node scripts/serve-dist.mjs --port ${previewPort} --host 127.0.0.1`,
    url: `http://127.0.0.1:${previewPort}`,
    env: { ...process.env, PUBLIC_UPLOAD_API: "" },
    reuseExistingServer: false,
    timeout: 180_000,
  },
  projects: [
    {
      name: "iphone-webkit",
      use: { ...devices["iPhone 15"] },
    },
    {
      name: "android-chromium",
      use: { ...devices["Pixel 7"] },
    },
  ],
});