import { test } from "@playwright/test";
import {
  assertCardBackgroundWhite,
  assertUploadCardChromeMatchesTicket,
  assertUploadMatchesTicket,
  readLookParity,
  openPosTicketPackageRoomioCard,
  TICKET_CARD_REFERENCE_SELECTOR,
  UPLOAD_CARD_MESSAGE_SELECTOR,
  UPLOAD_CHOOSE_PHOTOS_SELECTOR,
  UPLOAD_PRIMARY_SELECTOR,
} from "./helpers/look-parity";
import {
  openPosTicketIdle,
  TICKET_PRIMARY_BUTTON_SELECTOR,
  TICKET_SECONDARY_BUTTON_SELECTOR,
} from "./helpers/pos-ticket-server";
import {
  expectForm,
  expectMessage,
  openToken,
  pickFiles,
  waitDone,
  waitReadyCount,
} from "./helpers/upload";

test.describe("look parity vs POS ticket page", () => {
  test("primary, secondary choose-photos, and white roomio-card match ticket page", async ({
    page,
    context,
  }) => {
    const ticketIdle = await context.newPage();
    await openPosTicketIdle(ticketIdle);
    await openToken(page, "demo");
    await expectForm(page);

    await assertUploadMatchesTicket(
      ticketIdle.locator(TICKET_PRIMARY_BUTTON_SELECTOR).first(),
      page.locator(UPLOAD_PRIMARY_SELECTOR),
      "primary button",
    );

    await assertUploadMatchesTicket(
      ticketIdle.locator(TICKET_SECONDARY_BUTTON_SELECTOR).first(),
      page.locator(UPLOAD_CHOOSE_PHOTOS_SELECTOR),
      "choose photos button",
    );

    // The "invalid" code ends on the message card, which stays on screen.
    await openToken(page, "invalid");
    await expectMessage(page);
    const ticketCard = await context.newPage();
    await openPosTicketIdle(ticketCard);
    await openPosTicketPackageRoomioCard(ticketCard);
    await assertUploadCardChromeMatchesTicket(
      ticketCard.locator(TICKET_CARD_REFERENCE_SELECTOR).first(),
      page.locator(UPLOAD_CARD_MESSAGE_SELECTOR),
      "card",
    );
    const uploadCard = await readLookParity(page.locator(UPLOAD_CARD_MESSAGE_SELECTOR));
    assertCardBackgroundWhite(uploadCard, "card");

    await ticketIdle.close();
    await ticketCard.close();
  });

  test("choose more photos secondary button matches ticket page", async ({ page, context }) => {
    const ticket = await context.newPage();

    await openPosTicketIdle(ticket);
    await openToken(page, "demo");
    await expectForm(page);
    await pickFiles(page, "e2e/fixtures/photo-a.jpg");
    await waitReadyCount(page, 1);

    await assertUploadMatchesTicket(
      ticket.locator(TICKET_SECONDARY_BUTTON_SELECTOR).first(),
      page.locator(UPLOAD_CHOOSE_PHOTOS_SELECTOR),
      "choose more photos button",
    );

    await ticket.close();
  });

  test("send more secondary button matches ticket page", async ({ page, context }) => {
    const ticket = await context.newPage();

    await openPosTicketIdle(ticket);
    await openToken(page, "demo");
    await expectForm(page);
    await pickFiles(page, "e2e/fixtures/photo-a.jpg");
    await waitReadyCount(page, 1);
    await page.locator("#consent").check();
    await page.locator(UPLOAD_PRIMARY_SELECTOR).click();
    await waitDone(page);

    await assertUploadMatchesTicket(
      ticket.locator(TICKET_SECONDARY_BUTTON_SELECTOR).first(),
      page.locator("#more"),
      "send more button",
    );

    await ticket.close();
  });
});