import { mkdir } from "node:fs/promises";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

export const VALID_PHONE = "0912345678";
export const FIXED_CLOCK = new Date("2025-06-01T10:00:00+07:00");

/** Landscape flow projects (Chromium and WebKit names when configured). */
export function isIpadLandscapeProject(projectName: string): boolean {
  return projectName === "ipad-ngang" || projectName === "ipad-ngang-webkit";
}

export function isIpadPortraitProject(projectName: string): boolean {
  return projectName === "ipad-doc" || projectName === "ipad-doc-webkit";
}

export function isWebKitPlaywrightProject(projectName: string): boolean {
  return projectName.endsWith("-webkit");
}

const IMG_TOUCH_CALLOUT_RULE_RE =
  /(?:^|[,{}\s])(?:img|\.pos-idle__slide)\b[^{]*\{[^}]*-webkit-touch-callout\s*:\s*none/i;

async function fetchAuthorCssText(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const parts: string[] = [];
    for (const el of document.querySelectorAll("style")) {
      parts.push(el.textContent ?? "");
    }
    for (const link of document.querySelectorAll("link[rel='stylesheet'][href]")) {
      const href = link.getAttribute("href");
      if (!href) continue;
      try {
        parts.push(await (await fetch(new URL(href, document.baseURI).href)).text());
      } catch {
        // ignore unreachable sheets
      }
    }
    return parts.join("\n");
  });
}

function authorCssDeclaresImgTouchCalloutNone(cssText: string): boolean {
  return IMG_TOUCH_CALLOUT_RULE_RE.test(cssText);
}

/** Plan §10 on-page kiosk locks: zoom, overscroll, selection, callout, links, relative assets. */
export async function assertKioskPageLocks(page: Page, projectName: string): Promise<void> {
  const isWebKitProject = isWebKitPlaywrightProject(projectName);
  const inputs = await page.locator('input:not([type="hidden"]), textarea').count();
  expect(inputs, "no text inputs or textareas").toBe(0);

  const externalLinks = await page.locator('a[href^="http"]').count();
  expect(externalLinks, "no http(s) links").toBe(0);
  const anyLinks = await page.locator("a[href]").count();
  expect(anyLinks, "no navigable anchor links").toBe(0);

  const locks = await page.evaluate((isWebKitEngine: boolean) => {
    const vp = document.querySelector('meta[name="viewport"]')?.getAttribute("content") ?? "";
    const viewportBlocksZoom = vp.includes("user-scalable=no");

    const gestureTypes = ["gesturestart", "gesturechange", "gestureend"] as const;
    const gestures: Record<(typeof gestureTypes)[number], boolean> = {
      gesturestart: false,
      gesturechange: false,
      gestureend: false,
    };
    if (isWebKitEngine) {
      for (const type of gestureTypes) {
        const event = new Event(type, { bubbles: true, cancelable: true });
        document.dispatchEvent(event);
        gestures[type] = event.defaultPrevented;
      }
    }

    const htmlStyle = getComputedStyle(document.documentElement);
    const bodyStyle = getComputedStyle(document.body);

    const img = document.querySelector("img");
    const imgTouchCallout = img
      ? getComputedStyle(img).getPropertyValue("-webkit-touch-callout")
      : null;

    const badAssetRefs: string[] = [];
    for (const el of document.querySelectorAll(
      "script[src], link[rel='stylesheet'][href], link[rel='modulepreload'][href]",
    )) {
      const ref = el.getAttribute("src") ?? el.getAttribute("href") ?? "";
      if (ref.startsWith("/")) {
        badAssetRefs.push(`${el.tagName.toLowerCase()} ${ref}`);
      }
    }

    return {
      viewportBlocksZoom,
      gestures,
      overscrollHtml: htmlStyle.overscrollBehavior,
      overscrollBody: bodyStyle.overscrollBehavior,
      userSelectHtml: htmlStyle.userSelect,
      userSelectBody: bodyStyle.userSelect,
      webkitUserSelectBody: bodyStyle.getPropertyValue("-webkit-user-select"),
      hasIdleImg: Boolean(img),
      imgTouchCallout,
      badAssetRefs,
    };
  }, isWebKitProject);

  expect(locks.viewportBlocksZoom, "viewport meta user-scalable=no").toBe(true);
  if (isWebKitProject) {
    expect(locks.gestures.gesturestart, "gesturestart defaultPrevented").toBe(true);
    expect(locks.gestures.gesturechange, "gesturechange defaultPrevented").toBe(true);
    expect(locks.gestures.gestureend, "gestureend defaultPrevented").toBe(true);
  }
  expect(locks.overscrollHtml, "html overscroll-behavior: none").toBe("none");
  expect(locks.overscrollBody, "body overscroll-behavior: none").toBe("none");
  expect(locks.userSelectBody, "body user-select: none").toBe("none");
  expect(locks.webkitUserSelectBody.trim(), "body -webkit-user-select: none").toBe("none");
  expect(locks.hasIdleImg, "idle carousel image for touch-callout check").toBe(true);
  const authorCssText = await fetchAuthorCssText(page);
  const imgTouchCalloutRuleDeclared = authorCssDeclaresImgTouchCalloutNone(authorCssText);
  if (isWebKitProject) {
    const computed = locks.imgTouchCallout?.trim() ?? "";
    expect(
      computed === "none" || (computed === "" && imgTouchCalloutRuleDeclared),
      computed === ""
        ? "img -webkit-touch-callout: none (Playwright WebKit may leave computed empty; img rule required in author CSS)"
        : `img -webkit-touch-callout: none (computed=${computed})`,
    ).toBe(true);
  } else {
    expect(
      imgTouchCalloutRuleDeclared,
      "stylesheet img { -webkit-touch-callout: none }",
    ).toBe(true);
  }
  expect(locks.badAssetRefs, "relative script/stylesheet paths in document").toEqual([]);
}

/** Screenshot into test-results/screens by project and language */
export async function shot(
  page: Page,
  projectName: string,
  lang: "vi" | "en",
  fileName: string,
): Promise<void> {
  const dir = path.join("test-results", "screens", projectName, lang);
  await mkdir(dir, { recursive: true });
  await page.screenshot({
    path: path.join(dir, `${fileName}.png`),
    fullPage: true,
  });
}

/**
 * Verify window.__posMock drives this page's mock server (not another instance / panel).
 */
export async function assertMockIsPageApi(page: Page): Promise<void> {
  if (!(await page.evaluate(() => window.__posMock != null))) {
    throw new Error(
      "No window.__posMock — page is not in mock mode. Stop test; do not add another control path.",
    );
  }
  const queueEl = page.locator(".pos-idle__queue");
  await expect(queueEl).toContainText("2 nhóm", { timeout: 5_000 });
  await page.evaluate(() => window.__posMock!.queue(1));
  await advance(page, 300);
  const afterUp = await queueEl.textContent();
  if (!afterUp?.includes("3 nhóm")) {
    throw new Error(
      `__posMock.queue(1) did not change queue on page (saw: "${afterUp ?? ""}"). ` +
        "__posMock may not be bound to this page's server — stop; do not use panel=1 or a second control path.",
    );
  }
  await page.evaluate(() => window.__posMock!.queue(-1));
  await advance(page, 300);
  await expect(queueEl).toContainText("2 nhóm");
}

export async function openPos(
  page: Page,
  demo = "demo",
  extra?: Record<string, string>,
): Promise<void> {
  await page.clock.install({ time: FIXED_CLOCK });
  const qs = new URLSearchParams({ demo, fresh: "1", ...extra });
  await page.goto(`/?${qs.toString()}`);
  await page.locator(".pos-shell").waitFor({ state: "visible", timeout: 30_000 });
  await page.waitForFunction(() => window.__posMock != null, { timeout: 15_000 });
  if (demo === "demo") {
    await assertMockIsPageApi(page);
  }
}

export async function advance(page: Page, ms: number): Promise<void> {
  await page.clock.runFor(ms);
  await page.evaluate(() => window.__posMock?.flushTimers());
}

export async function waitPaymentWaiting(page: Page): Promise<void> {
  await page.locator("#pay-status-line").waitFor({ state: "visible" });
  await expect(page.locator("#pay-status-line")).toContainText(
    /Đang chờ tiền về|Waiting for your payment/,
  );
}

export async function startVi(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Tiếng Việt · Chạm để bắt đầu" }).click();
}

export async function startEn(page: Page): Promise<void> {
  await page.getByRole("button", { name: "English · Touch to start" }).click();
}

export async function toggleLang(page: Page): Promise<void> {
  await page.locator(".pos-btn--lang").click();
}

export async function selectPackageByName(page: Page, pattern: RegExp): Promise<void> {
  await page.locator(".pos-pkg-card").filter({ hasText: pattern }).click();
}

export async function selectPeople(page: Page, n: number): Promise<void> {
  await page.locator(".pos-people__btn", { hasText: new RegExp(`^${n}$`) }).click();
}

export async function tapNext(page: Page): Promise<void> {
  const labels = [/Tiếp tục/, /Continue/];
  for (const re of labels) {
    const b = page.getByRole("button", { name: re });
    if (await b.isVisible().catch(() => false)) {
      await b.click();
      return;
    }
  }
  throw new Error("Continue button not found");
}

export async function enterPhoneDigits(page: Page, digits: string): Promise<void> {
  for (const d of digits) {
    await page.locator(".pos-keypad__key", { hasText: new RegExp(`^${d}$`) }).click();
  }
}

/** Opens the box for an old ticket code and types one. */
export async function enterRepeatCode(page: Page, code: string): Promise<void> {
  await page.locator(".pos-repeat-open").click();
  await enterPhoneDigits(page, code);
}

export async function toggleConsent(page: Page): Promise<void> {
  await page.getByRole("checkbox").click();
}

export async function flowToPaymentBankOff(page: Page): Promise<void> {
  await startVi(page);
  await selectPackageByName(page, /Nhóm Bạn/);
  await selectPeople(page, 2);
  await tapNext(page);
  await page.getByRole("button", { name: /Bỏ qua|Skip/ }).click();
  await page.locator("#pay-status-line").waitFor();
  await expect(page.locator("#pay-status-line")).toContainText(/chỉ nhận tiền mặt|Cash only/i);
}

export async function flowToPaymentNhomBan(
  page: Page,
  opts?: { phone?: string; consent?: boolean; skipZalo?: boolean },
): Promise<void> {
  await startVi(page);
  await selectPackageByName(page, /Nhóm Bạn/);
  await selectPeople(page, 3);
  await tapNext(page);
  if (opts?.skipZalo) {
    await page.getByRole("button", { name: /Bỏ qua|Skip/ }).click();
    await waitPaymentWaiting(page);
    return;
  }
  const phone = opts?.phone ?? VALID_PHONE;
  await enterPhoneDigits(page, phone);
  if (opts?.consent !== false) {
    await toggleConsent(page);
  }
  await tapNext(page);
  await waitPaymentWaiting(page);
}

export async function flowToPaymentHocSinh(page: Page): Promise<void> {
  await startVi(page);
  await selectPackageByName(page, /Học Sinh/);
  await selectPeople(page, 2);
  await tapNext(page);
  await waitPaymentWaiting(page);
}

export async function onIdleScreen(page: Page): Promise<void> {
  await page.locator(".pos-idle").waitFor({ state: "visible" });
}

export async function onDoneScreen(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^Xong$|^Done$/ }).waitFor();
}

/** Reload with demo=slow, keep fake clock (reinstall clock after reload). */
export async function reloadPos(page: Page, demo: string): Promise<void> {
  const nowMs = await page.evaluate(() => Date.now());
  await page.goto(`/?demo=${encodeURIComponent(demo)}`);
  await page.clock.install({ time: new Date(nowMs) });
  await page.locator(".pos-shell").waitFor({ state: "visible" });
  await page.waitForFunction(() => window.__posMock != null, { timeout: 15_000 });
}

export async function expectNoZaloOnDone(page: Page): Promise<void> {
  await expect(page.getByText(/gửi qua Zalo|sent the code.*Zalo/i)).toHaveCount(0);
}

/**
 * One iPad screen: no scroll, primary buttons min 64px, in viewport,
 * mock banner must not cover buttons, single payment status line.
 */
/** Single text line: count line boxes via Range, ignore button min-height/padding. */
export async function assertSingleLine(locator: ReturnType<Page["locator"]>, label: string): Promise<void> {
  const metrics = await locator.first().evaluate((el) => {
    const root = el as HTMLElement;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const t = node.textContent?.replace(/\s+/g, " ").trim() ?? "";
        return t.length > 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const textNodes: Text[] = [];
    let current = walker.nextNode();
    while (current) {
      textNodes.push(current as Text);
      current = walker.nextNode();
    }

    if (textNodes.length === 0) {
      return { lineBoxes: 0, rectCount: 0, tops: [] as number[] };
    }

    const range = document.createRange();
    const first = textNodes[0]!;
    const last = textNodes[textNodes.length - 1]!;
    range.setStart(first, 0);
    range.setEnd(last, last.data.length);

    const rects = range.getClientRects();
    const tops: number[] = [];
    for (let i = 0; i < rects.length; i++) {
      const top = rects[i]!.top;
      if (!tops.some((t) => Math.abs(t - top) < 2)) tops.push(top);
    }

    return { lineBoxes: tops.length, rectCount: rects.length, tops };
  });

  expect(
    metrics.lineBoxes,
    `${label} must be single line (lineBoxes=${metrics.lineBoxes}, rects=${metrics.rectCount}, tops=[${metrics.tops.map((t) => t.toFixed(1)).join(", ")}])`,
  ).toBeLessThanOrEqual(1);
}

export async function assertIdleAndDoneTypography(page: Page): Promise<void> {
  const idleStarts = page.locator(".pos-idle__starts .roomio-button, .pos-idle__starts .roomio-button-white");
  const count = await idleStarts.count();
  for (let i = 0; i < count; i++) {
    await assertSingleLine(idleStarts.nth(i), `idle start button #${i + 1}`);
  }
  const queue = page.locator(".pos-idle__queue");
  if ((await queue.count()) > 0 && (await queue.isVisible())) {
    await assertSingleLine(queue, "idle queue line");
  }
}

export async function assertDoneQueuePinSingleLine(page: Page): Promise<void> {
  const blocks = page.locator(".pos-done-block .pos-display");
  const n = await blocks.count();
  expect(n, "Done screen must show queue number and PIN").toBeGreaterThanOrEqual(2);
  await assertSingleLine(blocks.nth(0), "queue number");
  await assertSingleLine(blocks.nth(1), "PIN");
}

export async function assertKioskLayout(page: Page): Promise<void> {
  const report = await page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scrollWidth = Math.max(doc.scrollWidth, body.scrollWidth);
    const scrollHeight = Math.max(doc.scrollHeight, body.scrollHeight);
    const statusCount = document.querySelectorAll("#pay-status-line").length;
    const banner = document.querySelector(".pos-mock-banner");
    const bannerRect = banner?.getBoundingClientRect() ?? null;
    const problems: string[] = [];

    for (const el of document.querySelectorAll("button")) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) continue;
      const label = (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 48);
      const isLang = el.classList.contains("pos-btn--lang");
      // WebKit places a box on fractions of a pixel, so a 64 px button can measure 63.99.
      const height = Math.round(rect.height * 10) / 10;
      if (el.classList.contains("pos-btn") && !isLang && height < 64) {
        problems.push(`short button ${rect.height.toFixed(1)}px: ${label}`);
      }
      if (rect.left < -1 || rect.top < -1 || rect.right > vw + 1 || rect.bottom > vh + 1) {
        problems.push(
          `button outside viewport (${Math.round(rect.left)},${Math.round(rect.top)},${Math.round(rect.right)},${Math.round(rect.bottom)}): ${label}`,
        );
      }
      if (
        bannerRect &&
        rect.left < bannerRect.right - 1 &&
        rect.right > bannerRect.left + 1 &&
        rect.top < bannerRect.bottom - 1 &&
        rect.bottom > bannerRect.top + 1
      ) {
        problems.push(`banner covers button: ${label}`);
      }
    }

    const fontProblems: string[] = [];
    const kioskRoot = document.querySelector(".pos-shell");
    const isFontExempt = (el: Element) =>
      !!(
        el.closest(".pos-mock-banner") ||
        el.closest(".pos-qr-mock-label") ||
        el.closest(".pos-panel-dock")
      );
    if (kioskRoot) {
      const walker = document.createTreeWalker(kioskRoot, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const t = node.textContent?.replace(/\s+/g, " ").trim() ?? "";
          return t.length > 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        },
      });
      let textNode = walker.nextNode();
      while (textNode) {
        const parent = textNode.parentElement;
        if (parent) {
          if (isFontExempt(parent)) {
            textNode = walker.nextNode();
            continue;
          }
          const style = getComputedStyle(parent);
          if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
            textNode = walker.nextNode();
            continue;
          }
          const rect = parent.getBoundingClientRect();
          if (rect.width < 1 && rect.height < 1) {
            textNode = walker.nextNode();
            continue;
          }
          const fontPx = Number.parseFloat(style.fontSize);
          if (fontPx + 0.5 < 20) {
            const snippet = (textNode.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
            fontProblems.push(`${fontPx.toFixed(1)}px: "${snippet}"`);
          }
        }
        textNode = walker.nextNode();
      }
    }

    return { scrollWidth, scrollHeight, vw, vh, statusCount, problems, fontProblems };
  });

  expect(report.scrollWidth, "no horizontal scroll").toBeLessThanOrEqual(report.vw + 1);
  expect(report.scrollHeight, "no vertical scroll").toBeLessThanOrEqual(report.vh + 1);
  expect(report.statusCount, "at most one payment status line").toBeLessThanOrEqual(1);
  expect(report.problems, report.problems.join("\n")).toEqual([]);
  expect(
    report.fontProblems,
    report.fontProblems.length ? report.fontProblems.join("\n") : "all guest-visible text ≥ 20px",
  ).toEqual([]);

  const clearKey = page.getByRole("button", { name: /^(Xóa hết|Clear)$/ });
  if ((await clearKey.count()) > 0 && (await clearKey.first().isVisible())) {
    await assertSingleLine(clearKey.first(), "keypad Clear button");
  }
}