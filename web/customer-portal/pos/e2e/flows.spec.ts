import { expect, test, type TestInfo } from "@playwright/test";
import {
  VALID_PHONE,
  advance,
  enterPhoneDigits,
  enterRepeatCode,
  flowToPaymentBankOff,
  flowToPaymentHocSinh,
  flowToPaymentNhomBan,
  expectNoZaloOnDone,
  onDoneScreen,
  onIdleScreen,
  openPos,
  reloadPos,
  selectPackageByName,
  selectPeople,
  startEn,
  startVi,
  tapNext,
  toggleConsent,
  toggleLang,
  waitPaymentWaiting,
  assertKioskPageLocks,
  isDoorIpadProject,
} from "./helpers/pos";
import { MOCK_USED_CODE } from "../src/api/mock/scenarios.ts";

const doorIpadOnly = (projectName: string) =>
  test.skip(!isDoorIpadProject(projectName), "Scenario flows run once per browser, at the size of the door iPad");

test.describe("Kiosk flows (phase 8)", () => {
  // Playwright requires {} on the first parameter; no fixtures used.
  // eslint-disable-next-line no-empty-pattern -- Playwright fixture tuple
  test.beforeEach(({}, testInfo: TestInfo) => {
    doorIpadOnly(testInfo.project.name);
  });

  test("1 — demo, Vietnamese, Nhóm Bạn, Zalo, ticket and auto-return", async ({ page }) => {
    await openPos(page, "demo");
    await expect(page.getByText("Đang chờ: 2 nhóm, khoảng 15 phút")).toBeVisible();
    await flowToPaymentNhomBan(page);
    await expect(page.getByText(/MÃ THỬ/)).toBeVisible();
    await expect(page.getByText("99.000đ")).toBeVisible();
    await advance(page, 8_000);
    await onDoneScreen(page);
    await expect(page.locator(".pos-display").first()).toBeVisible();
    await expect(page.getByText(/\d{3} \d{3}/)).toBeVisible();
    await expect(page.getByText(/\*\*\*/)).toBeVisible();
    await advance(page, 30_000);
    await onIdleScreen(page);
  });

  test("2 — Học Sinh package, no Zalo step", async ({ page }) => {
    await openPos(page, "demo");
    await flowToPaymentHocSinh(page);
    await expect(page.locator(".pos-steps")).not.toContainText("Zalo");
    await advance(page, 8_000);
    await onDoneScreen(page);
    await expectNoZaloOnDone(page);
  });

  test("2b — a used ticket code takes 20% off another round, once", async ({ page }) => {
    await openPos(page, "demo");
    await startVi(page);
    await enterRepeatCode(page, "111111");
    await expect(page.getByRole("alert")).toContainText("Mã này không được giảm");
    await enterPhoneDigits(page, MOCK_USED_CODE);

    const card = page.locator(".pos-pkg-card").filter({ hasText: /Học Sinh/ });
    await expect(card).toContainText("31.000đ");
    await expect(card.locator("s")).toHaveText("39.000đ");
    await selectPackageByName(page, /Học Sinh/);
    await selectPeople(page, 2);
    await tapNext(page);
    await waitPaymentWaiting(page);
    await expect(page.locator(".pos-pay__amount")).toHaveText("31.000đ");
    await expect(page.getByText("Số tiền, đã giảm 8.000đ")).toBeVisible();

    await advance(page, 8_000);
    await onDoneScreen(page);
    await page.getByRole("button", { name: "Xong" }).click();
    await startVi(page);
    await expect(card).toContainText("39.000đ");
    await enterRepeatCode(page, MOCK_USED_CODE);
    await expect(page.getByRole("alert")).toContainText("Mã này không được giảm");
  });

  test("3 — English and language toggle keeps selections", async ({ page }) => {
    await openPos(page, "demo");
    await startEn(page);
    await selectPackageByName(page, /Học Sinh/);
    await selectPeople(page, 2);
    await expect(page.getByText("39,000 VND")).toBeVisible();
    await toggleLang(page);
    await expect(page.getByText("39.000đ")).toBeVisible();
    await expect(page.locator(".pos-people__btn--on")).toHaveText("2");
    await selectPackageByName(page, /Nhóm Bạn/);
    await expect(page.locator(".pos-people__btn--on")).toHaveText("2");
  });

  test("4 — Skip Zalo, Done screen has no Zalo line", async ({ page }) => {
    await openPos(page, "demo");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await onDoneScreen(page);
    await expectNoZaloOnDone(page);
  });

  test("5 — Invalid phone and valid phone without consent", async ({ page }) => {
    await openPos(page, "demo");
    await startVi(page);
    await selectPackageByName(page, /Nhóm Bạn/);
    await selectPeople(page, 2);
    await tapNext(page);
    await enterPhoneDigits(page, "0212345678");
    await expect(page.getByRole("alert")).toBeVisible();
    const next = page.getByRole("button", { name: "Tiếp tục" });
    await expect(next).toBeDisabled();
    await page.locator(".pos-keypad__key", { hasText: "Xóa hết" }).click();
    await enterPhoneDigits(page, VALID_PHONE);
    await expect(next).toBeDisabled();
    await toggleConsent(page);
    await expect(next).toBeEnabled();
  });

  test("6 — People count and change package", async ({ page }) => {
    await openPos(page, "demo");
    await startVi(page);
    await expect(page.locator(".pos-people__btn")).toHaveCount(8);
    await selectPackageByName(page, /Nhóm Bạn/);
    await selectPeople(page, 5);
    await selectPackageByName(page, /Học Sinh/);
    await expect(page.locator(".pos-people__btn--on")).toHaveText("5");
    await selectPackageByName(page, /VIP/);
    await expect(page.locator(".pos-people__btn--on")).toHaveText("5");
  });

  test("7 — Abandon screen 2, warning and auto-return", async ({ page }) => {
    await openPos(page, "demo");
    await startVi(page);
    await advance(page, 60_000);
    await expect(page.getByText("Bạn còn đó không?")).toBeVisible();
    await page.getByRole("button", { name: "Tôi vẫn đang chọn" }).click();
    await expect(page.getByText("Bạn còn đó không?")).toHaveCount(0);
    await advance(page, 75_000);
    await onIdleScreen(page);
  });

  test("8 — expire, 4b, new QR, auto-return", async ({ page }) => {
    await openPos(page, "expire");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 19_000);
    await expect(page.getByText("Mã thanh toán đã hết hạn")).toHaveCount(0);
    await advance(page, 1_000);
    await expect(page.getByText("Mã thanh toán đã hết hạn")).toBeVisible();
    await page.getByRole("button", { name: "Tạo mã mới" }).click();
    await advance(page, 4_000);
    await expect(page.locator(".pos-pay__qr")).toBeVisible();
    await expect(page.locator(".pos-qr-mock-label")).toContainText(/MÃ THỬ/);
    await advance(page, 22_000);
    await expect(page.getByText("Mã thanh toán đã hết hạn")).toBeVisible();
    await advance(page, 60_000);
    await onIdleScreen(page);
  });

  test("9 — cash, screen A then Done", async ({ page }) => {
    await openPos(page, "cash");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await page.getByRole("button", { name: "Trả tiền mặt ở quầy" }).click();
    await expect(page.getByText("Mời bạn ra quầy trả tiền mặt")).toBeVisible();
    await expect(page.locator(".pos-code")).toBeVisible();
    await advance(page, 10_000);
    await onDoneScreen(page);
  });

  test("10 — cash-late, screen A returns to idle", async ({ page }) => {
    await openPos(page, "cash-late");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await page.getByRole("button", { name: "Trả tiền mặt ở quầy" }).click();
    await expect(page.getByText("Mời bạn ra quầy trả tiền mặt")).toBeVisible();
    await advance(page, 30_000);
    await onIdleScreen(page);
  });

  test("11 — late, 4b then Done", async ({ page }) => {
    await openPos(page, "late");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 20_000);
    await expect(page.getByText("Mã thanh toán đã hết hạn")).toBeVisible();
    await advance(page, 10_000);
    await onDoneScreen(page);
  });

  test("12 — late-counter, screen B late payment", async ({ page }) => {
    await openPos(page, "late-counter");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 20_000);
    await expect(page.getByText("Mã thanh toán đã hết hạn")).toBeVisible();
    await advance(page, 10_000);
    await expect(page.getByText("Mời bạn ra quầy")).toBeVisible();
    await expect(page.getByText(/Tiền về sau khi mã đã hết hạn/)).toBeVisible();
  });

  test("13 — wrong, screen B wrong amount", async ({ page }) => {
    await openPos(page, "wrong");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await expect(page.getByText("Mời bạn ra quầy")).toBeVisible();
    await expect(page.getByText(/Số tiền chuyển chưa khớp/)).toBeVisible();
  });

  test("14 — duplicate, Done unchanged", async ({ page }) => {
    await openPos(page, "duplicate");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await onDoneScreen(page);
    const queueBefore = await page.locator(".pos-display").first().textContent();
    await advance(page, 5_000);
    await onDoneScreen(page);
    await expect(page.locator(".pos-display").first()).toHaveText(queueBefore ?? "");
    await expect(page.getByText(/lỗi|error/i)).toHaveCount(0);
  });

  test("15 — bank-off, cash only", async ({ page }) => {
    await openPos(page, "bank-off");
    await flowToPaymentBankOff(page);
    await expect(page.getByText(/Hiện chỉ nhận tiền mặt|Cash only/i)).toBeVisible();
    await expect(page.locator(".pos-pay__qr")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Trả tiền mặt ở quầy" })).toBeVisible();
  });

  test("16 — bank-drop, QR disappears", async ({ page }) => {
    await openPos(page, "bank-drop");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await expect(page.locator(".pos-pay__qr")).toBeVisible();
    await advance(page, 5_000);
    await expect(page.locator(".pos-pay__qr")).toHaveCount(0);
    await expect(page.locator("#pay-status-line")).toContainText(/D\d+/);
    await expect(page.locator(".pos-done-blocks")).toHaveCount(0);
  });

  test("17 — hub-down, screen C then idle", async ({ page }) => {
    await openPos(page, "hub-down");
    await expect(page.getByText("Tạm ngưng bán vé ở đây")).toBeVisible();
    await advance(page, 30_000);
    await advance(page, 6_000);
    await onIdleScreen(page);
  });

  test("18 — hub lost on screen 4, hub restore", async ({ page }) => {
    await openPos(page, "slow");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await page.evaluate(() => window.__posMock?.hub(false));
    await advance(page, 9_000);
    await expect(page.locator("#pay-status-line")).toContainText(/Đang mất kết nối|Reconnecting/i);
    await expect(page.locator(".pos-pay__qr")).toBeVisible();
    await advance(page, 60_000);
    await expect(page.getByText("Tạm ngưng bán vé ở đây")).toBeVisible();
    await page.evaluate(() => window.__posMock?.hub(true));
    await advance(page, 30_000);
    await expect(page.locator(".pos-pay__qr")).toBeVisible();
    await waitPaymentWaiting(page);
  });

  test("19 — stream-down, payment still reaches Done", async ({ page }) => {
    await openPos(page, "stream-down");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await onDoneScreen(page);
  });

  test("20 — reset to idle from screen 2", async ({ page }) => {
    await openPos(page, "reset");
    await startVi(page);
    await advance(page, 16_000);
    await onIdleScreen(page);
  });

  test("21 — staff-cancel, screen B cancelled", async ({ page }) => {
    await openPos(page, "staff-cancel");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 10_000);
    await expect(page.getByText("Mời bạn ra quầy")).toBeVisible();
    await expect(page.getByText(/Đơn đã được nhân viên hủy/)).toBeVisible();
  });

  test("22 — unauthorized, screen C", async ({ page }) => {
    await openPos(page, "unauthorized");
    await expect(page.getByText("Tạm ngưng bán vé ở đây")).toBeVisible();
    await expect(page.getByText(/chưa được cấp quyền/i)).toBeVisible();
  });

  test("23 — slow, reload keeps screen 4 and order id", async ({ page }) => {
    await openPos(page, "slow");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    const codeBefore = await page.locator(".tabular").filter({ hasText: /D\d+/ }).first().textContent();
    await reloadPos(page, "slow");
    await waitPaymentWaiting(page);
    await expect(page.locator(".tabular").filter({ hasText: /D\d+/ }).first()).toHaveText(
      codeBefore ?? "",
    );
  });

  test("24 — reload after ticket: Done within 30s, then idle", async ({ page }) => {
    await openPos(page, "demo");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await onDoneScreen(page);
    await reloadPos(page, "demo");
    await onDoneScreen(page);
    await expect(page.getByText(/Tự về màn chờ sau \d+ giây/)).toBeVisible();
    await advance(page, 30_000);
    await reloadPos(page, "demo");
    await onIdleScreen(page);
  });

  test("25 — heartbeat on correct screen", async ({ page }) => {
    await openPos(page, "demo");
    await startVi(page);
    await advance(page, 6_000);
    await selectPackageByName(page, /Nhóm Bạn/);
    await advance(page, 6_000);
    await selectPeople(page, 2);
    await tapNext(page);
    await advance(page, 6_000);
    const beats = await page.evaluate(() => window.__posMock?.heartbeats() ?? []);
    expect(beats.length).toBeGreaterThan(2);
    const screens = beats.map((b) => b.screen);
    expect(screens).toContain("idle");
    expect(screens).toContain("package");
    expect(screens).toContain("info");
    for (let i = 1; i < beats.length; i++) {
      const a = new Date(beats[i - 1]!.at).getTime();
      const b = new Date(beats[i]!.at).getTime();
      expect(b - a).toBeLessThanOrEqual(5_500);
    }
  });

  test("26 — kiosk: on-page locks (plan §10)", async ({ page }, testInfo) => {
    await openPos(page, "demo");
    await onIdleScreen(page);
    await assertKioskPageLocks(page, testInfo.project.name);
  });
});