import { expect, type Page } from "@playwright/test";

export async function openToken(page: Page, token: string) {
  await page.goto(`/?t=${encodeURIComponent(token)}`);
}

export async function waitPastLoading(page: Page) {
  await expect(page.locator("#view-loading")).toBeHidden({ timeout: 20_000 });
}

export async function expectForm(page: Page) {
  await waitPastLoading(page);
  await expect(page.locator("#view-form")).toBeVisible();
}

export async function expectMessage(page: Page) {
  await waitPastLoading(page);
  await expect(page.locator("#view-message")).toBeVisible();
}

export async function pickFiles(page: Page, filePaths: string | string[]) {
  await page.locator("#file").setInputFiles(filePaths);
}

export async function waitReadyCount(page: Page, n: number) {
  await expect(page.locator('.photo[data-status="ready"]')).toHaveCount(n, { timeout: 30_000 });
}

export async function consentAndTapSend(page: Page) {
  await page.locator("#consent").check();
  await page.locator("#send").click();
}

export async function waitDone(page: Page) {
  await expect(page.locator("#view-done")).toBeVisible({ timeout: 60_000 });
}