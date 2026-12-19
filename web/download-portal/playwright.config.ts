import { defineConfig, devices } from "@playwright/test";

const previewPort = 4322;
const uploadPort = 4321;
const ticketPort = 4324;

export default defineConfig({
  testDir: "./e2e",
  testMatch: /(mock|save|look)\.spec\.ts/,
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
      command: `sh -c 'cd ../customer-portal/pos && if [ ! -d node_modules ]; then npm ci; fi && npm run build && node ../../download-portal/scripts/prepare-ticket-look-e2e.mjs && node ../../download-portal/scripts/serve-dist.mjs --root build --port ${ticketPort} --host 127.0.0.1'`,
      url: `http://127.0.0.1:${ticketPort}`,
      reuseExistingServer: false,
      timeout: 300_000,
    },
    {
      command: `sh -c 'cd ../customer-portal/upload && if [ ! -d node_modules ]; then npm ci; fi && npm run build && node scripts/serve-dist.mjs --port ${uploadPort} --host 127.0.0.1'`,
      url: `http://127.0.0.1:${uploadPort}`,
      reuseExistingServer: false,
      timeout: 300_000,
    },
    {
      command: `npm run build && node scripts/serve-dist.mjs --port ${previewPort} --host 127.0.0.1`,
      url: `http://127.0.0.1:${previewPort}`,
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