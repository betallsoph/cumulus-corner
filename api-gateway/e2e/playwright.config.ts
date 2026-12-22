import { defineConfig, devices } from "@playwright/test";
import { realPayment } from "./payment.ts";

export default defineConfig({
  testDir: ".",
  testMatch: realPayment ? ["flow.spec.ts", "real.spec.ts"] : "flow.spec.ts",
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  globalSetup: "./global-setup.ts",
  globalTeardown: "./global-teardown.ts",
  use: {
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "gateway-flow",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 2560, height: 1440 },
      },
    },
  ],
});