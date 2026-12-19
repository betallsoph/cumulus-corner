import { expect, test } from "@playwright/test";

test("shell loads for /s/<code> fallback", async ({ page }) => {
  await page.goto("/s/smoke-demo");
  await expect(page.locator("[data-download-shell]")).toBeVisible();
  await expect(page.locator("[data-download-shell-status]")).toContainText(/shell/i);
});