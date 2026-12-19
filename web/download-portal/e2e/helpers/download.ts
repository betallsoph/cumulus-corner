import { expect, type Page } from "@playwright/test";

export async function openSession(page: Page, code: string) {
  await page.goto(`/s/${encodeURIComponent(code)}`);
}

export async function waitPastLoading(page: Page) {
  await expect(page.locator("#view-loading")).toBeHidden({ timeout: 30_000 });
}

export async function expectView(page: Page, id: string) {
  await waitPastLoading(page);
  await expect(page.locator(id)).toBeVisible();
}

export async function waitForReady(page: Page) {
  await expectView(page, "#view-ready");
}

export async function openFirstThumb(page: Page) {
  await page.locator(".thumb-btn").first().click();
  await expect(page.locator("#overlay")).toBeVisible();
}

export function stubNoCanShare(page: Page) {
  return page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: () => false,
    });
  });
}

export async function disableUnlockAutoPayMock(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __downloadMock?: { disableAutoPay: () => void } };
    if (!w.__downloadMock?.disableAutoPay) throw new Error("download mock disableAutoPay missing");
    w.__downloadMock.disableAutoPay();
  });
}

export async function payUnlockMock(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __downloadMock?: { pay: (id?: string) => void } };
    if (!w.__downloadMock?.pay) throw new Error("download mock pay helper missing");
    w.__downloadMock.pay();
  });
}