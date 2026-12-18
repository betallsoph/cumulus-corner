import { defineConfig } from "@playwright/test";

const previewPort = 4174;
const baseURL = `http://127.0.0.1:${previewPort}`;

export default defineConfig({
  testDir: "./e2e",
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
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: "desk-2560",
      use: {
        browserName: "chromium",
        viewport: { width: 2560, height: 1440 },
      },
    },
    {
      name: "desk-2048",
      use: {
        browserName: "chromium",
        viewport: { width: 2048, height: 1152 },
      },
    },
    {
      name: "desk-1920",
      use: {
        browserName: "chromium",
        viewport: { width: 1920, height: 1080 },
      },
    },
  ],
});