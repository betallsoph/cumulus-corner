import { defineConfig, devices } from "@playwright/test";

const previewPort = 4173;
const baseURL = `http://127.0.0.1:${previewPort}`;

/** The door iPad is 13 inches, in landscape. An 11-inch one can stand in for it. */
const ipad11 = devices["iPad Pro 11 landscape"];
const ipad13 = {
  ...ipad11,
  viewport: { width: 1366, height: 1024 },
  screen: { width: 1366, height: 1024 },
};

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
    { name: "ipad-13", use: { ...ipad13, browserName: "chromium" } },
    { name: "ipad-11", use: { ...ipad11, browserName: "chromium" } },
    { name: "ipad-13-webkit", use: { ...ipad13, browserName: "webkit" } },
    { name: "ipad-11-webkit", use: { ...ipad11, browserName: "webkit" } },
  ],
});
