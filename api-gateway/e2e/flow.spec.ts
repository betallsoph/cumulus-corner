import { execSync } from "node:child_process";
import { expect, test, devices } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

type StackEnv = {
  posLink: string;
  staffLink: string;
  posDeviceId: string;
  revokedPosLink: string;
  baseUrl: string;
  staffKey: string;
  boothKey: string;
};

function stackEnv(): StackEnv {
  const p = path.join(path.dirname(fileURLToPath(import.meta.url)), ".stack-env.json");
  return JSON.parse(readFileSync(p, "utf8")) as StackEnv;
}

const agRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fakeBoothBin = path.join(agRoot, "dist", "fake-booth");

const OPENING_VND = 500_000;
const EXTRA_PRINT_VND = 15_000;
/** Fake payment server bills package price only (not per person), same as POS contract. */
const TICKET_CASH_VND = 39_000;
const CLOSE_SHORT_VND = 20_000;

function todayHoChiMinh(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

async function tapMoneyAmount(
  scope: import("@playwright/test").Locator,
  amount: number,
) {
  const keypad = scope.getByTestId("money-keypad");
  await keypad.getByRole("button", { name: "Xóa hết" }).click();
  for (const ch of String(amount)) {
    await keypad.getByRole("button", { name: ch, exact: true }).click();
  }
}

async function openShiftOnBoard(staff: import("@playwright/test").Page) {
  await staff.getByTestId("shift-open-btn").click();
  const dialog = staff.getByTestId("open-shift-dialog");
  await expect(dialog).toBeVisible();
  // Name and opening amount start empty: staff type who is on duty and the counted drawer.
  await dialog.locator("input").fill("Lan");
  await tapMoneyAmount(dialog, OPENING_VND);
  await staff.getByTestId("open-shift-confirm").click();
  await expect(staff.getByTestId("shift-close-btn")).toBeVisible();
}

async function buyHocSinhCash(pos: import("@playwright/test").Page) {
  await pos.locator(".pos-idle__starts .roomio-button").first().click();
  await pos.locator(".pos-pkg-card").filter({ hasText: /Học Sinh/ }).click();
  await pos.locator(".pos-people__btn", { hasText: "2" }).click();
  await pos.getByRole("button", { name: "Tiếp tục" }).click();
  const cashBtn = pos.getByRole("button", { name: "Trả tiền mặt ở quầy" });
  await cashBtn.waitFor({ timeout: 20_000 });
  await cashBtn.click();
}

async function buyHocSinhBank(pos: import("@playwright/test").Page) {
  await pos.locator(".pos-idle__starts .roomio-button").first().click();
  await pos.locator(".pos-pkg-card").filter({ hasText: /Học Sinh/ }).click();
  await pos.locator(".pos-people__btn", { hasText: "2" }).click();
  await pos.getByRole("button", { name: "Tiếp tục" }).click();
  await expect(pos.locator("#pay-status-line")).toContainText(
    /Đang chờ tiền về|Waiting for payment/i,
    { timeout: 20_000 },
  );
}

function createBoothAddonCash(env: StackEnv): { id: string } {
  const out = execSync(`"${fakeBoothBin}" -gateway "${env.baseUrl}" -prints 1 -pay cash`, {
    env: { ...process.env, CUMULUS_BOOTH_DEVICE_KEY: env.boothKey },
    encoding: "utf8",
  });
  return JSON.parse(out) as { id: string };
}

async function expectDeviceRouteBlocked(
  baseUrl: string,
  key: string,
  apiPath: string,
) {
  const res = await fetch(baseUrl + apiPath, {
    headers: { authorization: `Device ${key}` },
  });
  expect(res.status).toBe(403);
}

test.describe("Gateway end-to-end", () => {
  test("device keys cannot call the wrong API prefix", async () => {
    const env = stackEnv();
    await expectDeviceRouteBlocked(env.baseUrl, env.boothKey, "/api/payment/staff/shift");
    await expectDeviceRouteBlocked(env.baseUrl, env.boothKey, "/api/payment/pos/status");
    await expectDeviceRouteBlocked(env.baseUrl, env.staffKey, "/api/payment/booth/catalog");
  });

  test("shift, booth add-on, cash ticket, and reconciliation alert", async ({ browser }) => {
    const env = stackEnv();
    const staffContext = await browser.newContext({
      viewport: { width: 2560, height: 1440 },
    });
    const posContext = await browser.newContext({
      ...devices["iPad Pro 11 landscape"],
    });
    const staff = await staffContext.newPage();
    const pos = await posContext.newPage();

    await staff.goto(env.staffLink);
    await expect(staff.getByTestId("staff-board-root")).toBeVisible();
    await expect(staff).not.toHaveURL(/[?&]key=/);

    await openShiftOnBoard(staff);

    const addon = createBoothAddonCash(env);
    const addonCard = staff.getByTestId(`needs-addon-${addon.id}`);
    await expect(addonCard).toBeVisible({ timeout: 30_000 });
    await addonCard.getByRole("button", { name: "Đã thu" }).click();
    await staff.getByRole("dialog").getByRole("button", { name: "Xác nhận" }).click();
    await expect(addonCard).toHaveCount(0, { timeout: 30_000 });

    await pos.goto(env.posLink);
    await expect(pos.locator(".pos-idle")).toBeVisible();
    await buyHocSinhCash(pos);
    await expect(pos.getByText("Mời bạn ra quầy trả tiền mặt")).toBeVisible();
    const codeText = await pos.locator(".pos-code").innerText();
    const code = codeText.replace(/\s/g, "");

    const ticketCard = staff.locator(`[data-testid="needs-card-${code}"]`);
    await expect(ticketCard).toBeVisible({ timeout: 30_000 });
    await ticketCard.getByRole("button", { name: "Đã thu" }).click();
    await staff.getByRole("dialog").getByRole("button", { name: "Xác nhận" }).click();
    await expect(staff.getByTestId("handover-pin")).toBeVisible();
    await staff.getByRole("button", { name: "Đã đưa khách" }).click();

    const expectedClose =
      OPENING_VND + EXTRA_PRINT_VND + TICKET_CASH_VND;
    const countedClose = expectedClose - CLOSE_SHORT_VND;

    await staff.getByTestId("shift-close-btn").click();
    await expect(staff.getByTestId("close-shift-dialog")).toBeVisible();
    await expect(staff.getByTestId("close-shift-entries").locator("li")).toHaveCount(2);
    const closeDlg = staff.getByTestId("close-shift-dialog");
    await tapMoneyAmount(closeDlg, countedClose);
    await closeDlg.getByTestId("close-shift-confirm").click();
    await expect(staff.getByTestId("close-shift-result")).toBeVisible();
    await closeDlg.getByRole("button", { name: "Xác nhận" }).click();

    await expect(staff.getByTestId("alert-banner")).toBeVisible();
    await expect(staff.getByTestId("alert-banner")).toContainText("Lan");
    await expect(staff.getByTestId("alert-banner")).toContainText("20.000đ");
    await expect(staff.getByTestId("alert-banner")).toContainText("chủ tiệm");

    const day = todayHoChiMinh();
    const alertsRes = await fetch(`${env.baseUrl}/api/payment/staff/alerts?day=${day}`, {
      headers: { authorization: `Device ${env.staffKey}` },
    });
    expect(alertsRes.status).toBe(200);
    const alertsBody = (await alertsRes.json()) as {
      alerts: { type: string; recipients: string[]; differenceVnd: number }[];
    };
    const closeAlert = alertsBody.alerts.find((a) => a.type === "close");
    expect(closeAlert).toBeDefined();
    expect(closeAlert!.differenceVnd).toBe(-CLOSE_SHORT_VND);
    expect(closeAlert!.recipients).toContain("Area Manager (sample)");
    expect(closeAlert!.recipients).toContain("Shop Owner (sample)");

    await staffContext.close();
    await posContext.close();
  });

  test("ticket page, staff board, device keys and flows", async ({ browser }) => {
    const env = stackEnv();
    const posContext = await browser.newContext({
      ...devices["iPad Pro 11 landscape"],
    });
    const staffContext = await browser.newContext({
      viewport: { width: 2560, height: 1440 },
    });
    const pos = await posContext.newPage();
    const staff = await staffContext.newPage();

    await pos.goto(env.posLink);
    await expect(pos.locator(".pos-idle")).toBeVisible();
    await expect(pos).not.toHaveURL(/[?&]key=/);

    await staff.goto(env.staffLink);
    await expect(staff.getByTestId("staff-board-root")).toBeVisible();
    await expect(staff).not.toHaveURL(/[?&]key=/);

    await openShiftOnBoard(staff);

    await buyHocSinhCash(pos);
    await expect(pos.getByText("Mời bạn ra quầy trả tiền mặt")).toBeVisible();
    const codeText = await pos.locator(".pos-code").innerText();
    const code = codeText.replace(/\s/g, "");

    await staff.reload();
    await expect(staff.getByTestId("staff-board-root")).toBeVisible();

    const cashCard = staff.locator(`[data-testid="needs-card-${code}"]`);
    await expect(cashCard).toBeVisible({ timeout: 30_000 });
    await cashCard.getByRole("button", { name: "Đã thu" }).click();
    await staff.getByRole("dialog").getByRole("button", { name: "Xác nhận" }).click();
    await expect(staff.getByTestId("handover-pin")).toBeVisible();
    await staff.getByRole("button", { name: "Đã đưa khách" }).click();
    // Recovery load: POS should also get `order` SSE here; reload matches contract §8.5 polling fallback.
    await pos.reload();
    await expect(pos.locator(".pos-done-blocks")).toBeVisible({ timeout: 30_000 });

    const posBank = await (await browser.newContext({ ...devices["iPad Pro 11 landscape"] })).newPage();
    await posBank.goto(env.posLink);
    await expect(posBank.locator(".pos-idle")).toBeVisible();
    await buyHocSinhBank(posBank);
    await expect(posBank.locator(".pos-pay__qr")).toBeVisible({ timeout: 15_000 });
    await posBank.waitForTimeout(9_000);
    await expect(posBank.getByRole("button", { name: /^Xong$/ })).toBeVisible({ timeout: 30_000 });
    const paidRow = staff.locator("[data-testid^=order-row-]").filter({ hasText: "Đã trả" });
    await expect(paidRow.first()).toBeVisible({ timeout: 30_000 });

    const deviceCard = staff.getByTestId(`device-${env.posDeviceId}`);
    await expect(deviceCard).toBeVisible({ timeout: 30_000 });
    const resetBtn = deviceCard.getByRole("button", { name: "Đưa iPad về màn chờ" });
    await expect(resetBtn).toBeEnabled();
    await resetBtn.click();
    await expect(staff.getByRole("dialog")).toContainText("màn chờ", { timeout: 15_000 });
    await staff.getByRole("dialog").getByRole("button", { name: "Xác nhận" }).click();
    await expect(posBank.locator(".pos-idle")).toBeVisible({ timeout: 30_000 });

    const revoked = await browser.newContext({ ...devices["iPad Pro 11 landscape"] });
    const bad = await revoked.newPage();
    await bad.goto(env.revokedPosLink);
    await expect(bad.getByText(/chưa được cấp quyền/i)).toBeVisible({ timeout: 30_000 });

    await posContext.close();
    await staffContext.close();
    await revoked.close();
  });
});