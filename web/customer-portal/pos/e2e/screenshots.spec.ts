import { expect, test } from "@playwright/test";
import {
  advance,
  enterPhoneDigits,
  flowToPaymentBankOff,
  flowToPaymentHocSinh,
  flowToPaymentNhomBan,
  onDoneScreen,
  onIdleScreen,
  openPos,
  shot,
  startEn,
  startVi,
  tapNext,
  toggleConsent,
  toggleLang,
  VALID_PHONE,
} from "./helpers/pos";

test.describe("28 — Chụp màn báo cáo", () => {
  test("mọi màn và trạng thái con, hai tiếng", async ({ page }, testInfo) => {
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
      await page.locator("#pay-status-line").waitFor();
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
    await advance(page, 21_000);
    await expect(page.getByText(/hết hạn|expired/i)).toBeVisible();
    await shot(page, project, "vi", "payment-4b");

    await openPos(page, "bank-off");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await shot(page, project, "vi", "payment-4c");

    await openPos(page, "bank-drop");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 5_000);
    await shot(page, project, "vi", "payment-4c-drop");

    await openPos(page, "demo");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await page.evaluate(() => window.__posMock?.hub(false));
    await advance(page, 16_000);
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
    await advance(page, 4_000);
    await shot(page, project, "vi", "payment-createFailed");

    await openPos(page, "cash");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await page.getByRole("button", { name: /Trả tiền mặt|cash at the counter/i }).click();
    await shot(page, project, "vi", "cash");

    await openPos(page, "wrong");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await shot(page, project, "vi", "counter-wrong");

    await openPos(page, "late-counter");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 35_000);
    await shot(page, project, "vi", "counter-late");

    await openPos(page, "staff-cancel");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 11_000);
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