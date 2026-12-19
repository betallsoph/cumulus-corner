import { expect, test, type Page } from "@playwright/test";
import { openFirstThumb, openSession, waitForReady } from "./helpers/download";

type ShareCall = { files?: File[] };

function stubWebShare(page: Page) {
  return page.addInitScript(() => {
    const w = window as unknown as {
      __shareCalls?: ShareCall[];
      __shareMock?: { failWithNotAllowed: boolean };
    };
    w.__shareCalls = [];
    w.__shareMock = { failWithNotAllowed: false };
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: (data: ShareData) => Boolean(data.files?.length),
    });
    navigator.share = (data: ShareData) => {
      w.__shareCalls!.push(data as ShareCall);
      if (w.__shareMock!.failWithNotAllowed) {
        w.__shareMock!.failWithNotAllowed = false;
        return Promise.reject(new DOMException("Not allowed", "NotAllowedError"));
      }
      return Promise.resolve();
    };
  });
}

async function shareCallCount(page: Page) {
  return page.evaluate(() => (window as unknown as { __shareCalls?: unknown[] }).__shareCalls?.length ?? 0);
}

async function waitForSaveReady(page: Page) {
  const save = page.locator("#overlay-save");
  await expect(save).toBeEnabled();
  await expect(save).toHaveText(/^(Save|Lưu)$/);
}

test.describe("Save / Web Share", () => {
  test("prepared Save calls share once without fetching on click", async ({ page }) => {
    await stubWebShare(page);
    await openSession(page, "ready");
    await waitForReady(page);
    await openFirstThumb(page);
    await waitForSaveReady(page);

    const fileUrl = await page.evaluate(() => {
      const img = document.querySelector("#overlay-media img") as HTMLImageElement | null;
      return img?.src ?? "";
    });
    expect(fileUrl).toBeTruthy();

    let fetchesOnClick = 0;
    const onRequest = (url: string) => {
      if (url === fileUrl || url.startsWith(fileUrl.split("?")[0]!)) fetchesOnClick++;
    };
    page.on("request", (req) => onRequest(req.url()));

    await page.locator("#overlay-save").click();
    await expect.poll(() => shareCallCount(page)).toBe(1);
    expect(fetchesOnClick).toBe(0);
  });

  test("NotAllowedError shows tap-again state", async ({ page }) => {
    await stubWebShare(page);
    await openSession(page, "ready");
    await waitForReady(page);
    await openFirstThumb(page);
    await waitForSaveReady(page);

    await page.evaluate(() => {
      (window as unknown as { __shareMock?: { failWithNotAllowed: boolean } }).__shareMock!.failWithNotAllowed =
        true;
    });
    await page.locator("#overlay-save").click();
    await expect(page.locator("#overlay-save")).toHaveText(/Tap Save again|Chạm Lưu lần nữa/);

    await page.locator("#overlay-save").click();
    await expect.poll(() => shareCallCount(page)).toBe(2);
  });

  test("403 refetch during prepare keeps preparing label disabled", async ({ page }) => {
    await stubWebShare(page);
    let assetHits = 0;
    let releaseRetry: (() => void) | undefined;
    const retryBlocked = new Promise<void>((resolve) => {
      releaseRetry = resolve;
    });
    await page.route("**/fixtures/photo-a.jpg", async (route) => {
      assetHits++;
      if (assetHits === 1) {
        await route.fulfill({ status: 403, contentType: "text/plain", body: "" });
        return;
      }
      await retryBlocked;
      await route.continue();
    });
    await openSession(page, "ready");
    await waitForReady(page);
    await openFirstThumb(page);
    const save = page.locator("#overlay-save");
    await expect.poll(() => assetHits).toBeGreaterThanOrEqual(2);
    await expect(save).toBeDisabled();
    await expect(save).not.toHaveText(/^(Save|Lưu)$/);
    await expect(save).toHaveText(/Preparing|Đang chuẩn bị/);
    releaseRetry!();
    await waitForSaveReady(page);
    expect(assetHits).toBeGreaterThanOrEqual(2);
  });

  test("failed fetch shows error message and retry", async ({ page }) => {
    await stubWebShare(page);
    await openSession(page, "ready");
    await waitForReady(page);

    await page.route("**/fixtures/photo-a.jpg", (route) => route.abort("failed"));
    await openFirstThumb(page);
    await expect(page.locator("#overlay-save")).toHaveText(/Try again|Thử lại/, { timeout: 30_000 });
    await expect(page.locator("#overlay-save-msg")).toBeVisible();
    await expect(page.locator("#overlay-save-msg")).toContainText(
      /Could not load|Không tải được/,
    );

    await page.unroute("**/fixtures/photo-a.jpg");
    await page.locator("#overlay-save").click();
    await waitForSaveReady(page);
  });
});