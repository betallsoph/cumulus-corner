import { defineConfig, devices } from "@playwright/test";

const previewPort = 4322;
const fakeApiPort = 4323;
const uploadPort = 4321;
const fakeApi = `http://127.0.0.1:${fakeApiPort}/download`;

export default defineConfig({
  testDir: "./e2e",
  testMatch: /(fake-api|save)\.spec\.ts/,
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
      command: `sh -c 'cd ../customer-portal/upload && if [ ! -d node_modules ]; then npm ci; fi && npm run build && node scripts/serve-dist.mjs --port ${uploadPort} --host 127.0.0.1'`,
      url: `http://127.0.0.1:${uploadPort}`,
      reuseExistingServer: false,
      timeout: 300_000,
    },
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