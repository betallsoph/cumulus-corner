import { codesInNote, receiveTransfers } from "./bank.ts";
import type { Ctx } from "./context.ts";
import { withTx } from "./db.ts";
import type { OpenRequest } from "./providers/provider.ts";
import { addMs, minutes, seconds } from "./time.ts";

/** One last question this long after the order stopped waiting. */
const LAST_ASK_MS = minutes(5);
const MOST_AT_ONCE = 20;

interface DueRow {
  id: string;
  provider: string;
  provider_id: string | null;
  created_at: Date;
}

/**
 * Asks the providers about codes that were shown but brought no money yet, in case a report got
 * lost. What comes back takes the same way as a report, so nothing counts twice.
 */
export async function askProviders(ctx: Ctx): Promise<void> {
  const due = await takeDue(ctx);
  for (const provider of ctx.qr.providers) {
    const rows = due.filter((r) => r.provider === provider.name);
    if (rows.length === 0 || !provider.ask) continue;
    const open: OpenRequest[] = rows.map((r) => ({ providerId: r.provider_id, createdAt: r.created_at }));
    try {
      const { orderCodePrefix } = ctx.settings.shop;
      const transfers = await provider.ask(open);
      ctx.qr.heardAt = ctx.clock();
      // A list of the whole account may hold money that is none of our business.
      const ours = transfers.filter(
        (t) => t.providerOrder || codesInNote(orderCodePrefix, t.note).length > 0,
      );
      const fresh = await receiveTransfers(ctx, provider.name, ours);
      if (fresh > 0) ctx.log.warn({ provider: provider.name, fresh }, "found money whose report never came");
    } catch (err) {
      ctx.log.warn({ err, provider: provider.name }, "could not ask the provider, will ask again");
    }
  }
}

/** Sets the next time first, so a provider that is down is not asked every second. */
async function takeDue(ctx: Ctx): Promise<DueRow[]> {
  const now = ctx.clock();
  return withTx(ctx.pool, async (tx) => {
    // Nothing to ask once the whole amount is in.
    await tx.query(
      `UPDATE payment_requests r SET next_ask_at = NULL
        WHERE r.shop_code = $1 AND r.next_ask_at <= $2 AND (
          EXISTS (SELECT 1 FROM orders o WHERE o.id = r.order_id AND o.status IN ('paid', 'paid_late', 'duplicate'))
          OR EXISTS (SELECT 1 FROM addon_orders a WHERE a.id = r.addon_order_id AND a.status = 'paid'))`,
      [ctx.settings.shop.code, now],
    );
    const { rows } = await tx.query<DueRow>(
      `UPDATE payment_requests SET next_ask_at = CASE
           WHEN $3::timestamptz <= keep_until THEN $3::timestamptz
           WHEN $2::timestamptz < keep_until + $4 * interval '1 millisecond' THEN keep_until + $4 * interval '1 millisecond'
         END
        WHERE id IN (SELECT id FROM payment_requests WHERE shop_code = $1 AND next_ask_at <= $2
                      ORDER BY next_ask_at LIMIT ${MOST_AT_ONCE} FOR UPDATE SKIP LOCKED)
        RETURNING id, provider, provider_id, created_at`,
      [ctx.settings.shop.code, now, addMs(now, seconds(ctx.settings.bank.askSeconds)), LAST_ASK_MS],
    );
    return rows;
  });
}
