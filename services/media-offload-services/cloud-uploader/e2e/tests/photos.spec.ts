import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test as base, type Page } from "@playwright/test";
import { newCode } from "../../test/helpers.ts";
import { startStack, until, visitFiles, type Stack } from "../stack.ts";

const test = base.extend<{}, { stack: Stack }>({
  stack: [
    async ({}, use) => {
      const stack = await startStack();
      await use(stack);
      await stack.stop();
    },
    { scope: "worker", timeout: 240_000 },
  ],
});

const open = (page: Page, stack: Stack, code: string) => page.goto(`${stack.pageOrigin}/s/${code}`);
const thumbs = (page: Page, grid: string) => page.locator(`${grid} img`);
/** True once the browser really has drawn every picture, not only listed it. */
const allDrawn = (page: Page, grid: string) => () =>
  thumbs(page, grid).evaluateAll((all) => all.length > 0 && all.every((i) => (i as HTMLImageElement).naturalWidth > 0));
/** Addresses in storage the browser asked for, like "thumb/photo-1.jpg.jpg". */
function askedFor(page: Page): string[] {
  const asked: string[] = [];
  page.on("request", (r) => {
    const at = /\/photos\/visits\/[^/]+\/([^?]+)/.exec(r.url());
    if (at) asked.push(at[1]!);
  });
  return asked;
}
/** Without a share sheet the page saves files as normal downloads. */
const noShareSheet = (page: Page) =>
  page.addInitScript(() => Object.defineProperty(navigator, "canShare", { configurable: true, value: () => false }));

test("a customer scans the print at once, waits, and takes the photos home", async ({ page, stack }) => {
  await noShareSheet(page);
  const files = await visitFiles();
  const code = newCode();
  await stack.uploader.announce(code);
  await until("the cloud knows the visit", async () => (await fetch(`${stack.worker.base}/download/download-sessions/${code}`)).ok);
  const response = await open(page, stack, code);
  expect(response!.headers()["x-robots-tag"]).toBe("noindex");
  await expect(page.locator("#view-processing")).toBeVisible();

  await stack.uploader.send(code, files);
  // Nobody touches the phone: the page asks again by itself.
  await expect(page.locator("#view-ready")).toBeVisible();
  await expect(thumbs(page, "#grid")).toHaveCount(5);
  await expect.poll(allDrawn(page, "#grid")).toBe(true);
  await expect(page.locator("#ready-shot")).toContainText("25/12/2026");

  await page.locator("#grid .thumb-btn").nth(1).click();
  await expect(page.locator("#overlay-save")).toHaveText(/^(Lưu|Save)$/);
  const saving = page.waitForEvent("download");
  await page.locator("#overlay-save").click();
  const photo = await saving;
  expect(photo.suggestedFilename()).toBe("photo-1.jpg");
  expect(readFileSync(await photo.path())).toEqual(files["photo-1.jpg"]);
  await page.locator("#overlay-close").click();

  await page.locator("#grid .thumb-btn").nth(4).click();
  await expect(page.locator("#overlay-media video")).toHaveAttribute("src", /original\/video-1\.mp4\?/);
  await page.locator("#overlay-close").click();

  const loading = page.waitForEvent("download");
  await page.locator("#download-all").click();
  const zip = await loading;
  expect(zip.suggestedFilename()).toBe("cumulus-corner-2026-12-25.zip");
  const zipPath = await zip.path();
  for (const [name, body] of Object.entries(files)) {
    expect(execFileSync("unzip", ["-p", zipPath, name], { maxBuffer: 1e8 })).toEqual(body);
  }
});

test("a package without a digital copy shows watermarked previews until it is bought at the shop", async ({ page, stack }) => {
  const asked = askedFor(page);
  const code = newCode();
  await stack.uploader.announce(code, { digitalIncluded: false });
  await stack.uploader.send(code, await visitFiles());
  await stack.uploader.uploaded(code);
  await open(page, stack, code);
  await expect(page.locator("#view-locked")).toBeVisible();
  await expect(thumbs(page, "#grid-locked")).toHaveCount(5);
  await expect.poll(allDrawn(page, "#grid-locked")).toBe(true);
  await expect(page.locator("#locked-banner")).toContainText(/ở quầy|at the counter/);
  await expect(page.locator("#unlock-btn")).toBeHidden();
  await page.locator("#grid-locked .thumb-btn").nth(4).click();
  await expect(page.locator("#overlay-media img")).toBeVisible();
  await expect(page.locator("#overlay-save")).toBeHidden();
  await page.locator("#overlay-close").click();
  expect(asked.length).toBeGreaterThan(0);
  expect(asked.filter((a) => !a.startsWith("preview/"))).toEqual([]);
  expect((await fetch(`${stack.worker.base}/download/download-sessions/${code}/unlock`, { method: "POST" })).status).toBe(503);

  await stack.uploader.announce(code, { digitalIncluded: true });
  await expect(async () => {
    await page.reload();
    await expect(page.locator("#view-ready")).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await expect.poll(allDrawn(page, "#grid")).toBe(true);
  await expect(page.locator("#download-all")).toBeVisible();
});

test("the line breaks in the middle of a photo", async ({ page, stack }) => {
  const files = await visitFiles();
  const before = stack.s3.uploads.length;
  expect(files["photo-1.jpg"]!.length).toBeGreaterThan(400_000);
  stack.s3.cutOnce = { file: "original/photo-1.jpg", after: 200_000 };
  const code = newCode();
  await stack.uploader.announce(code);
  await stack.uploader.send(code, files);
  await stack.uploader.uploaded(code);
  expect(stack.s3.cutOnce).toBeNull();
  expect(stack.uploader.log).toContain("an upload broke off");
  expect(stack.s3.uploads.length - before).toBe(16);
  await open(page, stack, code);
  await expect(page.locator("#view-ready")).toBeVisible();
  await expect.poll(allDrawn(page, "#grid")).toBe(true);
});

test("the power goes out in the shop while photos are on their way", async ({ page, stack }) => {
  const before = stack.s3.uploads.length;
  stack.s3.delayMs = 300;
  const code = newCode();
  await stack.uploader.announce(code);
  await stack.uploader.send(code, await visitFiles());
  await until("a few files are up", () => stack.s3.uploads.length - before >= 3);
  await stack.uploader.kill("SIGKILL");
  await open(page, stack, code);
  await expect(page.locator("#view-processing")).toBeVisible();
  stack.s3.delayMs = 0;
  await stack.uploader.start();
  await stack.uploader.uploaded(code);
  // The file that was under way when the power went out may have arrived and still count only once.
  const sent = stack.s3.uploads.slice(before);
  expect(new Set(sent).size).toBe(16);
  expect(sent.length).toBeLessThanOrEqual(17);
  await expect(page.locator("#view-ready")).toBeVisible();
});

test("a link that has ended, and one that never was", async ({ page, stack }) => {
  const code = newCode();
  await stack.uploader.announce(code);
  await stack.uploader.send(code, await visitFiles());
  await stack.uploader.uploaded(code);
  const [visit] = await stack.cloudDb.sql<{ id: string }>("SELECT id FROM media.visits ORDER BY created_at DESC LIMIT 1");
  const kept = () => [...stack.s3.objects.keys()].filter((k) => k.includes(visit!.id)).length;
  expect(kept()).toBe(16);
  await stack.cloudDb.sql("UPDATE media.visits SET expires_at = now() - interval '1 minute' WHERE id = $1", [visit!.id]);
  await open(page, stack, code);
  await expect(page.locator("#view-expired")).toBeVisible();
  expect((await fetch(`${stack.worker.base}/cdn-cgi/local/scheduled`)).status).toBe(200);
  expect(kept()).toBe(0);
  expect(stack.s3.objects.size).toBeGreaterThan(0);

  await open(page, stack, newCode());
  await expect(page.locator("#view-not-found")).toBeVisible();
  await expect(page.locator("#view-not-found")).toContainText(/vài phút|a few minutes/);

  expect(stack.uploader.log).not.toContain(code);
});
