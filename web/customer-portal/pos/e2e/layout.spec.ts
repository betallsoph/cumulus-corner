import { expect, test } from "@playwright/test";
import {
  advance,
  flowToPaymentNhomBan,
  onDoneScreen,
  onIdleScreen,
  openPos,
  shot,
  startVi,
} from "./helpers/pos";

async function assertNoHorizontalScroll(page: import("@playwright/test").Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth + 1);
}

async function assertPrimaryButtonsTall(page: import("@playwright/test").Page) {
  const heights = await page.locator(".pos-btn:not(.pos-btn--lang)").evaluateAll((els) =>
    els.map((el) => (el as HTMLElement).getBoundingClientRect().height),
  );
  for (const h of heights) {
    expect(h).toBeGreaterThanOrEqual(64);
  }
}

test.describe("27 — Bố cục hai hướng iPad", () => {
  test("mọi màn chính không cuộn ngang, nút đủ cao", async ({ page }, testInfo) => {
    await openPos(page, "demo");
    await assertNoHorizontalScroll(page);
    await assertPrimaryButtonsTall(page);

    await startVi(page);
    await assertNoHorizontalScroll(page);
    await assertPrimaryButtonsTall(page);

    await flowToPaymentNhomBan(page);
    await assertNoHorizontalScroll(page);
    await assertPrimaryButtonsTall(page);

    await advance(page, 8_000);
    await onDoneScreen(page);
    await assertNoHorizontalScroll(page);
    await assertPrimaryButtonsTall(page);

    await page.getByRole("button", { name: "Xong" }).click();
    await onIdleScreen(page);

    await shot(page, testInfo.project.name, "vi", "layout-done-check");
  });
});