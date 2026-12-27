import { expect, type Locator, type Page } from "@playwright/test";
import { copy } from "../../src/copy.ts";
import {
  mockHubDownDurationMs,
  mockHubUpBeforeMs,
  pollWhileDisconnectedSec,
} from "../../src/config.ts";

export const FIXED_CLOCK = new Date("2025-06-01T10:00:00+07:00");

export async function openBoard(
  page: Page,
  demo: string,
  opts: { panel?: boolean } = {},
) {
  await page.clock.install({ time: FIXED_CLOCK });
  const q = new URLSearchParams({ demo });
  if (opts.panel) q.set("panel", "1");
  await page.goto(`/?${q.toString()}`);
  await expect(page.getByTestId("staff-board-root")).toBeVisible();
}

export async function advance(page: Page, ms: number) {
  await page.clock.runFor(ms);
}

export async function assertNoPinInDom(page: Page) {
  const body = await page.locator("body").innerText();
  expect(body.replace(/\s/g, "")).not.toMatch(/\b\d{6}\b/);
  expect(body).not.toMatch(/\d{3} \d{3}/);
  await assertNoPinInStorage(page);
}

export async function assertNoPinInStorage(page: Page) {
  const blob = await page.evaluate(() => {
    const parts: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      parts.push(localStorage.getItem(localStorage.key(i)!) ?? "");
    }
    for (let i = 0; i < sessionStorage.length; i++) {
      parts.push(sessionStorage.getItem(sessionStorage.key(i)!) ?? "");
    }
    return parts.join("\n");
  });
  expect(blob).not.toMatch(/\b\d{6}\b/);
}

export async function panelAddPaidOrder(page: Page) {
  await page.getByTestId("mock-panel").getByRole("button", { name: "Thêm đơn đã trả" }).click();
}

export async function panelAddCashOrder(page: Page) {
  await page.getByTestId("mock-panel").getByRole("button", { name: "Thêm đơn tiền mặt" }).click();
}

/** A customer in booth 1 orders one more print and comes to the counter. */
export async function panelAddAddonPrint(page: Page) {
  await page
    .getByTestId("mock-panel")
    .getByRole("button", { name: "Khách mua in thêm" })
    .click();
}

/** Types whole-VND digits on the money keypad inside `scope`. */
export async function typeMoney(scope: Locator, digits: string) {
  for (const ch of digits) {
    await scope.getByTestId("money-keypad").getByRole("button", { name: ch, exact: true }).click();
  }
}

export async function openShiftForTest(
  page: Page,
  opts: { name?: string; openingVnd?: number } = {},
) {
  const name = opts.name ?? "Lan";
  const opening = opts.openingVnd ?? 500_000;
  await page.getByTestId("shift-open-btn").click();
  const dialog = page.getByTestId("open-shift-dialog");
  await expect(dialog).toBeVisible();
  await dialog.locator("input").fill(name);
  // The amount starts empty: staff count the drawer and type it in.
  await expect(dialog.getByTestId("open-shift-confirm")).toBeDisabled();
  await typeMoney(dialog, String(opening));
  await dialog.getByTestId("open-shift-confirm").click();
  await expect(page.getByTestId("shift-close-btn")).toBeVisible();
}

export async function confirmDialog(page: Page, note?: string) {
  if (note != null) {
    await page.getByRole("dialog").locator("textarea").fill(note);
  }
  await page.getByRole("dialog").getByRole("button", { name: copy.dialogConfirm }).click();
}

export { copy, mockHubDownDurationMs, mockHubUpBeforeMs, pollWhileDisconnectedSec };