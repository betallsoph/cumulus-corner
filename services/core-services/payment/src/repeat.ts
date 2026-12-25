import { openGuard, tooManyAttempts } from "./codeGuard.ts";
import type { Package } from "./catalog.ts";
import type { Ctx } from "./context.ts";
import { withTx, type Tx } from "./db.ts";
import { ApiError } from "./errors.ts";
import { addHistory, lockOrder, queueOrder, setStatus, type OrderStatus } from "./orders.ts";
import { dayRange, shopDay } from "./time.ts";

/** Orders that already took money. Their discount is spent. */
const SPENT: OrderStatus[] = ["paid", "paid_late", "duplicate", "wrong_amount"];
/** Shown in the order's history on the staff board, so it is in Vietnamese. */
const REPLACED_NOTE = "Khách đặt lại đơn giảm giá";

const notUsable = () => new ApiError(404, "repeat_code_not_usable", "this code brings no discount");

/** Whole thousands, rounded down in favour of the customer. */
export function repeatPrice(ctx: Ctx, pkg: Package): number {
  return Math.floor((pkg.priceVnd * (100 - ctx.catalog.packages.repeatPercentOff)) / 100 / 1000) * 1000;
}

/** Locks the used ticket behind the code when its discount is still free, together with the order that holds it. */
async function lockFreeTicket(ctx: Ctx, tx: Tx, code: string): Promise<{ id: string; heldBy: string | null } | null> {
  if (ctx.catalog.packages.repeatPercentOff === 0) return null;
  const { rows } = await tx.query<{ id: string; repeat_order_id: string | null }>(
    `SELECT id, repeat_order_id FROM tickets WHERE shop_code = $1 AND repeat_code = $2 AND used_at >= $3
      ORDER BY used_at DESC LIMIT 1 FOR UPDATE`,
    [ctx.settings.shop.code, code, dayRange(shopDay(ctx.clock()))!.from],
  );
  const ticket = rows[0];
  if (!ticket) return null;
  if (!ticket.repeat_order_id) return { id: ticket.id, heldBy: null };
  const holder = await lockOrder(ctx, tx, ticket.repeat_order_id);
  if (SPENT.includes(holder.status)) return null;
  return { id: ticket.id, heldBy: holder.status === "cancelled" ? null : holder.id };
}

/** Says whether the code of an old ticket brings the discount. Wrong codes count, as they do in a booth. */
export async function checkRepeatCode(ctx: Ctx, deviceId: string, code: string): Promise<void> {
  const problem = await withTx(ctx.pool, async (tx): Promise<ApiError | null> => {
    const guard = await openGuard(ctx, tx, deviceId);
    if (guard.lockedUntil) return tooManyAttempts(guard.lockedUntil, ctx.clock());
    if (await lockFreeTicket(ctx, tx, code)) {
      await guard.right();
      return null;
    }
    const until = await guard.wrong();
    return until ? tooManyAttempts(until, ctx.clock()) : notUsable();
  });
  // Returned, not thrown, inside the write: a wrong try must be saved, not rolled back.
  if (problem) throw problem;
}

export interface RepeatOffer {
  percentOff: number;
  /** Package id to the price with the discount, so the page never works out a price. */
  prices: Record<string, number>;
}

export async function repeatOffer(ctx: Ctx, deviceId: string, code: string): Promise<RepeatOffer> {
  await checkRepeatCode(ctx, deviceId, code);
  const { packages, repeatPercentOff } = ctx.catalog.packages;
  return { percentOff: repeatPercentOff, prices: Object.fromEntries(packages.map((p) => [p.id, repeatPrice(ctx, p)])) };
}

/**
 * Gives the discount to a new order, inside the write that creates it. An earlier order that never
 * took money gives way, so one old ticket never makes two tickets cheaper.
 */
export async function takeRepeatDiscount(ctx: Ctx, tx: Tx, code: string, orderId: string): Promise<void> {
  const ticket = await lockFreeTicket(ctx, tx, code);
  if (!ticket) throw notUsable();
  if (ticket.heldBy) {
    await setStatus(tx, ticket.heldBy, "cancelled", null);
    await addHistory(ctx, tx, ticket.heldBy, "cancelled", REPLACED_NOTE);
    queueOrder(ctx, tx, ticket.heldBy);
  }
  await tx.query("UPDATE tickets SET repeat_order_id = $2 WHERE id = $1", [ticket.id, orderId]);
}
