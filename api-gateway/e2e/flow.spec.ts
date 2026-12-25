import { expect, test, devices } from "@playwright/test";
import {
  buyHocSinhBank,
  buyHocSinhCash,
  CLOSE_SHORT_VND,
  EXTRA_PRINT_VND,
  fakeBooth,
  money,
  OPENING_VND,
  openShiftOnBoard,
  REPEAT_TICKET_VND,
  tapMoneyAmount,
  TICKET_VND,
  ticketPin,
  todayHoChiMinh,
  transferNote,
} from "./helpers.ts";
import { readStackEnv, realPayment, sendTransfer } from "./payment.ts";

async function expectDeviceRouteBlocked(
  baseUrl: string,
  key: string,
  apiPath: string,
) {
  const res = await fetch(baseUrl + apiPath, {
    headers: { authorization: `Device ${key}` },
  });
  expect(res.status).toBe(403);
}

test.describe("Gateway end-to-end", () => {
  test("device keys cannot call the wrong API prefix", async () => {
    const env = readStackEnv();
    await expectDeviceRouteBlocked(env.baseUrl, env.boothKey, "/api/payment/staff/shift");
    await expectDeviceRouteBlocked(env.baseUrl, env.boothKey, "/api/payment/pos/status");
    await expectDeviceRouteBlocked(env.baseUrl, env.staffKey, "/api/payment/booth/catalog");
  });

  test("shift, booth add-on, cash ticket, and reconciliation alert", async ({ browser }) => {
    const env = readStackEnv();
    const staffContext = await browser.newContext({
      viewport: { width: 2560, height: 1440 },
    });
    const posContext = await browser.newContext({
      ...devices["iPad Pro 11 landscape"],
    });
    const staff = await staffContext.newPage();
    const pos = await posContext.newPage();

    await staff.goto(env.staffLink);
    await expect(staff.getByTestId("staff-board-root")).toBeVisible();
    await expect(staff).not.toHaveURL(/[?&]key=/);

    await openShiftOnBoard(staff);

    const addon = fakeBooth(env, env.boothKey, "-prints", "1", "-pay", "cash") as { id: string };
    const addonCard = staff.getByTestId(`needs-addon-${addon.id}`);
    await expect(addonCard).toBeVisible({ timeout: 30_000 });
    await addonCard.getByRole("button", { name: "Đã thu" }).click();
    await staff.getByRole("dialog").getByRole("button", { name: "Xác nhận" }).click();
    await expect(addonCard).toHaveCount(0, { timeout: 30_000 });

    await pos.goto(env.posLink);
    await expect(pos.locator(".pos-idle")).toBeVisible();
    await buyHocSinhCash(pos);
    await expect(pos.getByText("Mời bạn ra quầy trả tiền mặt")).toBeVisible();
    const codeText = await pos.locator(".pos-code").innerText();
    const code = codeText.replace(/\s/g, "");

    const ticketCard = staff.locator(`[data-testid="needs-card-${code}"]`);
    await expect(ticketCard).toBeVisible({ timeout: 30_000 });
    await ticketCard.getByRole("button", { name: "Đã thu" }).click();
    await staff.getByRole("dialog").getByRole("button", { name: "Xác nhận" }).click();
    await expect(staff.getByTestId("handover-pin")).toBeVisible();
    await staff.getByRole("button", { name: "Đã đưa khách" }).click();

    const expectedClose =
      OPENING_VND + EXTRA_PRINT_VND + TICKET_VND;
    const countedClose = expectedClose - CLOSE_SHORT_VND;

    await staff.getByTestId("shift-close-btn").click();
    await expect(staff.getByTestId("close-shift-dialog")).toBeVisible();
    await expect(staff.getByTestId("close-shift-entries").locator("li")).toHaveCount(2);
    const closeDlg = staff.getByTestId("close-shift-dialog");
    await tapMoneyAmount(closeDlg, countedClose);
    await closeDlg.getByTestId("close-shift-confirm").click();
    await expect(staff.getByTestId("close-shift-result")).toBeVisible();
    await closeDlg.getByRole("button", { name: "Xác nhận" }).click();

    await expect(staff.getByTestId("alert-banner")).toBeVisible();
    await expect(staff.getByTestId("alert-banner")).toContainText("Lan");
    await expect(staff.getByTestId("alert-banner")).toContainText("20.000đ");
    await expect(staff.getByTestId("alert-banner")).toContainText("chủ tiệm");

    const day = todayHoChiMinh();
    const alertsRes = await fetch(`${env.baseUrl}/api/payment/staff/alerts?day=${day}`, {
      headers: { authorization: `Device ${env.staffKey}` },
    });
    expect(alertsRes.status).toBe(200);
    const alertsBody = (await alertsRes.json()) as {
      alerts: { type: string; recipients: string[]; differenceVnd: number }[];
    };
    const closeAlert = alertsBody.alerts.find((a) => a.type === "close");
    expect(closeAlert).toBeDefined();
    expect(closeAlert!.differenceVnd).toBe(-CLOSE_SHORT_VND);
    expect(closeAlert!.recipients).toContain("Area Manager (sample)");
    expect(closeAlert!.recipients).toContain("Shop Owner (sample)");

    await staffContext.close();
    await posContext.close();
  });

  test("ticket page, staff board, device keys and flows", async ({ browser }) => {
    const env = readStackEnv();
    const posContext = await browser.newContext({
      ...devices["iPad Pro 11 landscape"],
    });
    const staffContext = await browser.newContext({
      viewport: { width: 2560, height: 1440 },
    });
    const pos = await posContext.newPage();
    const staff = await staffContext.newPage();

    await pos.goto(env.posLink);
    await expect(pos.locator(".pos-idle")).toBeVisible();
    await expect(pos).not.toHaveURL(/[?&]key=/);

    await staff.goto(env.staffLink);
    await expect(staff.getByTestId("staff-board-root")).toBeVisible();
    await expect(staff).not.toHaveURL(/[?&]key=/);

    await openShiftOnBoard(staff);

    await buyHocSinhCash(pos);
    await expect(pos.getByText("Mời bạn ra quầy trả tiền mặt")).toBeVisible();
    const codeText = await pos.locator(".pos-code").innerText();
    const code = codeText.replace(/\s/g, "");

    await staff.reload();
    await expect(staff.getByTestId("staff-board-root")).toBeVisible();

    const cashCard = staff.locator(`[data-testid="needs-card-${code}"]`);
    await expect(cashCard).toBeVisible({ timeout: 30_000 });
    await cashCard.getByRole("button", { name: "Đã thu" }).click();
    await staff.getByRole("dialog").getByRole("button", { name: "Xác nhận" }).click();
    await expect(staff.getByTestId("handover-pin")).toBeVisible();
    await staff.getByRole("button", { name: "Đã đưa khách" }).click();
    // Recovery load: POS should also get `order` SSE here; reload matches contract §8.5 polling fallback.
    await pos.reload();
    await expect(pos.locator(".pos-done-blocks")).toBeVisible({ timeout: 30_000 });

    const posBank = await (await browser.newContext({ ...devices["iPad Pro 11 landscape"] })).newPage();
    await posBank.goto(env.posLink);
    await expect(posBank.locator(".pos-idle")).toBeVisible();
    await buyHocSinhBank(posBank);
    await expect(posBank.locator(".pos-pay__qr")).toBeVisible({ timeout: 15_000 });
    // The fake server pays by itself after 8 seconds; the real one waits for the bank to report.
    if (realPayment) sendTransfer(TICKET_VND, await transferNote(posBank));
    else await posBank.waitForTimeout(9_000);
    await expect(posBank.getByRole("button", { name: /^Xong$/ })).toBeVisible({ timeout: 30_000 });
    const paidRow = staff.locator("[data-testid^=order-row-]").filter({ hasText: "Đã trả" });
    await expect(paidRow.first()).toBeVisible({ timeout: 30_000 });

    const deviceCard = staff.getByTestId(`device-${env.posDeviceId}`);
    await expect(deviceCard).toBeVisible({ timeout: 30_000 });
    const resetBtn = deviceCard.getByRole("button", { name: "Đưa iPad về màn chờ" });
    await expect(resetBtn).toBeEnabled();
    await resetBtn.click();
    await expect(staff.getByRole("dialog")).toContainText("màn chờ", { timeout: 15_000 });
    await staff.getByRole("dialog").getByRole("button", { name: "Xác nhận" }).click();
    await expect(posBank.locator(".pos-idle")).toBeVisible({ timeout: 30_000 });

    const revoked = await browser.newContext({ ...devices["iPad Pro 11 landscape"] });
    const bad = await revoked.newPage();
    await bad.goto(env.revokedPosLink);
    await expect(bad.getByText(/chưa được cấp quyền/i)).toBeVisible({ timeout: 30_000 });

    await posContext.close();
    await staffContext.close();
    await revoked.close();
  });

  test("a used ticket code makes another round cheaper", async ({ browser }) => {
    const env = readStackEnv();
    const pos = await (await browser.newContext({ ...devices["iPad Pro 11 landscape"] })).newPage();
    await pos.goto(env.posLink);
    await buyHocSinhBank(pos);
    if (realPayment) sendTransfer(TICKET_VND, await transferNote(pos));
    await expect(pos.locator(".pos-done-blocks")).toBeVisible();
    const pin = await ticketPin(pos);
    fakeBooth(env, env.boothKey, "-redeem", pin);
    await pos.getByRole("button", { name: /^Xong$/ }).click();

    await pos.locator(".pos-idle__starts .roomio-button").first().click();
    await pos.getByRole("button", { name: "Có mã vé cũ? Giảm 20%" }).click();
    for (const digit of pin) await pos.locator(".pos-keypad__key", { hasText: new RegExp(`^\\s*${digit}\\s*$`) }).click();
    const card = pos.locator(".pos-pkg-card").filter({ hasText: /Học Sinh/ });
    await expect(card).toContainText(money(REPEAT_TICKET_VND));
    await card.click();
    await pos.locator(".pos-people__btn", { hasText: "2" }).click();
    await pos.getByRole("button", { name: "Tiếp tục" }).click();
    await expect(pos.locator(".pos-pay__amount")).toHaveText(money(REPEAT_TICKET_VND));
    if (realPayment) sendTransfer(REPEAT_TICKET_VND, await transferNote(pos));
    await expect(pos.locator(".pos-done-blocks")).toBeVisible();

    const staff = await (await browser.newContext({ viewport: { width: 2560, height: 1440 } })).newPage();
    await staff.goto(env.staffLink);
    const row = staff.locator("[data-testid^=order-row-]").filter({ hasText: "Chụp lượt nữa, đã giảm 8.000đ" });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(money(REPEAT_TICKET_VND));
  });
});
