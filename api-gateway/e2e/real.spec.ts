import { devices, expect, test } from "@playwright/test";
import {
  buyHocSinhBank,
  buyHocSinhCash,
  fakeBooth,
  openShiftOnBoard,
  TICKET_VND,
  transferNote,
} from "./helpers.ts";
import { readStackEnv, sendTransfer, startPayment, writeStackEnv } from "./payment.ts";

type Session = { sessionId: string; people: number };

/** Kills the payment service like a power cut and starts it again on the same database. */
async function restartPayment(): Promise<void> {
  const env = readStackEnv();
  process.kill(env.fpPid, "SIGKILL");
  await expect
    .poll(() => fetch("http://127.0.0.1:7001/healthz").then(() => "up", () => "down"))
    .toBe("down");
  writeStackEnv({ ...env, fpPid: startPayment(env.databaseUrl) });
  await expect
    .poll(() => fetch("http://127.0.0.1:7001/healthz").then((r) => r.status, () => 0))
    .toBe(200);
}

test.describe("Real payment service", () => {
  test("pay by transfer, redeem once, survive a power cut mid-shift", async ({ browser }) => {
    const env = readStackEnv();
    const ipad = { ...devices["iPad Pro 11 landscape"] };
    const pos = await (await browser.newContext(ipad)).newPage();
    const pos2 = await (await browser.newContext(ipad)).newPage();
    const staff = await (await browser.newContext({ viewport: { width: 2560, height: 1440 } })).newPage();

    await staff.goto(env.staffLink);
    await expect(staff.getByTestId("staff-board-root")).toBeVisible();
    await expect(staff.getByTestId("shift-bar")).toBeVisible();
    if (await staff.getByTestId("shift-open-btn").isVisible()) await openShiftOnBoard(staff);

    // The customer scans, the bank reports, the ticket code appears by itself.
    await pos.goto(env.posLink);
    await buyHocSinhBank(pos);
    const note = await transferNote(pos);
    const code = note.split(" ")[0]!;
    expect(code).toMatch(/^DL1-\d{3,}$/);
    sendTransfer(TICKET_VND, `NGUYEN VAN A ${note}`);
    await expect(pos.locator(".pos-done-blocks")).toBeVisible();
    const pin = (await pos.locator(".pos-done-blocks").innerText()).match(/\d{3}\s?\d{3}/)![0].replace(/\s/g, "");

    // The code opens booth 1 once. Booth 2 is refused, and the board says where the ticket went.
    const session = fakeBooth(env, env.boothKey, "-redeem", pin) as Session;
    expect(session.people).toBe(2);
    expect(() => fakeBooth(env, env.boothKey2, "-redeem", pin)).toThrow(/ticket_not_usable/);
    await staff.getByTestId(`order-row-${code}`).click();
    await expect(staff.getByTestId("detail-booth")).toContainText("Buồng 1");

    // A cash order is waiting and money without a code has arrived when the power goes out.
    await pos2.goto(env.posLink);
    await buyHocSinhCash(pos2);
    const cashCode = (await pos2.locator(".pos-code").innerText()).replace(/\s/g, "");
    sendTransfer(12_345, "tien an trua");
    const payment = staff.locator("[data-testid^=needs-payment-]");
    await expect(payment).toContainText("12.345đ");
    const shiftBefore = await staff.getByTestId("shift-bar").innerText();
    await restartPayment();

    // Everything is still there, and the same booth still gets the same session back.
    await expect(staff.getByTestId("staff-top-bar")).toContainText("Đang cập nhật liền tay");
    await staff.reload();
    await expect(staff.getByTestId("shift-bar")).toHaveText(shiftBefore);
    expect((fakeBooth(env, env.boothKey, "-redeem", pin) as Session).sessionId).toBe(session.sessionId);
    const cashCard = staff.getByTestId(`needs-card-${cashCode}`);
    await cashCard.getByRole("button", { name: "Đã thu" }).click();
    await staff.getByRole("dialog").getByRole("button", { name: "Xác nhận" }).click();
    await expect(staff.getByTestId("handover-pin")).toBeVisible();
    await staff.getByRole("button", { name: "Đã đưa khách" }).click();
    await expect(cashCard).toHaveCount(0);

    await payment.getByRole("button", { name: "Xử lý" }).click();
    await staff.getByRole("dialog").locator("textarea").fill("Đã trả lại tiền");
    await staff.getByRole("dialog").getByRole("button", { name: "Xác nhận" }).click();
    await expect(payment).toHaveCount(0);

    // Five wrong codes lock booth 2 and staff are told.
    for (let i = 0; i < 5; i++) {
      expect(() => fakeBooth(env, env.boothKey2, "-redeem", "000000")).toThrow();
    }
    await expect(staff.getByTestId("booth-lock-2")).toBeVisible();
  });
});
