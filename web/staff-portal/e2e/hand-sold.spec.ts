import { expect, test, type Page } from "@playwright/test";
import { advance, assertNoPinInDom, confirmDialog, copy, openBoard, openShiftForTest } from "./helpers/staff.ts";

const manual = (page: Page) => page.getByTestId("manual-ticket-dialog");
const transfer = (page: Page) => page.getByTestId("transfer-dialog");

async function startSale(page: Page, method: "cash" | "bank") {
  await page.getByTestId("manual-ticket-btn").click();
  await manual(page).getByRole("button", { name: "Học Sinh Đà Lạt" }).click();
  await manual(page).getByTestId(`manual-method-${method}`).click();
}
async function sellByTransfer(page: Page) {
  await startSale(page, "bank");
  await manual(page).getByRole("button", { name: copy.action.createQr }).click();
  await expect(transfer(page)).toBeVisible();
}
/** Money comes in while a dialog covers the mock panel. */
const pay = (page: Page, short = "") =>
  page.evaluate(
    (how) =>
      (window as unknown as { __staffMock: { payTransfer(s: string): void } }).__staffMock.payTransfer(how),
    short,
  );

test.describe("Tickets sold by hand", () => {
  test("transfer: QR for the customer, then the ticket code by itself, without a shift", async ({
    page,
  }) => {
    await openBoard(page, "quiet");
    await page.getByTestId("manual-ticket-btn").click();
    const create = manual(page).getByRole("button", { name: copy.action.createManual });
    await manual(page).getByRole("button", { name: "Học Sinh Đà Lạt" }).click();
    await expect(manual(page).getByTestId("manual-blocked")).toHaveText(copy.noOpenShiftCash);
    await expect(create).toBeDisabled();
    await manual(page).getByTestId("manual-method-bank").click();
    await expect(manual(page).getByTestId("manual-blocked")).toHaveCount(0);
    await manual(page).getByRole("button", { name: copy.action.createQr }).click();

    await expect(manual(page)).toHaveCount(0);
    await expect(transfer(page).getByTestId("transfer-amount")).toHaveText("39.000đ");
    await expect(transfer(page).getByTestId("transfer-account")).toHaveText("0000000000");
    await expect(transfer(page).getByTestId("transfer-note")).toHaveText(/^D\d+ Cumulus$/);
    const qr = (await page.getByTestId("transfer-qr").boundingBox())!;
    expect(qr.width).toBeGreaterThan(400);
    expect(Math.abs(qr.width - qr.height)).toBeLessThan(2);
    const win = (await transfer(page).boundingBox())!;
    expect(win.y).toBeGreaterThanOrEqual(0);
    expect(win.y + win.height).toBeLessThanOrEqual(page.viewportSize()!.height);

    await advance(page, 10_500);
    await expect(page.getByTestId("handover-pin")).toContainText(/\d{3} \d{3}/);
    await expect(transfer(page)).toHaveCount(0);
    await page.getByRole("button", { name: copy.action.handedOver }).click();
    await expect(page.getByTestId("order-detail")).toContainText(copy.source.manual);
    await expect(page.getByTestId("order-detail")).toContainText(copy.status.paid);
    await assertNoPinInDom(page);
  });

  test("closing the QR keeps the order: open it again, or cancel it", async ({ page }) => {
    await openBoard(page, "quiet");
    await sellByTransfer(page);
    const note = await transfer(page).getByTestId("transfer-note").innerText();
    await transfer(page).getByRole("button", { name: copy.dialogClose }).click();
    await expect(transfer(page)).toHaveCount(0);

    const detail = page.getByTestId("order-detail");
    await expect(detail).toContainText(copy.status.awaiting_payment);
    await detail.getByRole("button", { name: copy.action.showQr }).click();
    await expect(transfer(page).getByTestId("transfer-note")).toHaveText(note);

    await transfer(page).getByRole("button", { name: copy.action.cancelOrder }).click();
    const confirm = page.getByRole("dialog").filter({ hasText: copy.cancelConfirm });
    await confirm.locator("textarea").fill("khách đổi ý");
    await confirm.getByRole("button", { name: copy.dialogConfirm }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(detail).toContainText(copy.status.cancelled);
    await expect(detail.getByRole("button", { name: copy.action.showQr })).toHaveCount(0);
  });

  test("money that comes after the dialog was closed: the code waits behind its button", async ({
    page,
  }) => {
    await openBoard(page, "quiet");
    await sellByTransfer(page);
    await page.keyboard.press("Escape");
    await expect(transfer(page)).toHaveCount(0);
    await advance(page, 10_500);
    await expect(page.getByTestId("handover-pin")).toHaveCount(0);
    await page.getByTestId("order-detail").getByRole("button", { name: copy.action.revealPin }).click();
    await confirmDialog(page);
    await expect(page.getByTestId("handover-pin")).toBeVisible();
  });

  test("wrong amount: the dialog says so and the card asks for a decision", async ({ page }) => {
    await openBoard(page, "quiet");
    await sellByTransfer(page);
    await pay(page, "short");
    await expect(transfer(page).getByTestId("transfer-result")).toHaveText(
      copy.transferWrongAmount("29.000đ", "39.000đ"),
    );
    await transfer(page).getByRole("button", { name: copy.dialogClose }).click();
    await expect(page.locator("[data-testid^=needs-card-]")).toContainText(copy.reason.wrong_amount);
  });

  test("an unpaid order runs out of time while the QR is on screen", async ({ page }) => {
    await openBoard(page, "quiet");
    await sellByTransfer(page);
    // The bank stays silent for as long as the order is kept.
    await page.evaluate(() =>
      (window as unknown as { __staffMock: { setBankOnline(): void } }).__staffMock.setBankOnline(),
    );
    await advance(page, 30 * 60_000 + 500);
    await expect(transfer(page).getByTestId("transfer-result")).toHaveText(copy.transferExpired);
  });

  test("the bank is off: only cash can be sold", async ({ page }) => {
    await openBoard(page, "bank-off");
    await openShiftForTest(page);
    await startSale(page, "bank");
    await expect(manual(page).getByTestId("manual-blocked")).toHaveText(copy.bankOff);
    await expect(manual(page).getByRole("button", { name: copy.action.createQr })).toBeDisabled();
    await manual(page).getByTestId("manual-method-cash").click();
    await manual(page).getByRole("button", { name: copy.action.createManual }).click();
    await expect(page.getByTestId("handover-pin")).toBeVisible();
  });

  test("an old ticket code lowers the price; each sale starts empty", async ({ page }) => {
    await openBoard(page, "quiet");
    await openShiftForTest(page);
    await startSale(page, "cash");
    const price = manual(page).getByTestId("manual-amount");
    await expect(price).toHaveText("39.000đ");
    await manual(page).getByRole("button", { name: copy.repeatOpen(20) }).click();
    const code = manual(page).getByTestId("manual-repeat-code");
    await expect(code).toBeFocused();
    await code.pressSequentially("000 000");
    await expect(code).toHaveValue("000000");
    await expect(manual(page).getByTestId("manual-repeat-state")).toHaveText(copy.repeatRefused);
    await expect(price).toHaveText("39.000đ");

    await code.fill("246810");
    await expect(manual(page).getByTestId("manual-repeat-state")).toHaveText(copy.repeatApplied(20));
    await expect(price).toHaveText("31.000đ");
    await manual(page).getByRole("button", { name: copy.action.createManual }).click();
    await page.getByRole("button", { name: copy.action.handedOver }).click();
    await expect(page.getByTestId("detail-amount")).toContainText(copy.discounted("8.000đ"));
    await expect(page.getByTestId("shift-bar")).toContainText("31.000đ");

    await page.getByTestId("manual-ticket-btn").click();
    await expect(manual(page).getByTestId("manual-repeat-code")).toHaveCount(0);
    await expect(manual(page).getByTestId("manual-amount")).toHaveText("0đ");
  });
});
