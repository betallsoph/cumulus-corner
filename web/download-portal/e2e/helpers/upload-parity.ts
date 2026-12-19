import { expect, type Page } from "@playwright/test";
import { expectView, waitForReady } from "./download";

const UPLOAD_BASE = "http://127.0.0.1:4321";

type ControlMetrics = {
  bodyFont: number;
  primaryMinHeight: number;
  langHeight: number;
  langFont: number;
  footFont: number;
  headingFont: number;
};

type PaymentCopyMetrics = {
  minCopyFont: number;
  minCopyHeight: number;
};

async function measureUploadReference(page: Page): Promise<ControlMetrics> {
  await page.goto(`${UPLOAD_BASE}/?t=demo`);
  await expect(page.locator("#view-loading")).toBeHidden({ timeout: 30_000 });
  await expect(page.locator("#view-form")).toBeVisible();

  return page.evaluate(() => {
    const style = (el: Element) => getComputedStyle(el);
    const boxH = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().height;
    const send = document.querySelector("#send")!;
    const lang = document.querySelector("#lang")!;
    return {
      bodyFont: Number.parseFloat(style(document.body).fontSize),
      primaryMinHeight: Math.max(boxH("#send"), Number.parseFloat(style(send).minHeight)),
      langHeight: boxH("#lang"),
      langFont: Number.parseFloat(style(lang).fontSize),
      footFont: Number.parseFloat(style(document.querySelector(".foot")!).fontSize),
      headingFont: Number.parseFloat(style(document.querySelector("#intro")!).fontSize),
    };
  });
}

async function measureDownloadReady(page: Page): Promise<ControlMetrics> {
  return page.evaluate(() => {
    const style = (el: Element) => getComputedStyle(el);
    const boxH = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().height;
    const primary = document.querySelector("#download-all")!;
    const lang = document.querySelector("#lang")!;
    const heading = document.querySelector(".meta");
    return {
      bodyFont: Number.parseFloat(style(document.body).fontSize),
      primaryMinHeight: Math.max(boxH("#download-all"), Number.parseFloat(style(primary).minHeight)),
      langHeight: boxH("#lang"),
      langFont: Number.parseFloat(style(lang).fontSize),
      footFont: Number.parseFloat(style(document.querySelector(".foot")!).fontSize),
      headingFont: heading ? Number.parseFloat(style(heading).fontSize) : Number.parseFloat(style(document.body).fontSize),
    };
  });
}

async function measurePaymentCopyButtons(page: Page): Promise<PaymentCopyMetrics> {
  return page.evaluate(() => {
    const style = (el: Element) => getComputedStyle(el);
    const buttons = [...document.querySelectorAll<HTMLButtonElement>(".copy-btn")];
    if (buttons.length === 0) throw new Error("no payment copy buttons");
    const fonts = buttons.map((b) => Number.parseFloat(style(b).fontSize));
    const heights = buttons.map((b) => b.getBoundingClientRect().height);
    return {
      minCopyFont: Math.min(...fonts),
      minCopyHeight: Math.min(...heights),
    };
  });
}

function assertReadyMetrics(download: ControlMetrics, upload: ControlMetrics) {
  expect(download.bodyFont + 0.01).toBeGreaterThanOrEqual(upload.bodyFont);
  expect(download.primaryMinHeight + 0.5).toBeGreaterThanOrEqual(upload.primaryMinHeight);
  expect(download.langHeight + 0.5).toBeGreaterThanOrEqual(upload.langHeight);
  expect(download.langFont + 0.01).toBeGreaterThanOrEqual(upload.langFont);
  expect(download.footFont + 0.01).toBeGreaterThanOrEqual(upload.footFont);
  expect(download.headingFont + 0.01).toBeGreaterThanOrEqual(upload.headingFont);
}

export async function assertTypographyAtLeastUploadPage(page: Page, code = "ready") {
  const upload = await measureUploadReference(page);
  await page.goto(`/s/${encodeURIComponent(code)}`);
  await waitForReady(page);
  const ready = await measureDownloadReady(page);
  assertReadyMetrics(ready, upload);

  await page.goto("/s/locked");
  await expectView(page, "#view-locked");
  await page.locator("#unlock-btn").click();
  await expect(page.locator("#payment-sheet")).toBeVisible();
  const copy = await measurePaymentCopyButtons(page);
  expect(copy.minCopyFont + 0.01).toBeGreaterThanOrEqual(upload.langFont);
  expect(copy.minCopyHeight + 0.5).toBeGreaterThanOrEqual(upload.langHeight);
}