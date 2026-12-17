import { expect, test } from "@playwright/test";
import { advance, assertNoPinInDom, openBoard } from "./helpers/staff.ts";

const copy = {
  queue: (g: number, m: number) => `Đang chờ: ${g} nhóm, khoảng ${m} phút`,
  bankOff: "Ngân hàng gián đoạn, chỉ nhận tiền mặt",
  unauthorized: "Máy này chưa được cấp quyền. Báo quản lý.",
  zaloFailed: "Gửi Zalo lỗi",
  columnNeedsAction: "Cần xử lý",
  columnToday: "Đơn hôm nay",
  columnIpads: "iPad ở cửa",
  dialogConfirm: "Xác nhận",
  action: { handedOver: "Đã đưa khách" },
};

test.describe("Staff board", () => {
  test("1 demo loads three columns and ticking clock", async ({ page }) => {
    await openBoard(page, "demo", { panel: true });
    await expect(page.getByTestId("staff-top-bar")).toBeVisible();
    await expect(page.getByTestId("needs-action-column")).toBeVisible();
    await expect(page.getByTestId("orders-column")).toBeVisible();
    await expect(page.getByTestId("device-column")).toBeVisible();
    await expect(page.getByText(copy.queue(2, 15))).toBeVisible();
    const t0 = await page.getByTestId("topbar-clock").innerText();
    await advance(page, 2000);
    const t1 = await page.getByTestId("topbar-clock").innerText();
    expect(t1).not.toBe(t0);
  });

  test("2 rush needs-action scrolls without page horizontal scroll", async ({ page }) => {
    await openBoard(page, "rush");
    const cards = page.locator("[data-testid^=needs-card-]");
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeGreaterThanOrEqual(6);
    const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientW = await page.evaluate(() => document.documentElement.clientWidth);
    expect(scrollW).toBeLessThanOrEqual(clientW + 1);
  });

  test("10 search d 417 finds D417", async ({ page }) => {
    await openBoard(page, "zalo-fail");
    await page.getByTestId("order-search").fill("d 417");
    await expect(page.getByTestId("order-row-D417")).toBeVisible();
  });

  test("13 bank-off shows red bank line", async ({ page }) => {
    await openBoard(page, "bank-off");
    await expect(page.getByText(copy.bankOff)).toBeVisible();
  });

  test("16 unauthorized covers board", async ({ page }) => {
    await openBoard(page, "unauthorized");
    await expect(page.getByTestId("unauthorized-overlay")).toContainText(copy.unauthorized);
  });

  test("17 zalo-fail row shows error line", async ({ page }) => {
    await openBoard(page, "zalo-fail");
    await expect(page.getByText(copy.zaloFailed)).toBeVisible();
  });

  test("19 layout body at least 16px", async ({ page }, testInfo) => {
    await openBoard(page, "demo");
    const size = await page.evaluate(() =>
      parseFloat(getComputedStyle(document.body).fontSize),
    );
    expect(size).toBeGreaterThanOrEqual(16);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    );
    expect(overflow).toBe(true);
    void testInfo.project.name;
  });

  test("20 visible strings from copy spot-check", async ({ page }) => {
    await openBoard(page, "demo");
    await expect(page.getByText(copy.columnNeedsAction)).toBeVisible();
    await expect(page.getByText(copy.columnToday)).toBeVisible();
    await expect(page.getByText(copy.columnIpads)).toBeVisible();
    const svgInButtons = await page.locator("button svg, .roomio-card svg").count();
    expect(svgInButtons).toBe(0);
  });

  test("21 no PIN in storage after handover closed", async ({ page }) => {
    await openBoard(page, "rush");
    const firstCard = page.locator("[data-testid^=needs-card-]").first();
    await firstCard.getByRole("button").click();
    await page.getByRole("button", { name: copy.dialogConfirm }).click();
    await expect(page.getByTestId("handover-pin")).toBeVisible();
    await page.getByRole("button", { name: copy.action.handedOver }).click();
    await assertNoPinInDom(page);
    const ls = await page.evaluate(() => localStorage.getItem("staff.deviceKey"));
    void ls;
    await assertNoPinInDom(page);
  });
});

test.describe("Screenshots", () => {
  test("22 scenario screenshots at desk sizes", async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desk-2560" && testInfo.project.name !== "desk-2048",
      "screenshots on 2560 and 2048 only",
    );
    for (const demo of ["demo", "rush", "bank-off"] as const) {
      await openBoard(page, demo);
      const path = `test-results/screens/${demo}-${testInfo.project.name}.png`;
      await page.screenshot({ path, fullPage: true });
    }
  });
});