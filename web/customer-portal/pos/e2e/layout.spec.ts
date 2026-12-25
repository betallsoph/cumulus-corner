import { expect, test } from "@playwright/test";
import {
  advance,
  assertDoneQueuePinSingleLine,
  assertIdleAndDoneTypography,
  assertKioskLayout,
  enterPhoneDigits,
  enterRepeatCode,
  flowToPaymentBankOff,
  flowToPaymentNhomBan,
  onDoneScreen,
  onIdleScreen,
  openPos,
  selectPackageByName,
  selectPeople,
  startEn,
  startVi,
  tapNext,
  toggleConsent,
  VALID_PHONE,
} from "./helpers/pos";
import { MOCK_USED_CODE } from "../src/api/mock/scenarios.ts";

test.describe("27 — iPad layout, 13 and 11 inches", () => {
  test("the picture fills the idle screen, the keypad sits beside the number", async ({ page }) => {
    const box = async (selector: string) => {
      const found = await page.locator(selector).first().boundingBox();
      if (!found) throw new Error(`${selector} is not on the page`);
      return found;
    };
    const screenHeight = page.viewportSize()?.height ?? 0;

    await openPos(page, "demo");
    expect((await box(".pos-idle__stage")).height).toBeGreaterThan(screenHeight / 2);

    await startVi(page);
    await page.getByRole("button", { name: /Có mã vé cũ/ }).click();
    for (const next of ["repeat", "info"]) {
      const number = await box(".pos-phone-box");
      const keypad = await box(".pos-keypad");
      expect(keypad.x, next).toBeGreaterThan(number.x + number.width);
      expect(keypad.y, next).toBeLessThan(number.y + number.height);
      if (next === "info") break;
      await page.getByRole("button", { name: "Quay lại" }).click();
      await selectPackageByName(page, /Nhóm Bạn/);
      await selectPeople(page, 3);
      await tapNext(page);
    }
  });

  test("every screen: no scroll, tall buttons in viewport", async ({ page }) => {
    await openPos(page, "demo");
    await assertKioskLayout(page);
    await assertIdleAndDoneTypography(page);

    await startVi(page);
    await assertKioskLayout(page);

    await enterRepeatCode(page, "111111");
    await expect(page.getByRole("alert")).toBeVisible();
    await assertKioskLayout(page);
    await enterPhoneDigits(page, MOCK_USED_CODE);
    await expect(page.locator(".pos-repeat-applied")).toBeVisible();
    await assertKioskLayout(page);

    await selectPackageByName(page, /Nhóm Bạn/);
    await selectPeople(page, 3);
    await tapNext(page);
    await assertKioskLayout(page);

    await enterPhoneDigits(page, VALID_PHONE);
    await toggleConsent(page);
    await tapNext(page);
    await page.locator("#pay-status-line").waitFor();
    await assertKioskLayout(page);

    await advance(page, 8_000);
    await onDoneScreen(page);
    await assertKioskLayout(page);
    await assertDoneQueuePinSingleLine(page);

    await page.getByRole("button", { name: "Xong" }).click();
    await onIdleScreen(page);
    await assertKioskLayout(page);

    await openPos(page, "bank-off");
    await flowToPaymentBankOff(page);
    await assertKioskLayout(page);

    await openPos(page, "bank-drop");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 5_000);
    await expect(page.locator("#pay-status-line")).toContainText(/D\d+/);
    await assertKioskLayout(page);

    await openPos(page, "expire");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 20_000);
    await expect(page.getByText(/hết hạn|expired/i)).toBeVisible();
    await assertKioskLayout(page);

    await openPos(page, "slow");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await page.evaluate(() => window.__posMock?.hub(false));
    await advance(page, 9_000);
    await expect(page.locator("#pay-status-line")).toContainText(
      /Đang mất kết nối|Reconnecting/i,
    );
    await assertKioskLayout(page);

    await openPos(page, "demo");
    await startVi(page);
    await selectPackageByName(page, /Nhóm Bạn/);
    await selectPeople(page, 2);
    await tapNext(page);
    await page.evaluate(() => window.__posMock?.hub(false));
    await enterPhoneDigits(page, VALID_PHONE);
    await toggleConsent(page);
    await tapNext(page);
    await expect(page.locator("#pay-status-line")).toContainText(
      /Chưa tạo được mã|Couldn't create a payment code/i,
    );
    await assertKioskLayout(page);

    await openPos(page, "cash");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await page.getByRole("button", { name: /Trả tiền mặt|cash at the counter/i }).click();
    await assertKioskLayout(page);

    await openPos(page, "wrong");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await expect(page.getByText(/Số tiền chuyển chưa khớp|amount received doesn't match/i)).toBeVisible();
    await assertKioskLayout(page);

    await openPos(page, "late-counter");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 20_000);
    await advance(page, 10_000);
    await expect(page.getByText(/Tiền về sau khi mã đã hết hạn|payment arrived after the code expired/i)).toBeVisible();
    await assertKioskLayout(page);

    await openPos(page, "staff-cancel");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 10_000);
    await expect(page.getByText(/Đơn đã được nhân viên hủy|staff cancelled this order/i)).toBeVisible();
    await assertKioskLayout(page);

    await openPos(page, "hub-down");
    await assertKioskLayout(page);

    await openPos(page, "unauthorized");
    await assertKioskLayout(page);

    await openPos(page, "demo");
    await startVi(page);
    await advance(page, 60_000);
    await expect(page.getByText(/Bạn còn đó không|still there/i)).toBeVisible();
    await assertKioskLayout(page);
    await page.getByRole("button", { name: /Tôi vẫn đang chọn|I'm still here/i }).click();
    await assertKioskLayout(page);

    await openPos(page, "demo");
    await startEn(page);
    await assertKioskLayout(page);
    await selectPackageByName(page, /Học Sinh/);
    await selectPeople(page, 2);
    await tapNext(page);
    await page.locator("#pay-status-line").waitFor();
    await assertKioskLayout(page);

    await openPos(page, "cash-late");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await page.getByRole("button", { name: /Trả tiền mặt|cash at the counter/i }).click();
    await advance(page, 30_000);
    await onIdleScreen(page);
    await assertKioskLayout(page);

    await openPos(page, "late");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 20_000);
    await advance(page, 8_000);
    await onDoneScreen(page);
    await assertKioskLayout(page);

    await openPos(page, "duplicate");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await onDoneScreen(page);
    await assertKioskLayout(page);
  });
});