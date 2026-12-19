import { test } from "@playwright/test";
import { assertUploadMatchesTicket } from "./helpers/look-parity";
import {
  ensurePosTicketServer,
  ensureTicketCardSpecimen,
  openPosTicketIdle,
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
    await ensureTicketCardSpecimen(ticket);

    await openToken(page, "demo");
    await expectForm(page);

    await assertUploadMatchesTicket(
      ticket.locator(".pos-idle__starts .roomio-button").first(),
      page.locator("#send"),
      "primary button",
    );
    await assertUploadMatchesTicket(
      ticket.locator("#upload-look-card-specimen"),
      page.locator("#picker"),
      "card",
    );

    await ticket.close();
  });
});