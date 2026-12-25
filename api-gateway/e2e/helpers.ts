import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Locator, type Page } from "@playwright/test";
import type { StackEnv } from "./payment.ts";

const agRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fakeBoothBin = path.join(agRoot, "dist", "fake-booth");

export const OPENING_VND = 500_000;
export const EXTRA_PRINT_VND = 15_000;
/** The Student package: a ticket costs the package price, not a price per person. */
export const TICKET_VND = 39_000;
/** The same package at 20% off, in whole thousands. */
export const REPEAT_TICKET_VND = 31_000;
export const CLOSE_SHORT_VND = 20_000;

export function money(vnd: number): string {
  return `${vnd.toLocaleString("vi-VN")}đ`;
}

export function todayHoChiMinh(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

export async function tapMoneyAmount(
  scope: Locator,
  amount: number,
) {
  const keypad = scope.getByTestId("money-keypad");
  await keypad.getByRole("button", { name: "Xóa hết" }).click();
  for (const ch of String(amount)) {
    await keypad.getByRole("button", { name: ch, exact: true }).click();
  }
}

export async function openShiftOnBoard(staff: Page) {
  await staff.getByTestId("shift-open-btn").click();
  const dialog = staff.getByTestId("open-shift-dialog");
  await expect(dialog).toBeVisible();
  // Name and opening amount start empty: staff type who is on duty and the counted drawer.
  await dialog.locator("input").fill("Lan");
  await tapMoneyAmount(dialog, OPENING_VND);
  await staff.getByTestId("open-shift-confirm").click();
  await expect(staff.getByTestId("shift-close-btn")).toBeVisible();
}

export async function buyHocSinhCash(pos: Page) {
  await pos.locator(".pos-idle__starts .roomio-button").first().click();
  await pos.locator(".pos-pkg-card").filter({ hasText: /Học Sinh/ }).click();
  await pos.locator(".pos-people__btn", { hasText: "2" }).click();
  await pos.getByRole("button", { name: "Tiếp tục" }).click();
  const cashBtn = pos.getByRole("button", { name: "Trả tiền mặt ở quầy" });
  await cashBtn.waitFor({ timeout: 20_000 });
  await cashBtn.click();
}

export async function buyHocSinhBank(pos: Page) {
  await pos.locator(".pos-idle__starts .roomio-button").first().click();
  await pos.locator(".pos-pkg-card").filter({ hasText: /Học Sinh/ }).click();
  await pos.locator(".pos-people__btn", { hasText: "2" }).click();
  await pos.getByRole("button", { name: "Tiếp tục" }).click();
  await expect(pos.locator("#pay-status-line")).toContainText(
    /Đang chờ tiền về|Waiting for payment/i,
    { timeout: 20_000 },
  );
}

/** What the ticket page tells the customer to write in the transfer. */
export async function transferNote(pos: Page): Promise<string> {
  return pos.locator(".pos-pay__side .pos-muted", { hasText: "Nội dung chuyển khoản" })
    .locator("+ p")
    .innerText();
}

/** The ticket code on the last screen of the ticket page. */
export async function ticketPin(pos: Page): Promise<string> {
  const text = await pos.locator(".pos-done-blocks").innerText();
  return text.match(/\d{3}\s?\d{3}/)![0].replace(/\s/g, "");
}

/** Runs the fake booth command and returns the server's answer. Throws when the server refuses. */
export function fakeBooth(env: StackEnv, key: string, ...args: string[]): unknown {
  const out = execFileSync(fakeBoothBin, ["-gateway", env.baseUrl, ...args], {
    env: { ...process.env, CUMULUS_BOOTH_DEVICE_KEY: key },
    encoding: "utf8",
    stdio: "pipe",
  });
  return JSON.parse(out);
}
