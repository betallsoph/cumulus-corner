import { expect, type Locator, type Page } from "@playwright/test";

export const LOOK_PARITY_PROPS = [
  "border",
  "boxShadow",
  "borderRadius",
  "fontFamily",
  "backgroundColor",
] as const;

export type LookParitySnapshot = Record<(typeof LOOK_PARITY_PROPS)[number], string>;

/** Canonical white surface for plain `.roomio-card` on the ticket page. */
export const ROOMIO_CARD_WHITE_BG = "rgb(255, 255, 255)";

/** Primary button on the idle ticket screen. */
export const TICKET_PRIMARY_BUTTON_SELECTOR = ".pos-idle__starts .roomio-button";

export const UPLOAD_PRIMARY_SELECTOR = "#send";
export const UPLOAD_CHOOSE_PHOTOS_SELECTOR = "#picker";
/** Live upload shell card (always in DOM; not the demo-only mock note). */
export const UPLOAD_CARD_SELECTOR = "#view-message";

/** Package-screen card without a tier tint class (plain white `roomio-card`). */
export const TICKET_PLAIN_WHITE_ROOMIO_CARD_SELECTOR =
  "button.roomio-card.pos-pkg-card:not(.bg-yellow-100):not(.bg-pink-100):not(.bg-green-100):not(.bg-violet-100):not(.bg-orange-100)";

export async function readLookParity(locator: Locator): Promise<LookParitySnapshot> {
  await locator.waitFor({ state: "attached" });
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

export function assertCardBackgroundWhite(snapshot: LookParitySnapshot, label: string): void {
  expect(snapshot.backgroundColor, `${label} · backgroundColor`).toBe(ROOMIO_CARD_WHITE_BG);
}

/** Vietnamese start → package screen with a visible plain white `.roomio-card`. */
export async function openPosTicketPlainWhiteRoomioCard(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Tiếng Việt · Chạm để bắt đầu" }).click();
  const card = page.locator(TICKET_PLAIN_WHITE_ROOMIO_CARD_SELECTOR).first();
  await card.waitFor({ state: "visible", timeout: 15_000 });
  await card.evaluate((el, whiteBg) => {
    const bg = getComputedStyle(el).backgroundColor;
    if (bg !== whiteBg) {
      throw new Error(`expected plain white roomio card background ${whiteBg}, got ${bg}`);
    }
  }, ROOMIO_CARD_WHITE_BG);
}