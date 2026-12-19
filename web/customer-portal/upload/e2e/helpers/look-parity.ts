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

export const TICKET_SECONDARY_BUTTON_SELECTOR = ".pos-idle__starts .roomio-button-white";

export const UPLOAD_PRIMARY_SELECTOR = "#send";
export const UPLOAD_CHOOSE_PHOTOS_SELECTOR = "#picker";
export const UPLOAD_CARD_SELECTOR = "#mock-note";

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

export async function findWhiteRoomioCardIndex(page: Page): Promise<number> {
  return page.evaluate((whiteBg) => {
    const cards = [...document.querySelectorAll(".roomio-card")];
    const index = cards.findIndex((el) => getComputedStyle(el).backgroundColor === whiteBg);
    if (index < 0) {
      throw new Error(`no white .roomio-card on ticket page build (expected background ${whiteBg})`);
    }
    return index;
  }, ROOMIO_CARD_WHITE_BG);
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