import { expect, test } from "@playwright/test";
import { trackAllowedHosts } from "./helpers/hosts";
import {
  expectView,
  openFirstThumb,
  openSession,
  disableUnlockAutoPayMock,
  payUnlockMock,
  stubNoCanShare,
  waitForReady,
  waitPastLoading,
} from "./helpers/download";
import { assertTypographyAtLeastUploadPage } from "./helpers/upload-parity";

test.describe("mock API (PUBLIC_DOWNLOAD_API unset)", () => {
  test("shell loads and download client boots", async ({ page }) => {
    await openSession(page, "ready");
    await expect(page.locator("[data-download-shell]")).toBeVisible();
    await waitForReady(page);
    await expect(page.locator('script[src="/download.js"]')).toHaveCount(1);
  });

  test("processing becomes ready", async ({ page }) => {
    await openSession(page, "processing");
    await expectView(page, "#view-processing");
    await expect(page.locator("#view-processing h2")).toContainText(/Preparing your photos|Đang chuẩn bị ảnh/);
    await expect(page.locator("#view-ready")).toBeVisible({ timeout: 60_000 });
    await expect(page.locator("#grid .grid-item")).toHaveCount(4);
  });

  test("ready gallery, video overlay, download all", async ({ page }) => {
    await openSession(page, "ready");
    await waitForReady(page);
    await expect(page.locator("#ready-shot")).toContainText(/\d{2}\/\d{2}\/\d{4}/);
    await expect(page.locator("#download-all")).toBeVisible();
    await page.locator(".thumb-btn").nth(3).click();
    const video = page.locator("#overlay-media video");
    await expect(video).toBeVisible();
    await expect(video).toHaveAttribute("controls", "");
    await expect(video).toHaveJSProperty("autoplay", false);
    await page.locator("#overlay-close").click();
    await expect(page.locator("#overlay")).toBeHidden();
  });

  test("locked previews and banner", async ({ page }) => {
    await openSession(page, "locked");
    await expectView(page, "#view-locked");
    await expect(page.locator("#locked-banner")).toBeVisible();
    await expect(page.locator("#grid-locked .grid-item")).toHaveCount(4);
    await expect(page.locator("#unlock-btn")).toBeEnabled();
  });

  test("unlock flow through payment to ready", async ({ page }) => {
    const quick = { timeout: 500 };
    const paymentBase = new Date("2024-06-01T00:00:00.000Z");
    await openSession(page, "locked");
    await expectView(page, "#view-locked");
    await disableUnlockAutoPayMock(page);
    await page.clock.install({ time: paymentBase });
    await page.clock.pauseAt(paymentBase);
    await page.locator("#unlock-btn").click();
    await page.clock.runFor(400);
    await expect(page.locator("#payment-sheet")).toBeVisible();
    await expect(page.locator("#pay-qr")).toBeVisible();
    await page.clock.pauseAt(new Date(paymentBase.getTime() + 400));
    await page.clock.runFor(2100);
    await expect(page.locator("#view-ready")).toBeHidden(quick);
    await payUnlockMock(page);
    await page.clock.runFor(3100);
    await expect(page.locator("#view-ready")).toBeVisible(quick);
    await expect(page.locator("#download-all")).toBeVisible(quick);
  });

  test("expired session", async ({ page }) => {
    await openSession(page, "expired");
    await expectView(page, "#view-expired");
    await expect(page.locator("#view-expired h2")).toContainText(/expired|hết hạn/i);
    await expect(page.locator("#expired-body")).toContainText(/\d{2}\/\d{2}\/\d{4}/);
  });

  test("unknown code 404", async ({ page }) => {
    await openSession(page, "unknown-qr-code");
    await expectView(page, "#view-not-found");
    await expect(page.locator("#view-not-found h2")).toContainText(/not found|không tìm thấy/i);
  });

  test("too many requests 429", async ({ page }) => {
    await openSession(page, "toomany");
    await expectView(page, "#view-too-many");
    await expect(page.locator("#view-too-many h2")).toContainText(/too many|quá nhiều/i);
  });

  test("offline then retry", async ({ page }) => {
    await openSession(page, "offline");
    await expectView(page, "#view-network");
    await page.locator("#retry").click();
    await waitForReady(page);
  });

  test("language toggle remembered after reload", async ({ page }) => {
    await openSession(page, "processing");
    await expectView(page, "#view-processing");
    await expect(page.locator("#view-processing h2")).toContainText(/Preparing your photos/i);
    await page.locator("#lang").click();
    await expect(page.locator("#view-processing h2")).toContainText(/Đang chuẩn bị ảnh/);
    await page.reload();
    await expectView(page, "#view-processing");
    await expect(page.locator("#view-processing h2")).toContainText(/Đang chuẩn bị ảnh/);
  });

  test("save uses download fallback when canShare is false", async ({ page }) => {
    await stubNoCanShare(page);
    await openSession(page, "ready");
    await waitForReady(page);
    await openFirstThumb(page);
    const downloadPromise = page.waitForEvent("download");
    await page.locator("#overlay-save").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("print.jpg");
  });

  test("robots noindex, referrer, robots.txt, mock note", async ({ page, request, baseURL }) => {
    await openSession(page, "ready");
    await waitPastLoading(page);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute("content", "no-referrer");
    await expect(page.locator("#mock-note")).toBeVisible();
    const robots = await request.get(new URL("/robots.txt", baseURL!).toString());
    expect(robots.ok()).toBeTruthy();
    await expect(robots.text()).resolves.toMatch(/Disallow:\s*\//);
  });

  test("no requests outside page origin", async ({ page, baseURL }) => {
    const hosts = trackAllowedHosts(page, baseURL!);
    await openSession(page, "ready");
    await waitForReady(page);
    await openFirstThumb(page);
    hosts.assertOnlyAllowed();
  });

  test("text and tap targets at least as large as upload page", async ({ page }) => {
    await assertTypographyAtLeastUploadPage(page, "ready");
  });
});