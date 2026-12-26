import type { Ctx } from "./context.ts";
import { withTx, type Tx } from "./db.ts";
import { ApiError, invalidState, noOpenShift } from "./errors.ts";
import { addHistory, getStaffOrder, handover, lockOrder, queueOrder, type OrderHandover } from "./orders.ts";
import { askPrint } from "./printing.ts";
import { lockOpenShift } from "./shifts.ts";
import { giveCode, type TicketRow } from "./tickets.ts";
import { seconds, shopDay } from "./time.ts";

/** The session that the ticket's last code opened, if any. */
async function liveSession(ctx: Ctx, orderId: string): Promise<string | null> {
  const { rows } = await ctx.pool.query<{ id: string }>(
    `SELECT s.id FROM photo_sessions s JOIN tickets t ON t.id = s.ticket_id
      WHERE t.shop_code = $1 AND t.order_id = $2 AND s.reopened_at IS NULL`,
    [ctx.settings.shop.code, orderId],
  );
  return rows[0]?.id ?? null;
}

/** A sheet still in the line counts too: it comes out as soon as the printer works again. */
async function refuseWhenPrinted(ctx: Ctx, sessionId: string): Promise<void> {
  if (!ctx.settings.services.print) return;
  let jobs: { sessionId: string | null; state: string }[];
  try {
    const limitMs = seconds(ctx.settings.checklists.timeoutSeconds);
    ({ jobs } = await askPrint<{ jobs: typeof jobs }>(ctx.settings, "/staff/jobs", limitMs));
  } catch (err) {
    ctx.log.warn({ err }, "print-worker did not say whether a session was printed");
    throw new ApiError(503, "print_offline", "cannot tell whether this session was printed");
  }
  if (jobs.some((j) => j.sessionId === sessionId && j.state !== "cancelled")) {
    throw new ApiError(409, "already_printed", "this session was already printed");
  }
}

/** Its discount is free again once the order that took it is cancelled. */
async function refuseWhenDiscountTaken(tx: Tx, ticketId: string): Promise<void> {
  const { rows } = await tx.query(
    "SELECT 1 FROM tickets t JOIN orders o ON o.id = t.repeat_order_id WHERE t.id = $1 AND o.status <> 'cancelled'",
    [ticketId],
  );
  if (rows[0]) throw new ApiError(409, "discount_taken", "this ticket already made another one cheaper");
}

/**
 * Gives a used ticket a new code after a booth broke down. Only on the day it was used and before
 * anything was printed, and always under the name of whoever has the shift.
 */
export async function reopenTicket(ctx: Ctx, orderId: string, note: string): Promise<OrderHandover> {
  const session = await liveSession(ctx, orderId);
  if (session) await refuseWhenPrinted(ctx, session);
  const given = await withTx(ctx.pool, async (tx) => {
    const shift = await lockOpenShift(ctx, tx);
    if (!shift) throw noOpenShift();
    const order = await lockOrder(ctx, tx, orderId);
    const ticket = (await tx.query<TicketRow>("SELECT * FROM tickets WHERE order_id = $1 FOR UPDATE", [orderId])).rows[0];
    const now = ctx.clock();
    if (!ticket?.used_at || shopDay(ticket.used_at) !== shopDay(now)) throw invalidState("no ticket used today");
    await refuseWhenDiscountTaken(tx, ticket.id);
    // Only the session that was looked up above: another booth may have used a newer code meanwhile.
    const { rowCount } = await tx.query(
      "UPDATE photo_sessions SET reopened_at = $2 WHERE id = $1 AND reopened_at IS NULL",
      [session, now],
    );
    if (!rowCount) throw invalidState("the ticket has just changed");
    const fresh = await giveCode(ctx, tx, ticket.id);
    await addHistory(ctx, tx, orderId, "ticket_reopened", note, shift.staff_name);
    queueOrder(ctx, tx, orderId);
    return handover(order, fresh);
  });
  return { order: await getStaffOrder(ctx, orderId), handover: given };
}
