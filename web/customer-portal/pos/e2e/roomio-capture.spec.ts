import { mkdir } from "node:fs/promises";
import path from "node:path";
import { test } from "@playwright/test";
import {
  advance,
  onDoneScreen,
  selectPackageByName,
  selectPeople,
  startVi,
  tapNext,
  waitPaymentWaiting,
  isIpadLandscapeProject,
} from "./helpers/pos";

const captureDir =
  process.env.ROOMIO_CAPTURE_DIR ?? path.join("test-results", "roomio-after");
const previewBase = process.env.POS_PREVIEW_URL ?? "http://127.0.0.1:4173";

async function saveShot(page: import("@playwright/test").Page, name: string, suffix: string) {
  const dir = path.resolve(captureDir);
  await mkdir(dir, { recursive: true });
  await page.screenshot({
    path: path.join(dir, `${name}-${suffix}.png`),
    fullPage: false,
  });
}

test.describe("roomio before/after captures", () => {
  test("five screens — idle, package, info, payment, done", async ({ page }, testInfo) => {
    const landscape = isIpadLandscapeProject(testInfo.project.name);
    const suffix = landscape ? "1194x834" : "834x1194";
    await page.setViewportSize(
      landscape ? { width: 1194, height: 834 } : { width: 834, height: 1194 },
    );

    await page.clock.install({ time: new Date("2025-06-01T10:00:00+07:00") });
    await page.goto(`${previewBase}/?demo=demo&fresh=1`);
    await page.locator(".pos-shell").waitFor({ state: "visible", timeout: 30_000 });
    await page.waitForFunction(() => window.__posMock != null, { timeout: 15_000 });
    await saveShot(page, "idle", suffix);

    await startVi(page);
    await selectPackageByName(page, /Nhóm Bạn/);
    await saveShot(page, "package", suffix);

    await selectPeople(page, 2);
    await tapNext(page);
    await page.locator(".pos-consent, .pos-keypad").first().waitFor({ state: "visible" });
    await saveShot(page, "info", suffix);

    await page.getByRole("button", { name: /Bỏ qua|Skip/ }).click();
    await waitPaymentWaiting(page);
    await saveShot(page, "payment", suffix);

    await advance(page, 8_000);
    await onDoneScreen(page);
    await saveShot(page, "done", suffix);
  });
});