import { defineConfig, devices } from "@playwright/test";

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
    command: `npm run build && npm run preview -- --strictPort --port ${previewPort}`,
    url: baseURL,
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: "ipad-ngang",
      use: {
        ...devices["iPad Pro 11 landscape"],
        browserName: "chromium",
      },
    },
    {
      name: "ipad-doc",
      use: {
        ...devices["iPad Pro 11"],
        browserName: "chromium",
      },
    },
    {
      name: "ipad-ngang-webkit",
      use: {
        ...devices["iPad Pro 11 landscape"],
        browserName: "webkit",
      },
    },
    {
      name: "ipad-doc-webkit",
      use: {
        ...devices["iPad Pro 11"],
        browserName: "webkit",
      },
    },
  ],
});