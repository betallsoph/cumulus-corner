import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { photos } from "./helpers/paths";
import {
  consentAndTapSend,
  expectForm,
  expectMessage,
  openToken,
  pickFiles,
  waitReadyCount,
} from "./helpers/upload";

const API = "https://upload.test";
const STORAGE = "https://storage.test";

function openSession() {
  return {
    boothNumber: 2,
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    maxFiles: 3,
    uploaded: 0,
    maxBytes: 15 * 1024 * 1024,
    status: "open" as const,
  };
}

type Harness = { putFailures: number; putMode: "ok" | "fail" };

async function routeApi(page: Page) {
  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const parts = url.pathname.split("/").filter(Boolean);

    if (method === "GET" && parts[0] === "upload-sessions" && parts.length === 2) {
      const token = decodeURIComponent(parts[1]!);
      if (token === "invalid") return route.fulfill({ status: 404, body: "not found" });
      if (token === "expired") {
        return route.fulfill({
          status: 410,
          contentType: "application/json",
          body: JSON.stringify({ status: "expired" }),
        });
      }
      if (token === "closed") {
        return route.fulfill({
          status: 410,
          contentType: "application/json",
          body: JSON.stringify({ status: "closed" }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(openSession()),
      });
    }

    if (method === "POST" && parts[0] === "upload-sessions" && parts[2] === "files" && parts.length === 3) {
      const token = decodeURIComponent(parts[1]!);
      if (token === "toolarge") return route.fulfill({ status: 413, body: "too large" });
      if (token === "toomany") return route.fulfill({ status: 429, body: "too many" });
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          fileId: "file-test",
          uploadUrl: `${STORAGE}/object/file-test`,
          method: "PUT",
          headers: { "content-type": "image/jpeg" },
        }),
      });
    }

    if (method === "POST" && parts[0] === "upload-sessions" && parts[4] === "complete") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    }

    return route.fallback();
  });
}

test.describe("fake PUBLIC_UPLOAD_API with routed backend", () => {
  let harness: Harness;

  test.beforeEach(async ({ page }) => {
    harness = { putFailures: 0, putMode: "ok" };
    await page.addInitScript(() => {
      const w = window as unknown as { __ccPutBodies: ArrayBuffer[] };
      const blobs: ArrayBuffer[] = [];
      w.__ccPutBodies = blobs;
      const origOpen = XMLHttpRequest.prototype.open;
      const origSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, ...args: unknown[]) {
        (this as unknown as { __ccMethod?: string }).__ccMethod = String(args[0]);
        return (origOpen as (...a: unknown[]) => void).apply(this, args);
      };
      XMLHttpRequest.prototype.send = function (this: XMLHttpRequest, ...args: unknown[]) {
        const method = (this as unknown as { __ccMethod?: string }).__ccMethod;
        const body = args[0];
        if (method === "PUT" && body instanceof Blob) {
          void body.arrayBuffer().then((buf) => blobs.push(buf));
        }
        return (origSend as (...a: unknown[]) => void).apply(this, args);
      };
    });
    await routeApi(page);
    await page.route(`${STORAGE}/**`, async (route) => {
      if (route.request().method() !== "PUT") return route.fallback();
      harness.putFailures += 1;
      if (harness.putMode === "fail") return route.abort("failed");
      return route.fulfill({ status: 200, body: "" });
    });
  });

  test("404 invalid session", async ({ page }) => {
    await openToken(page, "invalid");
    await expectMessage(page);
    await expect(page.locator("#msg-title")).toContainText(/không dùng được|doesn.t work/i);
    await expect(page.locator("#mock-note")).toBeHidden();
  });

  test("410 expired and closed screens", async ({ page }) => {
    await openToken(page, "expired");
    await expectMessage(page);
    await expect(page.locator("#msg-title")).toContainText(/hết hạn|expired/i);

    await openToken(page, "closed");
    await expectMessage(page);
    await expect(page.locator("#msg-title")).toContainText(/đã kết thúc|has ended/i);
  });

  test("413 on create shows send error; 429 shows too-many message", async ({ page }) => {
    await openToken(page, "toolarge");
    await expectForm(page);
    await pickFiles(page, photos.a);
    await waitReadyCount(page, 1);
    await consentAndTapSend(page);
    await expect(page.locator("#send-error")).toBeVisible({ timeout: 60_000 });

    await openToken(page, "toomany");
    await expectForm(page);
    await pickFiles(page, photos.a);
    await waitReadyCount(page, 1);
    await consentAndTapSend(page);
    await expect(page.locator("#pick-error")).toContainText(/tối đa 3|up to 3/i, { timeout: 60_000 });
  });

  test("PUT body JPEG 3840px orient6 without EXIF; PUT fails three times then Retry", async ({ page }) => {
    harness.putMode = "ok";
    await page.unroute(`${STORAGE}/**`);
    await page.route(`${STORAGE}/**`, async (route) => {
      if (route.request().method() !== "PUT") return route.fallback();
      return route.fulfill({ status: 200, body: "" });
    });

    await openToken(page, "orient");
    await expectForm(page);
    await pickFiles(page, photos.orient6);
    await waitReadyCount(page, 1);
    await consentAndTapSend(page);
    await expect(page.locator("#view-done")).toBeVisible({ timeout: 60_000 });
    const captured = await page.evaluate(() => {
      const blobs = (window as unknown as { __ccPutBodies: ArrayBuffer[] }).__ccPutBodies;
      return blobs.map((b) => Array.from(new Uint8Array(b)));
    });
    expect(captured.length).toBeGreaterThan(0);
    const body = Buffer.from(captured[0]!);
    expect(body.subarray(0, 2).toString("hex")).toBe("ffd8");
    const meta = await sharp(body).metadata();
    expect(meta.format).toBe("jpeg");
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBe(3840);
    expect(meta.width).toBe(2304);
    expect(meta.height).toBe(3840);
    expect(meta.orientation ?? 1).toBe(1);
    if (meta.exif) {
      expect(meta.exif.toString("latin1")).not.toMatch(/GPS/i);
    }

    harness.putMode = "fail";
    harness.putFailures = 0;
    await page.unroute(`${STORAGE}/**`);
    await page.route(`${STORAGE}/**`, async (route) => {
      if (route.request().method() !== "PUT") return route.fallback();
      harness.putFailures += 1;
      return route.abort("failed");
    });

    await openToken(page, "netfail");
    await expectForm(page);
    await pickFiles(page, photos.a);
    await waitReadyCount(page, 1);
    await consentAndTapSend(page);
    await expect(page.locator("#send-error")).toBeVisible({ timeout: 60_000 });
    expect(harness.putFailures).toBeGreaterThanOrEqual(3);
    await expect(page.locator("#send")).toContainText(/Gửi lại|Send again/i);
  });
});