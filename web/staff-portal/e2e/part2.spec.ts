import { expect, test } from "@playwright/test";
import {
  confirmDialog,
  copy,
  openBoard,
  openShiftForTest,
  panelAddAddonCash,
  panelAddCashOrder,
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

    await panelAddAddonCash(page);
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

    await panelAddAddonCash(page);
    await page
      .getByTestId("mock-panel")
      .getByRole("button", { name: "Thêm đơn mua thêm quét mã" })
      .click();
    const cashRow = section.getByTestId("addon-row-addon-1");
    const qrRow = section.getByTestId("addon-row-addon-2");
    await expect(cashRow.getByTestId("addon-row-items")).toHaveText("In thêm 1 tấm");
    await expect(qrRow.getByTestId("addon-row-items")).toHaveText("Nâng cấp ảnh số và video");
    // Same wording as the add-on card in the needs-action column.
    await expect(page.getByTestId("needs-addon-addon-1")).toContainText(
      "[Buồng 1] In thêm 1 tấm, đợi thu 15.000đ",
    );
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