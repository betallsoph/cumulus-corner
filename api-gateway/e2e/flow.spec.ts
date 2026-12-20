import { expect, test, devices } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

type StackEnv = {
  posLink: string;
  staffLink: string;
  posDeviceId: string;
  revokedPosLink: string;
};

function stackEnv(): StackEnv {
  const p = path.join(path.dirname(fileURLToPath(import.meta.url)), ".stack-env.json");
  return JSON.parse(readFileSync(p, "utf8")) as StackEnv;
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

test.describe("Gateway end-to-end", () => {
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