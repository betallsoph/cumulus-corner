import { isUnpaid, markAddonPaid, type AddonRow } from "./addons.ts";
import type { Ctx } from "./context.ts";
import { withTx, type Tx } from "./db.ts";
import { ApiError, invalidRequest, invalidState, orderNotFound } from "./errors.ts";
import { newId } from "./ids.ts";
import { addHistory, queueOrder, setStatus, type OrderRow } from "./orders.ts";
import { issueTicket } from "./tickets.ts";
import { dayRange, minutes, shopDay } from "./time.ts";

/** One incoming transfer, already checked and translated by a provider adapter. */
export interface Transfer {
  /** The provider's own transaction id. The same id never counts twice. */
  ref: string;
  amountVnd: number;
  note: string;
  paidAt: Date;
  /** The number we gave the provider for this code. Safer than the note, which banks rewrite. */
  providerOrder?: number | null;
  /** The shop account the money went to. */
  accountNumber?: string | null;
  /** The bank's own number for this transfer. */
  bankRef?: string | null;
  /** Set when one provider can tell about the same money in two ways with different ids. */
  channel?: string;
}

type UnmatchedReason = "no_order" | "addon_wrong_amount" | "addon_not_waiting";

interface TransferRow {
  id: string;
  provider: string;
  provider_ref: string;
  amount_vnd: number;
  note: string;
  paid_at: Date;
  received_at: Date;
  unmatched_reason: UnmatchedReason | null;
  suggested_code: string | null;
  resolved_at: Date | null;
  resolve_note: string | null;
}

const UNMATCHED_VIEW = `
  SELECT b.*, coalesce(o.code, a.code) AS resolved_code
    FROM bank_transfers b
    LEFT JOIN orders o ON o.id = b.order_id
    LEFT JOIN addon_orders a ON a.id = b.addon_order_id`;

function unmatchedJson(b: TransferRow & { resolved_code: string | null }) {
  return {
    id: b.id,
    provider: b.provider,
    ref: b.provider_ref,
    amountVnd: b.amount_vnd,
    note: b.note,
    at: b.paid_at.toISOString(),
    reason: b.unmatched_reason!,
    suggestedCode: b.suggested_code,
    resolvedAt: b.resolved_at?.toISOString() ?? null,
    resolveNote: b.resolve_note,
    resolvedCode: b.resolved_code,
  };
}
export type UnmatchedPayment = ReturnType<typeof unmatchedJson>;

type Target = { kind: "order"; row: OrderRow } | { kind: "addon"; row: AddonRow };

/**
 * Order codes written in a transfer note. Banks add their own text and often drop or change the
 * dash, so "DL1-417", "DL1 417" and "dl1417" all mean the same order.
 */
export function codesInNote(prefix: string, note: string): { addon: boolean; number: number }[] {
  const pattern = new RegExp(`${prefix}[\\s._-]*(M?)[\\s._-]*(\\d{1,9})(?!\\d)`, "gi");
  const found = new Map<string, { addon: boolean; number: number }>();
  for (const m of note.matchAll(pattern)) {
    const code = { addon: m[1] !== "", number: Number(m[2]) };
    found.set(`${code.addon}:${code.number}`, code);
  }
  return [...found.values()];
}

/** The order a QR code was made for. */
async function lockRequested(ctx: Ctx, tx: Tx, provider: string, providerOrder: number): Promise<Target | null> {
  const { rows } = await tx.query<{ order_id: string | null; addon_order_id: string | null }>(
    "SELECT order_id, addon_order_id FROM payment_requests WHERE shop_code = $1 AND provider = $2 AND provider_order = $3",
    [ctx.settings.shop.code, provider, providerOrder],
  );
  if (!rows[0]) return null;
  const { order_id: order, addon_order_id: addon } = rows[0];
  const found = await tx.query(`SELECT * FROM ${order ? "orders" : "addon_orders"} WHERE id = $1 FOR UPDATE`, [order ?? addon]);
  return { kind: order ? "order" : "addon", row: found.rows[0] } as Target;
}

/** Finds the one order a text points at. Two different orders in one note is a job for staff. */
async function lockTarget(ctx: Ctx, tx: Tx, text: string): Promise<Target | null> {
  const { code: shop, orderCodePrefix } = ctx.settings.shop;
  const targets: Target[] = [];
  for (const { addon, number } of codesInNote(orderCodePrefix, text)) {
    const { rows } = await tx.query(
      `SELECT * FROM ${addon ? "addon_orders" : "orders"} WHERE shop_code = $1 AND number = $2 FOR UPDATE`,
      [shop, number],
    );
    if (rows[0]) targets.push({ kind: addon ? "addon" : "order", row: rows[0] } as Target);
  }
  return targets.length === 1 ? targets[0]! : null;
}

/** Stores what the bank reported. Safe to call again with the same transfers. Returns how many were new. */
export async function receiveTransfers(ctx: Ctx, provider: string, transfers: Transfer[]): Promise<number> {
  let fresh = 0;
  for (const t of transfers) {
    // One write per transfer: money, order status and ticket are saved together or not at all.
    if (await withTx(ctx.pool, (tx) => receiveOne(ctx, tx, provider, t))) fresh++;
  }
  return fresh;
}

async function receiveOne(ctx: Ctx, tx: Tx, provider: string, t: Transfer): Promise<boolean> {
  const now = ctx.clock();
  const id = newId("trf");
  const account = t.accountNumber?.replace(/\s/g, "") || null;
  // Two reports of the same money at the same moment must see each other, so they take turns.
  if (account) await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1, $2))", [account, t.amountVnd]);
  // Stored as "no order" first, then moved to its order below in the same write.
  const { rowCount } = await tx.query(
    `INSERT INTO bank_transfers (id, shop_code, provider, provider_ref, amount_vnd, note, paid_at, received_at,
       unmatched_reason, channel, account_number, bank_ref)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'no_order', $9, $10, $11) ON CONFLICT (provider, provider_ref) DO NOTHING`,
    [
      id, ctx.settings.shop.code, provider, t.ref, t.amountVnd, t.note, t.paidAt, now,
      t.channel ?? provider, account, t.bankRef ?? null,
    ],
  );
  if (rowCount === 0) return false;

  const target =
    (t.providerOrder ? await lockRequested(ctx, tx, provider, t.providerOrder) : null) ??
    (await lockTarget(ctx, tx, t.note));
  const twin = account ? await findTwin(tx, id, target) : null;
  if (twin) {
    const known = twin.unmatched_reason !== "no_order" || twin.resolved_at !== null || !target;
    if (known) {
      await tx.query("UPDATE bank_transfers SET same_as = $2, unmatched_reason = NULL WHERE id = $1", [id, twin.id]);
      ctx.log.info({ provider, ref: t.ref }, "this money was already reported another way");
      return false;
    }
    // The first report did not say which order, this one does: it takes over and the card closes.
    await tx.query("UPDATE bank_transfers SET same_as = $2 WHERE same_as = $1", [twin.id, id]);
    await tx.query("UPDATE bank_transfers SET same_as = $2, resolved_at = $3, resolve_note = $4 WHERE id = $1", [
      twin.id, id, now, `${TAKEN_OVER} ${target.row.code}`,
    ]);
    queueUnmatched(ctx, tx, twin.id);
  }
  const paidAt = t.paidAt < now ? t.paidAt : now;
  if (target?.kind === "order") {
    await tx.query("UPDATE bank_transfers SET order_id = $2, unmatched_reason = NULL WHERE id = $1", [id, target.row.id]);
    await applyToOrder(ctx, tx, target.row, t.amountVnd, paidAt);
    return true;
  }
  if (target?.kind === "addon") {
    const problem = addonProblem(target.row, t.amountVnd);
    if (!problem) {
      await tx.query("UPDATE bank_transfers SET addon_order_id = $2, unmatched_reason = NULL WHERE id = $1", [
        id,
        target.row.id,
      ]);
      await markAddonPaid(ctx, tx, target.row, "qr");
      return true;
    }
    await tx.query("UPDATE bank_transfers SET unmatched_reason = $2, suggested_code = $3 WHERE id = $1", [
      id,
      problem,
      target.row.code,
    ]);
  }
  queueUnmatched(ctx, tx, id);
  return true;
}

/** Shown on the staff board, so it is in Vietnamese. */
const TAKEN_OVER = "Bên thanh toán kia đã báo khoản này cho đơn";
const TWIN_MINUTES = 10;

interface Twin {
  id: string;
  unmatched_reason: UnmatchedReason | null;
  resolved_at: Date | null;
}

/**
 * payOS and SePay may watch the same account, and SePay tells in two ways, so one transfer can be
 * reported more than once with different ids. It is the same money when account and amount agree and
 * either the bank's number agrees, or the order does and the times are close. Each report pairs with
 * one other at most, so a customer who really pays twice still shows up as paid twice.
 */
async function findTwin(tx: Tx, id: string, target: Target | null): Promise<Twin | null> {
  const { rows } = await tx.query<Twin>(
    `SELECT old.id, old.unmatched_reason, old.resolved_at
       FROM bank_transfers new JOIN bank_transfers old
         ON old.shop_code = new.shop_code AND old.account_number = new.account_number
        AND old.amount_vnd = new.amount_vnd AND old.channel <> new.channel AND old.same_as IS NULL
      WHERE new.id = $1
        AND NOT EXISTS (SELECT 1 FROM bank_transfers m WHERE m.same_as = old.id AND m.channel = new.channel)
        AND (old.bank_ref = new.bank_ref
          OR ((old.order_id = $2 OR old.addon_order_id = $2 OR old.suggested_code = $3)
              AND abs(extract(epoch FROM old.paid_at - new.paid_at)) <= $4))
      ORDER BY (old.bank_ref = new.bank_ref) DESC NULLS LAST, abs(extract(epoch FROM old.paid_at - new.paid_at))
      LIMIT 1
      FOR UPDATE OF old`,
    [id, target?.row.id ?? null, target?.row.code ?? null, minutes(TWIN_MINUTES) / 1000],
  );
  return rows[0] ?? null;
}

/** Money that comes after the code ran out still pays an order that nobody paid otherwise. */
function addonProblem(addon: AddonRow, amountVnd: number): UnmatchedReason | null {
  if (!isUnpaid(addon)) return "addon_not_waiting";
  return amountVnd === addon.total_vnd ? null : "addon_wrong_amount";
}

/** The table in section 4 of docs/plans/07-thanh-toan-that.en.md. The order row is locked. */
async function applyToOrder(ctx: Ctx, tx: Tx, order: OrderRow, amountVnd: number, paidAt: Date): Promise<void> {
  await addHistory(ctx, tx, order.id, "payment");
  queueOrder(ctx, tx, order.id);
  const ticketed = (await tx.query("SELECT 1 FROM tickets WHERE order_id = $1", [order.id])).rowCount === 1;

  if (ticketed) return setStatus(tx, order.id, "duplicate", "duplicate");
  // Money is already waiting for staff here; they see both amounts on the order.
  if (order.status === "paid_late" || order.status === "wrong_amount") return;
  if (amountVnd !== order.amount_vnd) return setStatus(tx, order.id, "wrong_amount", "wrong_amount");
  // The time the customer paid counts, not the time the report reached us.
  const late = paidAt > order.expires_at;
  // Staff choose between a ticket and a refund when somebody cancelled on purpose, or when the order
  // is from another day: it has left today's board, so nobody would see a ticket run out unused.
  if (order.status === "cancelled" || (late && shopDay(ctx.clock()) !== shopDay(order.created_at))) {
    return setStatus(tx, order.id, "paid_late", "late_no_ticket");
  }
  // Covers a customer who chose cash but whose transfer arrived first: paid by bank, not in the drawer.
  await tx.query("UPDATE orders SET method = 'bank' WHERE id = $1", [order.id]);
  // Late money brings a ticket too; the status only tells staff that it was late.
  await setStatus(tx, order.id, late ? "paid_late" : "paid", null);
  await issueTicket(ctx, tx, order.id);
  await addHistory(ctx, tx, order.id, "ticket_issued");
}

async function readUnmatched(ctx: Ctx, id: string): Promise<UnmatchedPayment | null> {
  const { rows } = await ctx.pool.query(
    `${UNMATCHED_VIEW} WHERE b.shop_code = $1 AND b.id = $2 AND b.unmatched_reason IS NOT NULL`,
    [ctx.settings.shop.code, id],
  );
  return rows[0] ? unmatchedJson(rows[0]) : null;
}

function queueUnmatched(ctx: Ctx, tx: Tx, id: string): void {
  tx.afterCommit(() =>
    ctx.live.enqueue(async () => {
      const payment = await readUnmatched(ctx, id);
      if (payment) ctx.live.toStaff("unmatched_payment", payment);
    }),
  );
}

/** One day's payments without an order. Today's list also carries older ones nobody handled yet. */
export async function listUnmatched(ctx: Ctx, day: string): Promise<UnmatchedPayment[]> {
  const range = dayRange(day);
  if (!range) throw invalidRequest("day must be YYYY-MM-DD");
  const { rows } = await ctx.pool.query(
    `${UNMATCHED_VIEW}
      WHERE b.shop_code = $1 AND b.unmatched_reason IS NOT NULL
        AND ((b.received_at >= $2 AND b.received_at < $3) OR ($4 AND b.resolved_at IS NULL AND b.received_at < $2))
      ORDER BY b.received_at DESC, b.id`,
    [ctx.settings.shop.code, range.from, range.to, day === shopDay(ctx.clock())],
  );
  return rows.map(unmatchedJson);
}

/**
 * Staff close a payment without an order: with a note only (refunded, not ours) or by naming the
 * order it was meant for. In that case the usual rules decide: ticket, late, wrong amount or duplicate.
 */
export async function resolveUnmatched(
  ctx: Ctx,
  id: string,
  note: string,
  orderCode: string | null,
): Promise<UnmatchedPayment> {
  await withTx(ctx.pool, async (tx) => {
    const { rows } = await tx.query<TransferRow>(
      "SELECT * FROM bank_transfers WHERE shop_code = $1 AND id = $2 AND unmatched_reason IS NOT NULL FOR UPDATE",
      [ctx.settings.shop.code, id],
    );
    const transfer = rows[0];
    if (!transfer) throw new ApiError(404, "payment_not_found", "payment not found");
    if (transfer.resolved_at) throw invalidState("already handled");
    await tx.query("UPDATE bank_transfers SET resolved_at = $2, resolve_note = $3 WHERE id = $1", [id, ctx.clock(), note]);
    if (orderCode !== null) {
      // Staff may type just the number: "417" means this shop's "DL1-417".
      const typed = /^\s*M?\d+\s*$/i.test(orderCode) ? ctx.settings.shop.orderCodePrefix + orderCode.trim() : orderCode;
      const target = await lockTarget(ctx, tx, typed);
      if (!target) throw orderNotFound();
      if (target.kind === "order") {
        await tx.query("UPDATE bank_transfers SET order_id = $2 WHERE id = $1", [id, target.row.id]);
        await applyToOrder(ctx, tx, target.row, transfer.amount_vnd, transfer.paid_at);
      } else {
        if (addonProblem(target.row, transfer.amount_vnd)) {
          throw invalidState("this add-on order cannot take this payment");
        }
        await tx.query("UPDATE bank_transfers SET addon_order_id = $2 WHERE id = $1", [id, target.row.id]);
        await markAddonPaid(ctx, tx, target.row, "qr");
      }
    }
    queueUnmatched(ctx, tx, id);
  });
  return (await readUnmatched(ctx, id))!;
}
