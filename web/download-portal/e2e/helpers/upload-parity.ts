import { expect, type Page } from "@playwright/test";
import { waitForReady } from "./download";

const UPLOAD_BASE = "http://127.0.0.1:4321";

type ControlMetrics = {
  bodyFont: number;
  primaryMinHeight: number;
  langHeight: number;
  footFont: number;
  headingFont: number;
};

async function measureUploadReference(page: Page): Promise<ControlMetrics> {
  await page.goto(`${UPLOAD_BASE}/?t=demo`);
  await expect(page.locator("#view-loading")).toBeHidden({ timeout: 30_000 });
  await expect(page.locator("#view-form")).toBeVisible();

  return page.evaluate(() => {
    const style = (el: Element) => getComputedStyle(el);
    const boxH = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().height;
    const send = document.querySelector("#send")!;
    return {
      bodyFont: Number.parseFloat(style(document.body).fontSize),
      primaryMinHeight: Math.max(boxH("#send"), Number.parseFloat(style(send).minHeight)),
      langHeight: boxH("#lang"),
      footFont: Number.parseFloat(style(document.querySelector(".foot")!).fontSize),
      headingFont: Number.parseFloat(style(document.querySelector("#intro")!).fontSize),
    };
  });
}

async function measureDownload(page: Page): Promise<ControlMetrics> {
  return page.evaluate(() => {
    const style = (el: Element) => getComputedStyle(el);
    const boxH = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().height;
    const primary = document.querySelector("#download-all")!;
    const heading = document.querySelector(".meta");
    return {
      bodyFont: Number.parseFloat(style(document.body).fontSize),
      primaryMinHeight: Math.max(boxH("#download-all"), Number.parseFloat(style(primary).minHeight)),
      langHeight: boxH("#lang"),
      footFont: Number.parseFloat(style(document.querySelector(".foot")!).fontSize),
      headingFont: heading ? Number.parseFloat(style(heading).fontSize) : Number.parseFloat(style(document.body).fontSize),
    };
  });
}

export async function assertTypographyAtLeastUploadPage(page: Page, code = "ready") {
  const upload = await measureUploadReference(page);
  await page.goto(`/s/${encodeURIComponent(code)}`);
  await waitForReady(page);
  const download = await measureDownload(page);

  expect(download.bodyFont + 0.01).toBeGreaterThanOrEqual(upload.bodyFont);
  expect(download.primaryMinHeight + 0.5).toBeGreaterThanOrEqual(upload.primaryMinHeight);
  expect(download.langHeight + 0.5).toBeGreaterThanOrEqual(upload.langHeight);
  expect(download.footFont + 0.01).toBeGreaterThanOrEqual(upload.footFont);
  expect(download.headingFont + 0.01).toBeGreaterThanOrEqual(upload.headingFont);
}