import { expect, test } from "@playwright/test";
import {
  advance,
  confirmDialog,
  copy,
  openBoard,
  openShiftForTest,
  panelAddAddonPrint,
  panelAddCashOrder,
  panelAddPaidOrder,
  typeMoney,
} from "./helpers/staff.ts";

test.describe("Staff board part 2", () => {
  test("open shift, collect cash, addon, close matched", async ({ page }) => {
    await openBoard(page, "quiet", { panel: true });
    await openShiftForTest(page, { openingVnd: 500_000 });
    await panelAddCashOrder(page);
    const cashCard = page.locator("[data-testid^=needs-card-]").first();
    await expect(cashCard).toBeVisible();
    await cashCard.getByRole("button", { name: copy.action.confirmCash }).click();
    await confirmDialog(page);
    await page.getByRole("button", { name: copy.action.handedOver }).click();

    await panelAddAddonPrint(page);
    const addonCard = page.locator("[data-testid^=needs-addon-]").first();
    await expect(addonCard).toBeVisible();
    await addonCard.getByRole("button", { name: copy.actionAddonConfirm }).click();
    await confirmDialog(page);

    await expect(page.getByTestId("addon-orders-section")).toBeVisible();
    await page.getByTestId("shift-close-btn").click();
    await expect(page.getByTestId("close-shift-dialog")).toBeVisible();
    await expect(page.getByTestId("close-shift-entries").locator("li")).toHaveCount(2);
    await expect(page.getByTestId("close-shift-dialog")).toContainText("554.000đ");
    const closeDlg = page.getByTestId("close-shift-dialog");
    for (const ch of String(554_000)) {
      await closeDlg
        .getByTestId("money-keypad")
        .getByRole("button", { name: ch, exact: true })
        .click();
    }
    await closeDlg.getByTestId("close-shift-confirm").click();
    await expect(page.getByTestId("close-shift-result")).toBeVisible();
    await page.getByTestId("close-shift-dialog").getByRole("button", { name: copy.dialogConfirm }).click();
    await expect(page.getByTestId("alert-banner")).toHaveCount(0);
  });

  test("opening and counted amounts start empty, 0 is a valid amount", async ({ page }) => {
    await openBoard(page, "quiet");
    await page.getByTestId("shift-open-btn").click();
    const openDlg = page.getByTestId("open-shift-dialog");
    const openConfirm = openDlg.getByTestId("open-shift-confirm");
    await expect(openDlg.locator("input")).toHaveValue("");
    await expect(openConfirm).toBeDisabled();
    await typeMoney(openDlg, "0");
    // An amount alone is not enough: the name of the person on duty is required.
    await expect(openConfirm).toBeDisabled();
    await openDlg.locator("input").fill("Mai");
    await expect(openConfirm).toBeEnabled();
    await openDlg.getByRole("button", { name: copy.keypadClear }).click();
    await expect(openConfirm).toBeDisabled();

    // A typed amount does not carry over when the dialog is opened again.
    await typeMoney(openDlg, "200000");
    await openDlg.getByRole("button", { name: copy.dialogCancel }).click();
    await expect(openDlg).toHaveCount(0);
    await page.getByTestId("shift-open-btn").click();
    await expect(openDlg.locator("input")).toHaveValue("");
    await expect(openConfirm).toBeDisabled();
    await openDlg.locator("input").fill("Mai");
    await typeMoney(openDlg, "0");
    await expect(openConfirm).toBeEnabled();
    await openConfirm.click();
    await expect(page.getByTestId("shift-bar")).toContainText("đầu ca 0đ");

    await page.getByTestId("shift-close-btn").click();
    const closeDlg = page.getByTestId("close-shift-dialog");
    const closeConfirm = closeDlg.getByTestId("close-shift-confirm");
    await expect(closeConfirm).toBeDisabled();
    await typeMoney(closeDlg, "0");
    await expect(closeConfirm).toBeEnabled();
    await closeConfirm.click();
    await expect(page.getByTestId("close-shift-result")).toHaveText(copy.shiftCloseMatch);
  });

  test("add-on orders table names what was bought", async ({ page }) => {
    await openBoard(page, "quiet", { panel: true });
    const section = page.getByTestId("addon-orders-section");
    await expect(section.getByRole("columnheader", { name: copy.tableItems })).toBeVisible();

    await panelAddAddonPrint(page);
    await page
      .getByTestId("mock-panel")
      .getByRole("button", { name: "Khách mua ảnh số" })
      .click();
    const printRow = section.getByTestId("addon-row-addon-1");
    const digitalRow = section.getByTestId("addon-row-addon-2");
    await expect(printRow.getByTestId("addon-row-items")).toHaveText("In thêm 1 tấm");
    await expect(digitalRow.getByTestId("addon-row-items")).toHaveText("Nâng cấp ảnh số và video");
    // Same wording as the add-on card in the needs-action column.
    await expect(page.getByTestId("needs-addon-addon-1")).toContainText(
      "[Buồng 1] In thêm 1 tấm, đợi thu 15.000đ",
    );
  });

  test("the board says that a sheet waits for the money for more photos", async ({ page }) => {
    await openBoard(page, "quiet", { panel: true });
    await page.getByRole("button", { name: "Khách chụp lại 3 tấm" }).click();
    const card = page.getByTestId("needs-addon-addon-1");
    await expect(card).toContainText("Chụp lại 3 tấm, đợi thu 20.000đ");
    await expect(card).toContainText(copy.reshootHint);
    await card.getByRole("button", { name: copy.actionAddonCancel }).click();
    await expect(page.getByRole("dialog")).toContainText(copy.cancelReshootTitle);
    await page.getByRole("dialog").getByRole("button", { name: copy.dialogCancel }).click();
    await card.getByRole("button", { name: copy.actionAddonQr }).click();
    await advance(page, 8_500);
    await expect(page.getByTestId("addon-qr-result")).toHaveText(copy.reshootPaid);
  });

  test("an add-on order is paid by QR at the counter, without a shift", async ({ page }) => {
    await openBoard(page, "quiet", { panel: true });
    await panelAddAddonPrint(page);
    const card = page.getByTestId("needs-addon-addon-1");
    const row = page.getByTestId("addon-row-addon-1");
    await expect(row).toContainText(copy.addonStatus.awaiting_cash);
    await expect(card).toContainText(copy.noOpenShiftCash);
    await expect(card.getByRole("button", { name: copy.actionAddonConfirm })).toHaveCount(0);

    await card.getByRole("button", { name: copy.actionAddonQr }).click();
    const dialog = page.getByTestId("addon-qr-dialog");
    await expect(dialog).toContainText(copy.addonQrTitle(1));
    await expect(dialog.getByTestId("transfer-amount")).toHaveText("15.000đ");
    await expect(dialog.getByTestId("transfer-note")).toHaveText("DL-M001");
    const win = (await dialog.boundingBox())!;
    expect(win.y).toBeGreaterThanOrEqual(0);
    expect(win.y + win.height).toBeLessThanOrEqual(page.viewportSize()!.height);

    // Closing the QR code keeps the order, and the same code comes back.
    await dialog.getByRole("button", { name: copy.dialogClose }).click();
    await expect(card).toContainText(copy.addonCardQr);
    await card.getByRole("button", { name: copy.actionAddonQr }).click();
    await expect(dialog.getByTestId("transfer-note")).toHaveText("DL-M001");

    await advance(page, 8_500);
    await expect(dialog.getByTestId("addon-qr-result")).toHaveText(copy.addonQrPaid);
    await expect(card).toHaveCount(0);
    await expect(row).toContainText(copy.addonStatus.paid);
  });

  test("an add-on QR code gets too old, and the order waits for another one", async ({ page }) => {
    await openBoard(page, "quiet", { panel: true });
    await panelAddAddonPrint(page);
    const card = page.getByTestId("needs-addon-addon-1");
    await card.getByRole("button", { name: copy.actionAddonQr }).click();
    const dialog = page.getByTestId("addon-qr-dialog");
    await expect(dialog.getByTestId("transfer-note")).toBeVisible();
    // The bank stays silent for as long as the code works.
    const switchBank = () =>
      page.evaluate(() =>
        (window as unknown as { __staffMock: { setBankOnline(): void } }).__staffMock.setBankOnline(),
      );
    await switchBank();
    await advance(page, 30 * 60_000 + 500);
    await expect(dialog.getByTestId("addon-qr-result")).toHaveText(copy.addonQrExpired);
    await dialog.getByRole("button", { name: copy.actionAddonQr }).click();
    await expect(dialog).toContainText(copy.addonNoQr);
    await switchBank();
    await dialog.getByRole("button", { name: copy.actionAddonQr }).click();
    await expect(dialog.getByTestId("transfer-note")).toHaveText("DL-M001");

    // The order can still be cancelled while its code is shown.
    await dialog.getByRole("button", { name: copy.dialogClose }).click();
    await card.getByRole("button", { name: copy.actionAddonCancel }).click();
    await confirmDialog(page, "khách đổi ý");
    await expect(card).toHaveCount(0);
    await expect(page.getByTestId("addon-row-addon-1")).toContainText(copy.addonStatus.cancelled);
  });

  test("money without an order is attached to one, and staff see its ticket code", async ({
    page,
  }) => {
    await openBoard(page, "quiet", { panel: true });
    const panel = page.getByTestId("mock-panel");
    await panelAddPaidOrder(page);
    await panel.getByRole("button", { name: "Thêm tiền chưa rõ đơn" }).click();
    const card = page.locator("[data-testid^=needs-payment-]");
    await expect(card).toContainText(copy.unmatchedTitle);
    await expect(card).toContainText("39.000đ");
    await card.getByRole("button", { name: copy.unmatchedAction }).click();

    const dialog = page.getByTestId("resolve-payment-dialog");
    const confirm = dialog.getByRole("button", { name: copy.dialogConfirm });
    await expect(confirm).toBeDisabled();
    await dialog.locator("textarea").fill("Khách đưa xem tin chuyển khoản");
    await dialog.getByTestId("resolve-payment-code").fill("D999999");
    await confirm.click();
    await expect(dialog).toContainText(copy.errorPaymentOrder);

    const code = await page.locator("[data-testid^=order-row-] td.font-medium").first().innerText();
    await dialog.getByTestId("resolve-payment-code").fill(code);
    await confirm.click();
    await expect(dialog).toHaveCount(0);
    await expect(card).toHaveCount(0);
    await expect(page.getByTestId("order-detail")).toContainText(code);
    await expect(page.getByTestId("detail-booth")).toHaveText(copy.detailBoothNotYet);
  });

  test("staff see which order is another round at a lower price", async ({ page }) => {
    await openBoard(page, "demo");
    const text = copy.discounted("8.000đ");
    const row = page.locator("[data-testid^=order-row-]").filter({ hasText: text });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("31.000đ");
    await row.click();
    await expect(page.getByTestId("detail-amount")).toContainText(text);
  });

  test("money that is not the shop's is closed with a note only", async ({ page }) => {
    await openBoard(page, "quiet", { panel: true });
    await page
      .getByTestId("mock-panel")
      .getByRole("button", { name: "Thêm tiền chưa rõ đơn" })
      .click();
    const card = page.locator("[data-testid^=needs-payment-]");
    await card.getByRole("button", { name: copy.unmatchedAction }).click();
    await confirmDialog(page, "Đã trả lại tiền");
    await expect(card).toHaveCount(0);
  });

  test("waiting time on a card grows and turns red without any event", async ({ page }) => {
    await openBoard(page, "quiet", { panel: true });
    await panelAddCashOrder(page);
    const card = page.locator("[data-testid^=needs-card-]");
    await expect(card).toContainText(copy.timeJustNow);
    await expect(card.locator(".staff-wait--warn")).toHaveCount(0);
    await advance(page, 6 * 60_000);
    await expect(card.locator(".staff-wait--warn")).toHaveText(copy.timeMinutes(6));
  });

  test("locked booth shows until the lock ends", async ({ page }) => {
    await openBoard(page, "quiet", { panel: true });
    await page.getByTestId("mock-panel").getByRole("button", { name: "Khóa buồng 1" }).click();
    const lock = page.getByTestId("booth-lock-1");
    await expect(lock).toContainText(copy.boothLockTitle(1));
    await expect(lock).toContainText("10:05");
    await advance(page, 5 * 60_000 + 1000);
    await expect(lock).toHaveCount(0);
  });

  test("no shift shows cash message without server call", async ({ page }) => {
    await openBoard(page, "rush");
    await expect(page.getByTestId("no-shift-msg").first()).toBeVisible();
    await expect(page.getByTestId("no-shift-msg").first()).toHaveText(copy.noOpenShiftCash);
  });

  test("small difference on close", async ({ page }) => {
    await openBoard(page, "quiet");
    await openShiftForTest(page, { openingVnd: 100_000 });
    const expected = 100_000;
    await page.getByTestId("shift-close-btn").click();
    await expect(page.getByTestId("close-shift-dialog")).toBeVisible();
    const counted = expected - 5_000;
    const closeDlg = page.getByTestId("close-shift-dialog");
    for (const ch of String(counted)) {
      await closeDlg
        .getByTestId("money-keypad")
        .getByRole("button", { name: ch, exact: true })
        .click();
    }
    await closeDlg.getByTestId("close-shift-confirm").click();
    await expect(page.getByTestId("close-shift-result")).toContainText("Chênh lệch nhỏ");
    await expect(page.getByTestId("alert-banner")).toHaveCount(0);
  });

  test("reported difference shows red banner", async ({ page }) => {
    await openBoard(page, "quiet");
    await openShiftForTest(page, { openingVnd: 500_000, name: "Lan" });
    const expected = 500_000;
    await page.getByTestId("shift-close-btn").click();
    await expect(page.getByTestId("close-shift-dialog")).toBeVisible();
    const closeDlg = page.getByTestId("close-shift-dialog");
    const counted = expected - 20_000;
    for (const ch of String(counted)) {
      await closeDlg
        .getByTestId("money-keypad")
        .getByRole("button", { name: ch, exact: true })
        .click();
    }
    await closeDlg.getByTestId("close-shift-confirm").click();
    await expect(page.getByTestId("close-shift-result")).toBeVisible();
    await page.getByTestId("close-shift-dialog").getByRole("button", { name: copy.dialogConfirm }).click();
    await expect(page.getByTestId("alert-banner")).toBeVisible();
    await expect(page.getByTestId("alert-banner")).toContainText("Lan");
    await expect(page.getByTestId("alert-banner")).toContainText("lệch");
    await expect(page.getByTestId("alert-banner")).toContainText("20.000đ");
    await expect(page.getByTestId("alert-banner")).toContainText("chủ tiệm");
  });
});