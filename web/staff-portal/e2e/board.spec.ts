import { expect, test } from "@playwright/test";
import {
  advance,
  assertNoPinInDom,
  confirmDialog,
  copy,
  openBoard,
  panelAddPaidOrder,
  pollWhileDisconnectedSec,
} from "./helpers/staff.ts";

test.describe("Staff board", () => {
  test("1 demo loads three columns and ticking clock", async ({ page }) => {
    await openBoard(page, "demo", { panel: true });
    await expect(page.getByTestId("staff-top-bar")).toBeVisible();
    await expect(page.getByTestId("needs-action-column")).toBeVisible();
    await expect(page.getByTestId("orders-column")).toBeVisible();
    await expect(page.getByTestId("device-column")).toBeVisible();
    await expect(page.getByText(copy.queue(2, 15))).toBeVisible();
    await expect(page.getByTestId("staff-top-bar")).toContainText("Cumulus Corner Đà Lạt");
    await expect(page.getByText(copy.bankNormal)).toBeVisible();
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
    for (const reason of Object.values(copy.reason)) {
      expect(
        await page.locator("[data-testid^=needs-card-]").filter({ hasText: reason }).count(),
      ).toBeGreaterThan(0);
    }
    await expect(cards.first()).toContainText("D405");
    const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientW = await page.evaluate(() => document.documentElement.clientWidth);
    expect(scrollW).toBeLessThanOrEqual(clientW + 1);
  });

  test("3 confirm cash shows handover and clears needs-action", async ({ page }) => {
    await openBoard(page, "rush");
    const card = page.locator("[data-testid^=needs-card-]").first();
    const testId = await card.getAttribute("data-testid");
    const code = testId!.replace("needs-card-", "");
    await card.getByRole("button", { name: copy.action.confirmCash }).click();
    await confirmDialog(page);
    await expect(page.getByTestId("handover-pin")).toBeVisible();
    await expect(page.getByTestId("handover-pin")).toContainText(/\d{3} \d{3}/);
    await page.getByRole("button", { name: copy.action.handedOver }).click();
    await assertNoPinInDom(page);
    await expect(page.locator(`[data-testid="needs-card-${code}"]`)).toHaveCount(0);
    await expect(page.getByTestId(`order-row-${code}`)).toContainText(copy.status.paid);
  });

  test("4 conflict shows conflict message on confirm cash", async ({ page }) => {
    await openBoard(page, "conflict");
    await page
      .getByTestId("needs-card-D900")
      .getByRole("button", { name: copy.action.confirmCash })
      .click();
    await confirmDialog(page);
    await expect(page.getByRole("dialog")).toContainText(copy.errorConflict);
    await advance(page, 2500);
    await expect(page.getByTestId("order-row-D900")).toContainText(copy.status.expired);
  });

  test("5 issue ticket requires note on late and wrong amount", async ({ page }) => {
    await openBoard(page, "rush");
    const note = "thu thêm 10k tiền mặt";

    const lateCard = page
      .locator("[data-testid^=needs-card-]")
      .filter({ hasText: copy.reason.late_no_ticket })
      .first();
    const lateCode = (await lateCard.getAttribute("data-testid"))!.replace("needs-card-", "");
    await lateCard.getByRole("button", { name: copy.action.issueTicket }).click();
    const dlg = page.getByRole("dialog");
    await expect(dlg.getByRole("button", { name: copy.dialogConfirm })).toBeDisabled();
    await confirmDialog(page, note);
    await expect(page.getByTestId("handover-pin")).toBeVisible();
    await page.getByRole("button", { name: copy.action.handedOver }).click();
    await page.getByTestId(`order-row-${lateCode}`).click();
    await expect(page.getByTestId("order-detail")).toContainText(note);

    const wrongCard = page
      .locator("[data-testid^=needs-card-]")
      .filter({ hasText: copy.reason.wrong_amount })
      .first();
    const wrongCode = (await wrongCard.getAttribute("data-testid"))!.replace("needs-card-", "");
    await wrongCard.getByRole("button", { name: copy.action.issueTicket }).click();
    await expect(page.getByRole("dialog").getByRole("button", { name: copy.dialogConfirm })).toBeDisabled();
    await confirmDialog(page, note);
    await page.getByRole("button", { name: copy.action.handedOver }).click();
    await page.getByTestId(`order-row-${wrongCode}`).click();
    await expect(page.getByTestId("order-detail")).toContainText(note);
  });

  test("6 resolve duplicate with note", async ({ page }) => {
    await openBoard(page, "rush");
    const card = page
      .locator("[data-testid^=needs-card-]")
      .filter({ hasText: copy.reason.duplicate })
      .first();
    const code = (await card.getAttribute("data-testid"))!.replace("needs-card-", "");
    await card.getByRole("button", { name: copy.action.resolve }).click();
    await expect(page.getByRole("dialog").getByRole("button", { name: copy.dialogConfirm })).toBeDisabled();
    await confirmDialog(page, "hoàn 99k chuyển khoản");
    await expect(page.locator(`[data-testid="needs-card-${code}"]`)).toHaveCount(0);
    await page.getByTestId(`order-row-${code}`).click();
    await expect(page.getByTestId("order-detail")).toContainText(copy.status.duplicate);
  });

  test("7 cancel requires note and sets cancelled", async ({ page }) => {
    await openBoard(page, "rush");
    const row = page
      .locator("[data-testid^=order-row-]")
      .filter({ hasText: copy.status.paid_late })
      .first();
    const code = (await row.getAttribute("data-testid"))!.replace("order-row-", "");
    await row.click();
    await page.getByTestId("order-detail").getByRole("button", { name: copy.action.cancel }).click();
    await expect(page.getByRole("dialog").getByRole("button", { name: copy.dialogConfirm })).toBeDisabled();
    await confirmDialog(page, "đã hoàn tiền cho khách");
    await expect(page.getByTestId(`order-row-${code}`)).toContainText(copy.status.cancelled);

    await openBoard(page, "demo");
    await page
      .locator("[data-testid^=order-row-]")
      .filter({ hasText: copy.status.expired })
      .first()
      .click();
    await expect(
      page.getByTestId("order-detail").getByRole("button", { name: copy.action.cancel }),
    ).toHaveCount(0);
    await page
      .locator("[data-testid^=order-row-]")
      .filter({ hasText: copy.status.cancelled })
      .first()
      .click();
    await expect(
      page.getByTestId("order-detail").getByRole("button", { name: copy.action.cancel }),
    ).toHaveCount(0);
    await openBoard(page, "zalo-fail");
    await page.getByTestId("order-row-D417").click();
    await expect(
      page.getByTestId("order-detail").getByRole("button", { name: copy.action.cancel }),
    ).toHaveCount(0);
  });

  test("8 reveal pin opens handover and records history", async ({ page }) => {
    await openBoard(page, "zalo-fail");
    await page.getByTestId("order-row-D417").click();
    await page.getByRole("button", { name: copy.action.revealPin }).click();
    await confirmDialog(page);
    await expect(page.getByTestId("handover-pin")).toBeVisible();
    await page.getByRole("button", { name: copy.action.handedOver }).click();
    await assertNoPinInDom(page);
    await expect(page.getByTestId("order-detail")).toContainText(copy.historyAction.pin_revealed);
  });

  test("9 manual ticket uses package price and creates manual order", async ({ page }) => {
    await openBoard(page, "quiet");
    await page.getByTestId("manual-ticket-btn").click();
    await expect(page.getByTestId("manual-ticket-dialog")).toBeVisible();
    await page.getByRole("button", { name: "Học Sinh Đà Lạt" }).click();
    await expect(page.getByTestId("manual-ticket-dialog")).toContainText("39.000đ");
    await expect(page.getByTestId("manual-ticket-dialog").locator("input")).toHaveCount(0);
    await page.getByTestId("manual-ticket-dialog").getByRole("button", { name: copy.action.createManual }).click();
    await expect(page.getByTestId("handover-pin")).toBeVisible();
    await page.getByRole("button", { name: copy.action.handedOver }).click();
    await page.locator("[data-testid^=order-row-]").first().click();
    await expect(page.getByTestId("order-detail")).toContainText(copy.source.manual);
  });

  test("10 search d 417 finds D417", async ({ page }) => {
    await openBoard(page, "zalo-fail");
    await page.getByTestId("order-search").fill("d 417");
    await expect(page.getByTestId("order-row-D417")).toBeVisible();
    await page.getByRole("button", { name: new RegExp(copy.status.paid) }).click();
    await expect(page.getByTestId("order-row-D417")).toBeVisible();
  });

  test("11 ipad-offline and reset to idle", async ({ page }) => {
    await openBoard(page, "ipad-offline");
    const dev = page.getByTestId("device-door-1");
    await expect(dev).toContainText(copy.screen.payment);
    await expect(dev.getByText(copy.deviceOnline)).toBeVisible();
    await advance(page, 16_000);
    await expect(dev.getByText(copy.deviceOffline)).toBeVisible();
    await advance(page, 20_000);
    await expect(dev.getByText(copy.deviceOffline)).toBeVisible();
    await advance(page, 5_000);
    await expect(dev.getByText(copy.deviceOnline)).toBeVisible();
    await dev.getByRole("button", { name: copy.action.resetIpad }).click();
    await expect(page.getByRole("dialog")).toContainText("màn chờ");
    await confirmDialog(page);
    await expect(dev.getByText(copy.deviceResetPending)).toBeVisible();
    await advance(page, 2000);
    await expect(dev).toContainText(copy.screen.idle);
    await expect(dev.locator(".text-sm.mt-1")).toHaveText(copy.screen.idle);
  });

  test("12 two-ipads reset affects one device only", async ({ page }) => {
    await openBoard(page, "two-ipads");
    await expect(page.getByTestId("device-door-1")).toBeVisible();
    await expect(page.getByTestId("device-door-2")).toBeVisible();
    const door2Before = await page.getByTestId("device-door-2").innerText();
    await page
      .getByTestId("device-door-1")
      .getByRole("button", { name: copy.action.resetIpad })
      .click();
    await confirmDialog(page);
    await advance(page, 2000);
    await expect(page.getByTestId("device-door-1")).toContainText(copy.screen.idle);
    expect(await page.getByTestId("device-door-2").innerText()).toBe(door2Before);
  });

  test("13 bank-off shows red bank line", async ({ page }) => {
    await openBoard(page, "bank-off");
    await expect(page.getByText(copy.bankOff)).toBeVisible();
    await expect(page.locator(".staff-topbar__bank--off")).toContainText(copy.bankOff);
  });

  test("14 stream-down polls new panel order", async ({ page }) => {
    await openBoard(page, "stream-down", { panel: true });
    await expect(page.getByTestId("topbar-connection")).toContainText("Mất kết nối");
    const before = await page.locator("[data-testid^=order-row-]").count();
    await panelAddPaidOrder(page);
    await advance(page, pollWhileDisconnectedSec * 1000 + 500);
    expect(await page.locator("[data-testid^=order-row-]").count()).toBeGreaterThan(before);
  });

  test("15 hub-down blocks then recovers actions", async ({ page }) => {
    await openBoard(page, "hub-down");
    await expect(page.getByTestId("topbar-connection")).toContainText("Mất kết nối");
    await expect(page.locator("[data-testid^=needs-card-]")).toHaveCount(0);
    const card = page.locator("[data-testid^=needs-card-]").first();
    await advance(page, 31_000);
    await expect(card).toBeVisible();
    await card.getByRole("button", { name: copy.action.confirmCash }).click();
    await confirmDialog(page);
    await expect(page.getByTestId("handover-pin")).toBeVisible();
  });

  test("16 unauthorized covers board", async ({ page }) => {
    await openBoard(page, "unauthorized");
    await expect(page.getByTestId("unauthorized-overlay")).toContainText(copy.unauthorized);
  });

  test("17 zalo-fail row shows error line", async ({ page }) => {
    await openBoard(page, "zalo-fail");
    await expect(page.getByTestId("order-row-D417").getByText(copy.zaloFailed)).toBeVisible();
  });

  test("18 keyboard shortcuts", async ({ page }) => {
    await openBoard(page, "rush");
    await page.keyboard.press("N");
    await expect(page.getByTestId("manual-ticket-dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("manual-ticket-dialog")).toHaveCount(0);
    await page.keyboard.press("/");
    await expect(page.getByTestId("order-search")).toBeFocused();
    await page.getByTestId("order-search").fill("typing");
    await page.keyboard.press("N");
    await expect(page.getByTestId("manual-ticket-dialog")).toHaveCount(0);
    await page.getByText(copy.columnNeedsAction).click();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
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
    await expect(page.getByText(copy.tablePayment)).toBeVisible();
    await expect(page.getByText(copy.bankNormal)).toBeVisible();
    const svgInButtons = await page.locator("button svg, .roomio-card svg, button img, label img").count();
    expect(svgInButtons).toBe(0);
  });

  test("21 no PIN in storage after handover closed", async ({ page }) => {
    await openBoard(page, "rush");
    const firstCard = page.locator("[data-testid^=needs-card-]").first();
    await firstCard.getByRole("button").click();
    await confirmDialog(page);
    await expect(page.getByTestId("handover-pin")).toBeVisible();
    await page.getByRole("button", { name: copy.action.handedOver }).click();
    await assertNoPinInDom(page);
    await assertNoPinInDom(page);
  });
});

test.describe("Screenshots", () => {
  test("22 scenario screenshots at desk sizes", async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desk-2560" && testInfo.project.name !== "desk-2048",
      "screenshots on 2560 and 2048 only",
    );
    for (const demo of [
      "demo",
      "quiet",
      "rush",
      "ipad-offline",
      "two-ipads",
      "bank-off",
      "stream-down",
      "hub-down",
      "conflict",
      "zalo-fail",
      "unauthorized",
    ] as const) {
      await openBoard(page, demo);
      const path = `test-results/screens/${demo}-${testInfo.project.name}.png`;
      await page.screenshot({ path, fullPage: true });
    }
  });
});