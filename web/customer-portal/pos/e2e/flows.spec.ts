import { expect, test, type TestInfo } from "@playwright/test";
import {
  VALID_PHONE,
  advance,
  enterPhoneDigits,
  flowToPaymentBankOff,
  flowToPaymentHocSinh,
  flowToPaymentNhomBan,
  expectNoZaloOnDone,
  onDoneScreen,
  onIdleScreen,
  openPos,
  selectPackageByName,
  selectPeople,
  startEn,
  startVi,
  tapNext,
  toggleConsent,
  toggleLang,
  waitPaymentWaiting,
} from "./helpers/pos";

const landscapeOnly = (projectName: string) =>
  test.skip(projectName !== "ipad-ngang", "Luồng kịch bản chỉ chạy ở ipad-ngang");

test.describe("Luồng kiosk (giai đoạn 8)", () => {
  // Playwright cần pattern {} trên tham số đầu; không dùng fixture nào.
  // eslint-disable-next-line no-empty-pattern -- Playwright fixture tuple
  test.beforeEach(({}, testInfo: TestInfo) => {
    landscapeOnly(testInfo.project.name);
  });

  test("1 — demo, Việt, Nhóm Bạn, Zalo, vé và tự về", async ({ page }) => {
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

  test("2 — Gói Học Sinh, không bước Zalo", async ({ page }) => {
    await openPos(page, "demo");
    await flowToPaymentHocSinh(page);
    await expect(page.locator(".pos-steps")).not.toContainText("Zalo");
    await advance(page, 8_000);
    await onDoneScreen(page);
    await expectNoZaloOnDone(page);
  });

  test("3 — Tiếng Anh và đổi ngôn ngữ giữ lựa chọn", async ({ page }) => {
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

  test("4 — Bỏ qua Zalo, màn 5 không dòng Zalo", async ({ page }) => {
    await openPos(page, "demo");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await onDoneScreen(page);
    await expectNoZaloOnDone(page);
  });

  test("5 — Số sai và số đúng chưa tick đồng ý", async ({ page }) => {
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

  test("6 — Số người và đổi gói", async ({ page }) => {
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

  test("7 — Bỏ dở màn 2, nhắc và tự về", async ({ page }) => {
    await openPos(page, "demo");
    await startVi(page);
    await advance(page, 60_000);
    await expect(page.getByText("Bạn còn đó không?")).toBeVisible();
    await page.getByRole("button", { name: "Tôi vẫn đang chọn" }).click();
    await expect(page.getByText("Bạn còn đó không?")).toHaveCount(0);
    await advance(page, 75_000);
    await onIdleScreen(page);
  });

  test("8 — expire, 4b, tạo mã mới, tự về", async ({ page }) => {
    await openPos(page, "expire");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 15_000);
    await expect(page.getByText("Mã thanh toán đã hết hạn")).toHaveCount(0);
    await advance(page, 6_000);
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

  test("9 — cash, màn phụ A rồi màn 5", async ({ page }) => {
    await openPos(page, "cash");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await page.getByRole("button", { name: "Trả tiền mặt ở quầy" }).click();
    await expect(page.getByText("Mời bạn ra quầy trả tiền mặt")).toBeVisible();
    await expect(page.locator(".pos-code")).toBeVisible();
    await advance(page, 10_000);
    await onDoneScreen(page);
  });

  test("10 — cash-late, màn A tự về chờ", async ({ page }) => {
    await openPos(page, "cash-late");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await page.getByRole("button", { name: "Trả tiền mặt ở quầy" }).click();
    await expect(page.getByText("Mời bạn ra quầy trả tiền mặt")).toBeVisible();
    await advance(page, 30_000);
    await onIdleScreen(page);
  });

  test("11 — late, 4b rồi màn 5", async ({ page }) => {
    await openPos(page, "late");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 22_000);
    await expect(page.getByText("Mã thanh toán đã hết hạn")).toBeVisible();
    await advance(page, 12_000);
    await onDoneScreen(page);
  });

  test("12 — late-counter, màn phụ B tiền về trễ", async ({ page }) => {
    await openPos(page, "late-counter");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 22_000);
    await expect(page.getByText("Mã thanh toán đã hết hạn")).toBeVisible();
    await advance(page, 12_000);
    await expect(page.getByText("Mời bạn ra quầy")).toBeVisible();
    await expect(page.getByText(/Tiền về sau khi mã đã hết hạn/)).toBeVisible();
  });

  test("13 — wrong, màn phụ B sai số tiền", async ({ page }) => {
    await openPos(page, "wrong");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await expect(page.getByText("Mời bạn ra quầy")).toBeVisible();
    await expect(page.getByText(/Số tiền chuyển chưa khớp/)).toBeVisible();
  });

  test("14 — duplicate, màn 5 giữ nguyên", async ({ page }) => {
    await openPos(page, "duplicate");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await onDoneScreen(page);
    const queueBefore = await page.locator(".pos-display").first().textContent();
    await advance(page, 6_000);
    await onDoneScreen(page);
    await expect(page.locator(".pos-display").first()).toHaveText(queueBefore ?? "");
    await expect(page.getByText(/lỗi|error/i)).toHaveCount(0);
  });

  test("15 — bank-off, chỉ tiền mặt", async ({ page }) => {
    await openPos(page, "bank-off");
    await flowToPaymentBankOff(page);
    await expect(page.getByText(/Hiện chỉ nhận tiền mặt|Cash only/i)).toBeVisible();
    await expect(page.locator(".pos-pay__qr")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Trả tiền mặt ở quầy" })).toBeVisible();
  });

  test("16 — bank-drop, mã QR biến mất", async ({ page }) => {
    await openPos(page, "bank-drop");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await expect(page.locator(".pos-pay__qr")).toBeVisible();
    await advance(page, 5_000);
    await expect(page.locator(".pos-pay__qr")).toHaveCount(0);
    await expect(page.locator("#pay-status-line")).toContainText(/D\d+/);
    await expect(page.locator(".pos-done-blocks")).toHaveCount(0);
  });

  test("17 — hub-down, màn phụ C rồi về chờ", async ({ page }) => {
    await openPos(page, "hub-down");
    await expect(page.getByText("Tạm ngưng bán vé ở đây")).toBeVisible();
    await advance(page, 30_000);
    await advance(page, 6_000);
    await onIdleScreen(page);
  });

  test("18 — mất máy chủ ở màn 4, khôi phục hub", async ({ page }) => {
    await openPos(page, "slow");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await page.evaluate(() => window.__posMock?.hub(false));
    await advance(page, 13_000);
    await expect(page.locator("#pay-status-line")).toContainText(/Đang mất kết nối|Reconnecting/i);
    await expect(page.locator(".pos-pay__qr")).toBeVisible();
    await advance(page, 60_000);
    await expect(page.getByText("Tạm ngưng bán vé ở đây")).toBeVisible();
    await page.evaluate(() => window.__posMock?.hub(true));
    await advance(page, 30_000);
    await expect(page.locator(".pos-pay__qr")).toBeVisible();
    await waitPaymentWaiting(page);
  });

  test("19 — stream-down, tiền về vẫn sang màn 5", async ({ page }) => {
    await openPos(page, "stream-down");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 11_000);
    await onDoneScreen(page);
  });

  test("20 — reset về chờ từ màn 2", async ({ page }) => {
    await openPos(page, "reset");
    await startVi(page);
    await advance(page, 16_000);
    await onIdleScreen(page);
  });

  test("21 — staff-cancel, màn phụ B hủy", async ({ page }) => {
    await openPos(page, "staff-cancel");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 11_000);
    await expect(page.getByText("Mời bạn ra quầy")).toBeVisible();
    await expect(page.getByText(/Đơn đã được nhân viên hủy/)).toBeVisible();
  });

  test("22 — unauthorized, màn phụ C", async ({ page }) => {
    await openPos(page, "unauthorized");
    await expect(page.getByText("Tạm ngưng bán vé ở đây")).toBeVisible();
    await expect(page.getByText(/chưa được cấp quyền/i)).toBeVisible();
  });

  test("23 — slow, tải lại giữ màn 4 và mã đơn", async ({ page }) => {
    await openPos(page, "slow");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    const codeBefore = await page.locator(".tabular").filter({ hasText: /D\d+/ }).first().textContent();
    await page.reload();
    await page.waitForFunction(() => window.__posMock != null);
    await waitPaymentWaiting(page);
    await expect(page.locator(".tabular").filter({ hasText: /D\d+/ }).first()).toHaveText(
      codeBefore ?? "",
    );
  });

  test("24 — tải lại sau vé: trong 30s về màn 5, sau đó về chờ", async ({ page }) => {
    await openPos(page, "demo");
    await flowToPaymentNhomBan(page, { skipZalo: true });
    await advance(page, 8_000);
    await onDoneScreen(page);
    await page.reload();
    await page.waitForFunction(() => window.__posMock != null);
    await onDoneScreen(page);
    await expect(page.getByText(/Tự về màn chờ sau \d+ giây/)).toBeVisible();
    await advance(page, 35_000);
    await page.reload();
    await page.waitForFunction(() => window.__posMock != null);
    await onIdleScreen(page);
  });

  test("25 — nhịp báo trạng thái đúng màn", async ({ page }) => {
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

  test("26 — máy bán vé: không input chữ, viewport kiosk", async ({ page }) => {
    await openPos(page, "demo");
    await startVi(page);
    const inputs = await page.locator('input:not([type="hidden"]), textarea').count();
    expect(inputs).toBe(0);
    const hrefs = await page.locator('a[href^="http"]').count();
    expect(hrefs).toBe(0);
    const scalable = await page.evaluate(() => {
      const vp = document.querySelector('meta[name="viewport"]')?.getAttribute("content") ?? "";
      return vp.includes("user-scalable=no");
    });
    expect(scalable).toBe(true);
  });
});