import { expect, type Locator, type Page } from "@playwright/test";

export const LOOK_PARITY_PROPS = [
  "border",
  "boxShadow",
  "borderRadius",
  "fontFamily",
  "backgroundColor",
] as const;

export const LOOK_CARD_CHROME_PROPS = [
  "border",
  "boxShadow",
  "borderRadius",
  "fontFamily",
] as const;

export type LookParitySnapshot = Record<(typeof LOOK_PARITY_PROPS)[number], string>;

/** Phone `.roomio-card` surfaces must be plain white. */
export const ROOMIO_CARD_WHITE_BG = "rgb(255, 255, 255)";

/** Primary button on the idle ticket screen. */
export const TICKET_PRIMARY_BUTTON_SELECTOR = ".pos-idle__starts .roomio-button";

/** Visible `.roomio-card` on the package screen (shape reference for card chrome only). */
export const TICKET_CARD_REFERENCE_SELECTOR = "button.roomio-card.pos-pkg-card";

export const UPLOAD_PRIMARY_SELECTOR = "#send";
export const UPLOAD_CHOOSE_PHOTOS_SELECTOR = "#picker";

/**
 * Upload shell cards that stay on screen once shown (not #mock-note).
 * Do not sample #view-loading: it is only visible for a moment while the
 * session loads, so a wait for it can start after it is already hidden.
 */
export const UPLOAD_CARD_MESSAGE_SELECTOR = "#view-message";
export const UPLOAD_CARD_DONE_SELECTOR = "#view-done";

export async function readLookParity(locator: Locator): Promise<LookParitySnapshot> {
  await locator.waitFor({ state: "visible" });
  return locator.evaluate((el) => {
    const cs = getComputedStyle(el as HTMLElement);
    return {
      border: cs.border,
      boxShadow: cs.boxShadow,
      borderRadius: cs.borderRadius,
      fontFamily: cs.fontFamily,
      backgroundColor: cs.backgroundColor,
    };
  });
}

export async function assertUploadMatchesTicket(
  ticketLocator: Locator,
  uploadLocator: Locator,
  label: string,
): Promise<void> {
  const [ticket, upload] = await Promise.all([
    readLookParity(ticketLocator),
    readLookParity(uploadLocator),
  ]);
  const mismatches: string[] = [];
  for (const prop of LOOK_PARITY_PROPS) {
    const a = upload[prop] ?? "";
    const b = ticket[prop] ?? "";
    if (a !== b) {
      mismatches.push(`${label} · ${prop}: upload=${a} · ticket=${b}`);
    }
  }
  expect(mismatches, mismatches.join("\n")).toEqual([]);
}

export async function assertUploadCardChromeMatchesTicket(
  ticketLocator: Locator,
  uploadLocator: Locator,
  label: string,
): Promise<void> {
  const [ticket, upload] = await Promise.all([
    readLookParity(ticketLocator),
    readLookParity(uploadLocator),
  ]);
  const mismatches: string[] = [];
  for (const prop of LOOK_CARD_CHROME_PROPS) {
    const a = upload[prop] ?? "";
    const b = ticket[prop] ?? "";
    if (a !== b) {
      mismatches.push(`${label} · ${prop}: upload=${a} · ticket=${b}`);
    }
  }
  expect(mismatches, mismatches.join("\n")).toEqual([]);
}

export function assertCardBackgroundWhite(snapshot: LookParitySnapshot, label: string): void {
  expect(snapshot.backgroundColor, `${label} · backgroundColor`).toBe(ROOMIO_CARD_WHITE_BG);
}

/** Vietnamese start → package screen with a visible ticket `.roomio-card`. */
export async function openPosTicketPackageRoomioCard(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Tiếng Việt · Chạm để bắt đầu" }).click();
  await page.locator(TICKET_CARD_REFERENCE_SELECTOR).first().waitFor({ state: "visible", timeout: 15_000 });
}