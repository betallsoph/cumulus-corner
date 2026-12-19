import { test } from "@playwright/test";
import { openSession, waitForReady } from "./helpers/download";
import {
  assertCardBackgroundWhite,
  assertLookParity,
  DOWNLOAD_CARD_SELECTOR,
  DOWNLOAD_PRIMARY_SELECTOR,
  openPosTicketPlainWhiteRoomioCard,
  openTicketIdle,
  readLookSnapshot,
  readTicketPlainWhiteRoomioCardSnapshot,
  TICKET_PRIMARY_SELECTOR,
} from "./helpers/ticket-look";

test.describe("look parity with ticket page (getComputedStyle)", () => {
  test("primary button and white roomio-card match ticket page", async ({ page }) => {
    await openTicketIdle(page);
    const ticketPrimary = await readLookSnapshot(page, TICKET_PRIMARY_SELECTOR);

    await openPosTicketPlainWhiteRoomioCard(page);
    const ticketCard = await readTicketPlainWhiteRoomioCardSnapshot(page);

    await openSession(page, "ready");
    await waitForReady(page);
    const downloadPrimary = await readLookSnapshot(page, DOWNLOAD_PRIMARY_SELECTOR);
    const downloadCard = await readLookSnapshot(page, DOWNLOAD_CARD_SELECTOR);

    assertLookParity(downloadPrimary, ticketPrimary, "primary button");
    assertLookParity(downloadCard, ticketCard, "card");
    assertCardBackgroundWhite(downloadCard, "card");
    assertCardBackgroundWhite(ticketCard, "ticket card reference");
  });
});