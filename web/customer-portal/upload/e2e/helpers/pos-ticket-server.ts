import type { Page } from "@playwright/test";
import { TICKET_PRIMARY_BUTTON_SELECTOR } from "./look-parity";

/** POS ticket static server started by playwright.config webServer (port 4325). */
export const POS_TICKET_BASE_URL = "http://127.0.0.1:4325";

/** Secondary (white) button on the idle ticket screen — English start. */
export const TICKET_SECONDARY_BUTTON_SELECTOR = ".pos-idle__starts .roomio-button-white";

const FIXED_CLOCK = new Date("2025-06-01T10:00:00+07:00");

export async function openPosTicketIdle(page: Page): Promise<void> {
  await page.clock.install({ time: FIXED_CLOCK });
  await page.goto(`${POS_TICKET_BASE_URL}/?demo=1&fresh=1`);
  await page.locator(".pos-shell").waitFor({ state: "visible", timeout: 30_000 });
  await page.locator(TICKET_PRIMARY_BUTTON_SELECTOR).first().waitFor({ state: "visible", timeout: 15_000 });
}

export { TICKET_PRIMARY_BUTTON_SELECTOR } from "./look-parity";