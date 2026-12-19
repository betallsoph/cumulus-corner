import { test } from "@playwright/test";
import { openSession, waitForReady } from "./helpers/download";
import {
  assertCardBackgroundWhite,
  assertCardChromeParity,
  assertLookParity,
  DOWNLOAD_CARD_SELECTOR,
  DOWNLOAD_PRIMARY_SELECTOR,
  openTicketIdle,
  openTicketPackageRoomioCard,
  readLookSnapshot,
  readTicketCardReferenceSnapshot,
  TICKET_PRIMARY_SELECTOR,
} from "./helpers/ticket-look";

test.describe("look parity with ticket page (getComputedStyle)", () => {
  test("primary button and white roomio-card match ticket page", async ({ page }) => {
    await openTicketIdle(page);
    const ticketPrimary = await readLookSnapshot(page, TICKET_PRIMARY_SELECTOR);
    await openTicketPackageRoomioCard(page);
    const ticketCard = await readTicketCardReferenceSnapshot(page);

    await openSession(page, "ready");
    await waitForReady(page);
    const downloadPrimary = await readLookSnapshot(page, DOWNLOAD_PRIMARY_SELECTOR);
    const downloadCard = await readLookSnapshot(page, DOWNLOAD_CARD_SELECTOR);

    assertLookParity(downloadPrimary, ticketPrimary, "primary button");
    assertCardChromeParity(downloadCard, ticketCard, "card");
    assertCardBackgroundWhite(downloadCard, "card");
  });
});