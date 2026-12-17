import { expect, type Page } from "@playwright/test";
import { copy } from "../../src/copy.ts";
import { pollWhileDisconnectedSec } from "../../src/config.ts";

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
  await expect(
    page.getByTestId("staff-board-root").or(page.getByTestId("unauthorized-overlay")),
  ).toBeVisible({ timeout: 60_000 });
}

export async function advance(page: Page, ms: number) {
  await page.clock.runFor(ms);
}

export async function assertNoPinInDom(page: Page) {
  const body = await page.locator("body").innerText();
  expect(body).not.toMatch(/\d{3} \d{3}/);
}

export async function panelAddPaidOrder(page: Page) {
  await page.getByTestId("mock-panel").getByRole("button", { name: "Thêm đơn đã trả" }).click();
}

export async function panelAddCashOrder(page: Page) {
  await page.getByTestId("mock-panel").getByRole("button", { name: "Thêm đơn tiền mặt" }).click();
}

export async function confirmDialog(page: Page, note?: string) {
  if (note != null) {
    await page.getByRole("dialog").locator("textarea").fill(note);
  }
  await page.getByRole("dialog").getByRole("button", { name: copy.dialogConfirm }).click();
}

export { copy, pollWhileDisconnectedSec };