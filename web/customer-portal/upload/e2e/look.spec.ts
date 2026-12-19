import { test } from "@playwright/test";
import { assertUploadMatchesTicket } from "./helpers/look-parity";
import {
  ensurePosTicketServer,
  openPosTicketIdle,
  openPosTicketPackageScreen,
  TICKET_PACKAGE_CARD_SELECTOR,
  TICKET_PRIMARY_BUTTON_SELECTOR,
} from "./helpers/pos-ticket-server";
import { expectForm, openToken } from "./helpers/upload";

test.describe("look parity vs POS ticket page", () => {
  test.beforeAll(async () => {
    await ensurePosTicketServer();
  });

  test("primary button and roomio-card match ticket page computed styles", async ({
    page,
    context,
  }) => {
    const ticket = await context.newPage();

    await openPosTicketIdle(ticket);
    await openToken(page, "demo");
    await expectForm(page);

    await assertUploadMatchesTicket(
      ticket.locator(TICKET_PRIMARY_BUTTON_SELECTOR).first(),
      page.locator("#send"),
      "primary button",
    );

    await openPosTicketPackageScreen(ticket);
    await assertUploadMatchesTicket(
      ticket.locator(TICKET_PACKAGE_CARD_SELECTOR).first(),
      page.locator("#picker"),
      "card",
    );

    await ticket.close();
  });
});