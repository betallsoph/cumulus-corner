import { defineConfig, devices } from "@playwright/test";

const previewPort = 4322;
const fakeApiPort = 4323;
const fakeApi = `http://127.0.0.1:${fakeApiPort}/download`;

export default defineConfig({
  testDir: "./e2e",
  testMatch: /shell\.spec\.ts/,
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    trace: "retain-on-failure",
    baseURL: `http://127.0.0.1:${previewPort}`,
  },
  webServer: [
    {
      command: `node scripts/fake-download-api.mjs --host 127.0.0.1 --port ${fakeApiPort}`,
      url: `http://127.0.0.1:${fakeApiPort}/health`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm run build && node scripts/serve-dist.mjs --port ${previewPort} --host 127.0.0.1`,
      url: `http://127.0.0.1:${previewPort}`,
      env: { ...process.env, PUBLIC_DOWNLOAD_API: fakeApi },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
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