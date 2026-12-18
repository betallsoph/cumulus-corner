import { expect, test } from "@playwright/test";
import { photos } from "./helpers/paths";
import {
  consentAndTapSend,
  expectForm,
  expectMessage,
  openToken,
  pickFiles,
  waitDone,
  waitPastLoading,
  waitReadyCount,
} from "./helpers/upload";

test.describe("mock API (PUBLIC_UPLOAD_API unset)", () => {
  test("demo: booth label, countdown, mock notice", async ({ page }) => {
    await openToken(page, "demo");
    await expectForm(page);
    await expect(page.locator("#booth")).toContainText(/Buồng 1|Booth 1/);
    await expect(page.locator("#clock")).toBeVisible();
    await expect(page.locator("#clock")).not.toHaveClass(/urgent/);
    await expect(page.locator("#mock-note")).toBeVisible();
  });

  test("invalid: QR not usable", async ({ page }) => {
    await openToken(page, "invalid");
    await expectMessage(page);
    await expect(page.locator("#msg-title")).toContainText(/không dùng được|doesn.t work/i);
  });

  test("expired: session code expired", async ({ page }) => {
    await openToken(page, "expired");
    await expectMessage(page);
    await expect(page.locator("#msg-title")).toContainText(/hết hạn|expired/i);
  });

  test("closed: photo session ended", async ({ page }) => {
    await openToken(page, "closed");
    await expectMessage(page);
    await expect(page.locator("#msg-title")).toContainText(/đã kết thúc|has ended/i);
  });

  test("flaky: first upload fails then succeeds", async ({ page }) => {
    await openToken(page, "flaky");
    await expectForm(page);
    await pickFiles(page, photos.a);
    await waitReadyCount(page, 1);
    await consentAndTapSend(page);
    await waitDone(page);
  });

  test("offline: network errors then Retry", async ({ page }) => {
    await openToken(page, "offline");
    await expectForm(page);
    await pickFiles(page, photos.a);
    await waitReadyCount(page, 1);
    await consentAndTapSend(page);
    await expect(page.locator("#send-error")).toBeVisible({ timeout: 60_000 });
    await expect(page.locator("#send")).toContainText(/Gửi lại|Send again/i);
  });

  test("soon: urgent under one minute, then timeout screen", async ({ page }) => {
    await page.clock.install();
    await openToken(page, "soon");
    await expectForm(page);
    await expect(page.locator("#clock")).toHaveClass(/urgent/);
    await page.clock.fastForward(26_000);
    await expectMessage(page);
    await expect(page.locator("#msg-title")).toContainText(/hết hạn|expired/i);
  });

  test("pick two photos then a third; at most three slots", async ({ page }) => {
    await openToken(page, "demo");
    await expectForm(page);
    await pickFiles(page, [photos.a, photos.b]);
    await waitReadyCount(page, 2);
    await pickFiles(page, photos.c);
    await waitReadyCount(page, 3);
    await expect(page.locator("#picker")).toBeHidden();
  });

  test("more than three at once shows limit message", async ({ page }) => {
    await openToken(page, "demo");
    await expectForm(page);
    await pickFiles(page, [photos.a, photos.b, photos.c, photos.a]);
    await waitReadyCount(page, 3);
    await expect(page.locator("#pick-error")).toContainText(/tối đa 3|up to 3/i);
  });

  test("non-image and unreadable JPG name the file", async ({ page }) => {
    await openToken(page, "demo");
    await expectForm(page);
    await pickFiles(page, photos.notPhoto);
    await expect(page.locator("#pick-error")).toContainText("not-photo.txt");

    await pickFiles(page, photos.bad);
    await expect(page.locator("#pick-error")).toContainText("bad.jpg");
  });

  test("English device language, switch, survives reload", async ({ page, context }) => {
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "language", { get: () => "en-US" });
      Object.defineProperty(navigator, "languages", { get: () => ["en-US"] });
    });
    await openToken(page, "demo");
    await expectForm(page);
    await expect(page.locator("#intro")).toContainText(/Choose up to/);
    await page.locator("#lang").click();
    await expect(page.locator("#intro")).toContainText(/Chọn tối đa/);
    await page.reload();
    await expectForm(page);
    await expect(page.locator("#intro")).toContainText(/Chọn tối đa/);
  });

  test("beforeunload while sending", async ({ page }) => {
    await openToken(page, "demo");
    await expectForm(page);
    await pickFiles(page, photos.a);
    await waitReadyCount(page, 1);
    await page.locator("#consent").check();
    await page.locator("#send").click();
    await expect(page.locator("#progress")).toBeVisible();
    const dialogPromise = page.waitForEvent("dialog");
    await page.close({ runBeforeUnload: true });
    const d = await dialogPromise;
    expect(d.type()).toBe("beforeunload");
  });

  test("robots noindex, referrer no-referrer, robots.txt", async ({ page, request, baseURL }) => {
    await openToken(page, "demo");
    await waitPastLoading(page);
    await expect(page.locator('script[src="./upload.js"]')).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute("content", "no-referrer");
    const robots = await request.get(new URL("/robots.txt", baseURL!).toString());
    expect(robots.ok()).toBeTruthy();
    await expect(robots.text()).resolves.toMatch(/Disallow:\s*\//);
  });
});