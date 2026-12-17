import { expect, type Page } from "@playwright/test";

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
  await expect(page.getByTestId("staff-board-root")).toBeVisible({
    timeout: 60_000,
  });
}

export async function advance(page: Page, ms: number) {
  await page.clock.runFor(ms);
}

export async function assertNoPinInDom(page: Page) {
  const body = await page.locator("body").innerText();
  expect(body).not.toMatch(/\d{3} \d{3}/);
}