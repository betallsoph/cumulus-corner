import { expect, test } from "@playwright/test";
import { trackAllowedHosts } from "./helpers/hosts";
import {
  expectView,
  openFirstThumb,
  openSession,
  stubNoCanShare,
  waitForReady,
  waitPastLoading,
} from "./helpers/download";
import { assertTypographyAtLeastUploadPage } from "./helpers/upload-parity";

const FAKE_API_ORIGIN = "http://127.0.0.1:4323";

test.describe("fake download API (PUBLIC_DOWNLOAD_API set)", () => {
  test.beforeEach(async ({ request }) => {
    const res = await request.post(`${FAKE_API_ORIGIN}/test/reset`);
    expect(res.status()).toBe(204);
  });
  test("shell loads against contract API", async ({ page }) => {
    await openSession(page, "ready");
    await expect(page.locator("[data-download-shell]")).toBeVisible();
    await waitForReady(page);
    await expect(page.locator("#mock-note")).toBeHidden();
  });

  test("processing becomes ready", async ({ page }) => {
    await openSession(page, "processing");
    await expectView(page, "#view-processing");
    await expect(page.locator("#view-ready")).toBeVisible({ timeout: 60_000 });
    await expect(page.locator("#grid .grid-item")).toHaveCount(4);
  });

  test("ready gallery, video overlay, download all", async ({ page }) => {
    await openSession(page, "ready");
    await waitForReady(page);
    await expect(page.locator("#download-all")).toBeVisible();
    await page.locator(".thumb-btn").nth(3).click();
    await expect(page.locator("#overlay-media video")).toBeVisible();
    await page.locator("#overlay-close").click();
  });

  test("locked previews and banner", async ({ page }) => {
    await openSession(page, "locked");
    await expectView(page, "#view-locked");
    await expect(page.locator("#locked-banner")).toBeVisible();
    await expect(page.locator("#grid-locked .grid-item")).toHaveCount(4);
  });

  test("buying is not open: the page sends the customer to the counter", async ({ page }) => {
    await openSession(page, "counter");
    await expectView(page, "#view-locked");
    await expect(page.locator("#locked-banner")).toContainText(/ở quầy|at the counter/);
    await expect(page.locator("#unlock-btn")).toBeHidden();
    await page.locator("#grid-locked .thumb-btn").nth(3).click();
    await expect(page.locator("#overlay-media img")).toBeVisible();
    await expect(page.locator("#overlay-media video")).toHaveCount(0);
    await expect(page.locator("#overlay-save")).toBeHidden();
  });

  test("buying closes while the page is open", async ({ page }) => {
    await openSession(page, "closing");
    await expectView(page, "#view-locked");
    await page.locator("#unlock-btn").click();
    await expect(page.locator("#locked-banner")).toContainText(/ở quầy|at the counter/);
    await expect(page.locator("#unlock-btn")).toBeHidden();
    await expect(page.locator("#payment-sheet")).toBeHidden();
    await page.locator("#lang").click();
    await expect(page.locator("#locked-banner")).toContainText(/ở quầy|at the counter/);
  });

  test("unlock flow through payment to ready", async ({ page }) => {
    await openSession(page, "locked");
    await expectView(page, "#view-locked");
    await page.locator("#unlock-btn").click();
    await expect(page.locator("#payment-sheet")).toBeVisible();
    await expect(page.locator("#pay-wait")).toBeVisible();
    await waitForReady(page);
    await expect(page.locator("#download-all")).toBeVisible();
  });

  test("expired session", async ({ page }) => {
    await openSession(page, "expired");
    await expectView(page, "#view-expired");
    await expect(page.locator("#view-expired h2")).toContainText(/expired|hết hạn/i);
  });

  test("unknown code 404", async ({ page }) => {
    await openSession(page, "missing-session");
    await expectView(page, "#view-not-found");
    await expect(page.locator("#view-not-found h2")).toContainText(/not found|không tìm thấy/i);
  });

  test("too many requests 429", async ({ page }) => {
    await openSession(page, "toomany");
    await expectView(page, "#view-too-many");
    await expect(page.locator("#view-too-many h2")).toContainText(/too many|quá nhiều/i);
  });

  test("network failure then retry", async ({ page }) => {
    let blocked = true;
    await page.route("**/download/download-sessions/ready", async (route) => {
      if (blocked && route.request().method() === "GET") {
        blocked = false;
        await route.abort("failed");
        return;
      }
      await route.continue();
    });
    await openSession(page, "ready");
    await expectView(page, "#view-network");
    await page.locator("#retry").click();
    await waitForReady(page);
  });

  test("offline code then retry", async ({ page }) => {
    await openSession(page, "offline");
    await expectView(page, "#view-network");
    await page.locator("#retry").click();
    await waitForReady(page);
  });

  test("language toggle remembered after reload", async ({ page }) => {
    await openSession(page, "locked");
    await expectView(page, "#view-locked");
    await expect(page.locator("#unlock-btn")).toContainText(/Mua bản số 10\.000đ/);
    await page.locator("#lang").click();
    await expect(page.locator("#unlock-btn")).toContainText(/Buy digital copy 10,000 VND/);
    await page.reload();
    await expectView(page, "#view-locked");
    await expect(page.locator("#unlock-btn")).toContainText(/Buy digital copy 10,000 VND/);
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

  test("robots noindex, referrer, robots.txt, no mock note", async ({ page, request, baseURL }) => {
    await openSession(page, "ready");
    await waitPastLoading(page);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute("content", "no-referrer");
    await expect(page.locator("#mock-note")).toBeHidden();
    const robots = await request.get(new URL("/robots.txt", baseURL!).toString());
    expect(robots.ok()).toBeTruthy();
    await expect(robots.text()).resolves.toMatch(/Disallow:\s*\//);
  });

  test("no requests outside page and API hosts", async ({ page, baseURL }) => {
    const hosts = trackAllowedHosts(page, baseURL!, FAKE_API_ORIGIN);
    await openSession(page, "ready");
    await waitForReady(page);
    hosts.assertOnlyAllowed();
  });

  test("text and tap targets at least as large as upload page", async ({ page }) => {
    await assertTypographyAtLeastUploadPage(page, "ready");
  });
});