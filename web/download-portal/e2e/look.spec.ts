import { test } from "@playwright/test";
import { openSession, waitForReady } from "./helpers/download";
import {
  assertLookParity,
  DOWNLOAD_CARD_SELECTOR,
  DOWNLOAD_PRIMARY_SELECTOR,
  openTicketIdle,
  openTicketPackageForCard,
  readLookSnapshot,
  TICKET_CARD_SELECTOR,
  TICKET_PRIMARY_SELECTOR,
} from "./helpers/ticket-look";

test.describe("look parity with ticket page (getComputedStyle)", () => {
  test("primary button and card match ticket page", async ({ page }) => {
    await openTicketIdle(page);
    const ticketPrimary = await readLookSnapshot(page, TICKET_PRIMARY_SELECTOR);

    await openTicketPackageForCard(page);
    const ticketCard = await readLookSnapshot(page, TICKET_CARD_SELECTOR);

    await openSession(page, "ready");
    await waitForReady(page);
    const downloadPrimary = await readLookSnapshot(page, DOWNLOAD_PRIMARY_SELECTOR);
    const downloadCard = await readLookSnapshot(page, DOWNLOAD_CARD_SELECTOR);

    assertLookParity(downloadPrimary, ticketPrimary, "primary button");
    assertLookParity(downloadCard, ticketCard, "card");
  });
});