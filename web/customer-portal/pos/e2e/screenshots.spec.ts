import { expect, test } from "@playwright/test";
import {
  advance,
  enterPhoneDigits,
  flowToPaymentBankOff,
  flowToPaymentHocSinh,
  flowToPaymentNhomBan,
  onDoneScreen,
  openPos,
  shot,
  startEn,
  startVi,
  tapNext,
  toggleConsent,
  toggleLang,
  VALID_PHONE,
  waitPaymentWaiting,
} from "./helpers/pos";

test.describe("28 — Report screenshots", () => {
  test("every screen and substates, both languages", async ({ page }, testInfo) => {
    const project = testInfo.project.name;
    for (const lang of ["vi", "en"] as const) {
      await openPos(page, "demo");
      if (lang === "vi") {
        await shot(page, project, lang, "idle");
      } else {
        await expect(page.getByRole("button", { name: /Touch to start/ })).toBeVisible();
        await shot(page, project, lang, "idle");
      }

      if (lang === "en") {
        await startEn(page);
      } else {
        await startVi(page);
      }
      await shot(page, project, lang, "package");

      await page.locator(".pos-pkg-card").filter({ hasText: /Nhóm Bạn|Du Hí/ }).click();
      await page.locator(".pos-people__btn", { hasText: "3" }).click();
      await tapNext(page);
      await shot(page, project, lang, "info");
      await enterPhoneDigits(page, VALID_PHONE);
      await toggleConsent(page);
      await tapNext(page);
      await waitPaymentWaiting(page);
      await shot(page, project, lang, "payment-4a");

      await advance(page, 8_000);
      await onDoneScreen(page);
      await shot(page, project, lang, "done-zalo");
    }

    await openPos(page, "demo");
    await startVi(page);
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await onDoneScreen(page);
    await shot(page, project, "vi", "done-no-zalo");

    await openPos(page, "expire");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 20_000);
    await expect(page.getByText(/hết hạn|expired/i)).toBeVisible();
    await shot(page, project, "vi", "payment-4b");

    await openPos(page, "bank-off");
    await flowToPaymentBankOff(page);
    await shot(page, project, "vi", "payment-4c");

    await openPos(page, "bank-drop");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 5_000);
    await expect(page.locator("#pay-status-line")).toContainText(/D\d+/);
    await expect(page.locator(".pos-pay__qr")).toHaveCount(0);
    await shot(page, project, "vi", "payment-4c-drop");

    await openPos(page, "slow");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await page.evaluate(() => window.__posMock?.hub(false));
    await advance(page, 9_000);
    await expect(page.locator("#pay-status-line")).toContainText(
      /Đang mất kết nối|Reconnecting/i,
    );
    await shot(page, project, "vi", "payment-4d");

    await openPos(page, "demo");
    await startVi(page);
    await page.locator(".pos-pkg-card").filter({ hasText: /Nhóm Bạn/ }).click();
    await page.locator(".pos-people__btn", { hasText: "2" }).click();
    await tapNext(page);
    await page.evaluate(() => window.__posMock?.hub(false));
    await enterPhoneDigits(page, VALID_PHONE);
    await toggleConsent(page);
    await tapNext(page);
    await expect(page.locator("#pay-status-line")).toContainText(
      /Chưa tạo được mã|Couldn't create a payment code/i,
    );
    await shot(page, project, "vi", "payment-createFailed");

    await openPos(page, "cash");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await page.getByRole("button", { name: /Trả tiền mặt|cash at the counter/i }).click();
    await shot(page, project, "vi", "cash");

    await openPos(page, "wrong");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await expect(page.getByText(/Số tiền chuyển chưa khớp|amount received doesn't match/i)).toBeVisible();
    await shot(page, project, "vi", "counter-wrong");

    await openPos(page, "late-counter");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 20_000);
    await advance(page, 10_000);
    await expect(page.getByText(/Tiền về sau khi mã đã hết hạn|payment arrived after the code expired/i)).toBeVisible();
    await shot(page, project, "vi", "counter-late");

    await openPos(page, "staff-cancel");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 10_000);
    await expect(page.getByText(/Đơn đã được nhân viên hủy|staff cancelled this order/i)).toBeVisible();
    await shot(page, project, "vi", "counter-cancelled");

    await openPos(page, "hub-down");
    await shot(page, project, "vi", "paused-hub");

    await openPos(page, "unauthorized");
    await shot(page, project, "vi", "paused-unauthorized");

    await openPos(page, "demo");
    await startVi(page);
    await advance(page, 60_000);
    await expect(page.getByText(/Bạn còn đó không|still there/i)).toBeVisible();
    await shot(page, project, "vi", "idle-warning");

    await openPos(page, "demo");
    await startEn(page);
    await toggleLang(page);
    await shot(page, project, "en", "package-after-lang");

    await openPos(page, "demo");
    await flowToPaymentHocSinh(page);
    await shot(page, project, "vi", "payment-hoc-sinh");
  });
});