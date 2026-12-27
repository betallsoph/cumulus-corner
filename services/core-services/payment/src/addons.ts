import type { Ctx } from "./context.ts";
import { nextNumber, withTx, type Queryable, type Tx } from "./db.ts";
import { ApiError, invalidRequest, invalidState, noOpenShift, orderNotFound, sessionNotFound } from "./errors.ts";
import { newId } from "./ids.ts";
import { keepRequest, requireBank } from "./qr.ts";
import { addCashEntry, lockOpenShift, queueShiftState } from "./shifts.ts";
import { addMs, dayRange, minutes } from "./time.ts";

export interface AddonRow {
  id: string;
  code: string;
  booth_number: number;
  device_id: string;
  items: { id: string; quantity: number; amountVnd: number }[];
  total_vnd: number;
  payment_method: "cash" | "qr";
  status: "awaiting_cash" | "awaiting_payment" | "paid" | "cancelled";
  cancel_reason: string | null;
  print_state: "none" | "waiting_to_print";
  digital_unlocked: boolean;
  created_at: Date;
  expires_at: Date;
  paid_at: Date | null;
  bank_qr_payload: string | null;
  bank_transfer_note: string | null;
  session_id: string | null;
}

/** Shown on the staff board for a reshoot the customer started over, so it is in Vietnamese. */
const REPLACED_REASON = "Khách đặt lại đơn khác";

function addonJson(a: AddonRow) {
  return {
    id: a.id,
    code: a.code,
    boothNumber: a.booth_number,
    items: a.items,
    totalVnd: a.total_vnd,
    paymentMethod: a.payment_method,
    status: a.status,
    cancelReason: a.cancel_reason,
    printState: a.print_state,
    digitalUnlocked: a.digital_unlocked,
    createdAt: a.created_at.toISOString(),
    paidAt: a.paid_at?.toISOString() ?? null,
    bank:
      a.bank_qr_payload && a.status === "awaiting_payment"
        ? { qrPayload: a.bank_qr_payload, transferNote: a.bank_transfer_note, expiresAt: a.expires_at.toISOString() }
        : null,
    sessionId: a.session_id,
  };
}
export type AddonOrder = ReturnType<typeof addonJson>;

export function boothNumber(ctx: Ctx, deviceId: string): number {
  const n = ctx.settings.boothDevices[deviceId];
  if (!n) throw new ApiError(403, "unknown_booth", "this device has no booth number");
  return n;
}

async function readAddon(q: Queryable, id: string): Promise<AddonRow> {
  return (await q.query<AddonRow>("SELECT * FROM addon_orders WHERE id = $1", [id])).rows[0]!;
}

function queueAddon(ctx: Ctx, tx: Tx, id: string): void {
  tx.afterCommit(() =>
    ctx.live.enqueue(async () => ctx.live.toStaff("addon", addonJson(await readAddon(ctx.pool, id)))),
  );
}

export interface CreateAddon {
  items: { id: string; quantity: number }[];
  sessionId?: string;
}

/** Locks the session, so two orders for it are written one at a time. */
async function lockSession(ctx: Ctx, q: Queryable, deviceId: string, sessionId: string): Promise<void> {
  const { rows } = await q.query(
    "SELECT id FROM photo_sessions WHERE shop_code = $1 AND id = $2 AND device_id = $3 AND reopened_at IS NULL FOR UPDATE",
    [ctx.settings.shop.code, sessionId, deviceId],
  );
  if (!rows[0]) throw sessionNotFound();
}

/**
 * The customers changed their mind in the booth, so the counter should only see the newest order of
 * each kind. A session pays for one reshoot.
 */
async function dropUnpaid(ctx: Ctx, tx: Tx, sessionId: string, isReshoot: boolean): Promise<void> {
  const { rows } = await tx.query<{ id: string; status: AddonRow["status"] }>(
    "SELECT id, status FROM addon_orders WHERE session_id = $1 AND is_reshoot = $2 AND status <> 'cancelled' FOR UPDATE",
    [sessionId, isReshoot],
  );
  const unpaid = rows.filter((r) => r.status !== "paid");
  if (isReshoot && unpaid.length < rows.length) throw invalidState("this session already has a paid reshoot");
  for (const { id } of unpaid) {
    await tx.query("UPDATE addon_orders SET status = 'cancelled', cancel_reason = $2 WHERE id = $1", [
      id,
      REPLACED_REASON,
    ]);
    queueAddon(ctx, tx, id);
  }
}

/** The reshoot the session ordered, paid or not. Every session has at most one that was not cancelled. */
export async function liveReshoot(tx: Tx, sessionId: string): Promise<AddonRow | null> {
  const { rows } = await tx.query<AddonRow>(
    "SELECT * FROM addon_orders WHERE session_id = $1 AND is_reshoot AND status <> 'cancelled'",
    [sessionId],
  );
  return rows[0] ?? null;
}

export function shotsOf(ctx: Ctx, addon: AddonRow): number {
  const shots = (id: string) => ctx.catalog.addons.items.find((i) => i.id === id)?.shots ?? 0;
  return addon.items.reduce((sum, i) => sum + shots(i.id) * i.quantity, 0);
}

/** Booths only take orders. The customers pay at the counter, so the next ones can have the booth. */
export async function createAddon(ctx: Ctx, deviceId: string, req: CreateAddon): Promise<AddonOrder> {
  const booth = boothNumber(ctx, deviceId);
  // The same item listed twice counts together, so the limit per order cannot be stepped around.
  const wanted = new Map<string, number>();
  for (const { id, quantity } of req.items) wanted.set(id, (wanted.get(id) ?? 0) + quantity);
  let isReshoot = false;
  const items = [...wanted].map(([id, quantity]) => {
    const item = ctx.catalog.addons.items.find((i) => i.id === id);
    if (!item) throw invalidRequest("unknown add-on");
    if (quantity > item.maxPerOrder) throw invalidRequest("too many of one add-on");
    if (item.shots) isReshoot = true;
    return { id, quantity, amountVnd: item.priceVnd * quantity };
  });
  if (isReshoot && items.length > 1) throw invalidRequest("a reshoot is ordered alone");
  if (isReshoot && !req.sessionId) throw invalidRequest("a reshoot needs a session");
  const sessionId = req.sessionId ?? null;
  const total = items.reduce((sum, i) => sum + i.amountVnd, 0);
  const now = ctx.clock();
  const id = newId("add");
  const { code: shop, orderCodePrefix } = ctx.settings.shop;
  const row = await withTx(ctx.pool, async (tx) => {
    if (sessionId) {
      await lockSession(ctx, tx, deviceId, sessionId);
      await dropUnpaid(ctx, tx, sessionId, isReshoot);
      // From here on the customers are on their way to the counter, and their code opens the session again.
      if (isReshoot) {
        await tx.query("UPDATE photo_sessions SET away_since = $2, returned_at = NULL WHERE id = $1", [sessionId, now]);
      }
    }
    const number = await nextNumber(tx, shop, "addon");
    // The M (for "mua thêm") keeps add-on codes apart from ticket codes in transfer notes.
    const code = `${orderCodePrefix}-M${String(number).padStart(3, "0")}`;
    const { rows } = await tx.query<AddonRow>(
      `INSERT INTO addon_orders (id, shop_code, number, code, booth_number, device_id, items, total_vnd, payment_method,
         status, created_at, expires_at, session_id, is_reshoot)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'cash', 'awaiting_cash', $9, $9, $10, $11) RETURNING *`,
      [id, shop, number, code, booth, deviceId, JSON.stringify(items), total, now, sessionId, isReshoot],
    );
    queueAddon(ctx, tx, id);
    return rows[0]!;
  });
  return addonJson(row);
}

/** A booth only sees its own orders. */
export async function getAddon(ctx: Ctx, deviceId: string, id: string): Promise<AddonOrder> {
  boothNumber(ctx, deviceId);
  const { rows } = await ctx.pool.query<AddonRow>(
    "SELECT * FROM addon_orders WHERE shop_code = $1 AND id = $2 AND device_id = $3",
    [ctx.settings.shop.code, id, deviceId],
  );
  if (!rows[0]) throw orderNotFound();
  return addonJson(rows[0]);
}

export async function listAddons(ctx: Ctx, day: string): Promise<AddonOrder[]> {
  const range = dayRange(day);
  if (!range) throw invalidRequest("day must be YYYY-MM-DD");
  const { rows } = await ctx.pool.query<AddonRow>(
    `SELECT * FROM addon_orders WHERE shop_code = $1 AND created_at >= $2 AND created_at < $3
      ORDER BY created_at DESC, number DESC`,
    [ctx.settings.shop.code, range.from, range.to],
  );
  return rows.map(addonJson);
}

/** Nobody paid and staff did not cancel it. With or without a QR code on the counter's screen. */
export function isUnpaid(addon: AddonRow): boolean {
  return addon.status === "awaiting_cash" || addon.status === "awaiting_payment";
}

/** Paid: prints join the print queue and digital files unlock. */
export async function markAddonPaid(ctx: Ctx, tx: Tx, addon: AddonRow, method: "cash" | "qr"): Promise<void> {
  const has = (itemId: string) => addon.items.some((i) => i.id === itemId);
  await tx.query(
    `UPDATE addon_orders SET status = 'paid', payment_method = $5, paid_at = $2, print_state = $3, digital_unlocked = $4
      WHERE id = $1`,
    [addon.id, ctx.clock(), has("extra_print") ? "waiting_to_print" : "none", has("digital_upgrade"), method],
  );
  queueAddon(ctx, tx, addon.id);
}

async function lockUnpaid(ctx: Ctx, tx: Tx, id: string): Promise<AddonRow> {
  const { rows } = await tx.query<AddonRow>("SELECT * FROM addon_orders WHERE shop_code = $1 AND id = $2 FOR UPDATE", [
    ctx.settings.shop.code,
    id,
  ]);
  if (!rows[0]) throw orderNotFound();
  if (!isUnpaid(rows[0])) throw invalidState("already paid or cancelled");
  return rows[0];
}

/**
 * The customer would rather transfer. Staff turn their screen; the money is seen by the bank, not by
 * them. Asking again gives the same code as long as it works.
 */
export async function showAddonQr(ctx: Ctx, id: string): Promise<AddonOrder> {
  const hasCode = (a: AddonRow) => a.status === "awaiting_payment" && a.expires_at > ctx.clock();
  const { rows } = await ctx.pool.query<AddonRow>("SELECT * FROM addon_orders WHERE shop_code = $1 AND id = $2", [
    ctx.settings.shop.code,
    id,
  ]);
  const addon = rows[0];
  if (!addon) throw orderNotFound();
  if (!isUnpaid(addon)) throw invalidState("already paid or cancelled");
  if (hasCode(addon)) return addonJson(addon);
  requireBank(ctx);
  const expiresAt = addMs(ctx.clock(), minutes(ctx.settings.times.addonKeepMinutes));
  // As with ticket orders, the provider is asked before the write starts.
  const qr = await ctx.qr.make(ctx, addon.code, addon.total_vnd, expiresAt);
  await withTx(ctx.pool, async (tx) => {
    // Two screens may ask at once: the first code stays.
    if (hasCode(await lockUnpaid(ctx, tx, id))) return;
    await tx.query(
      `UPDATE addon_orders SET status = 'awaiting_payment', payment_method = 'qr', expires_at = $2,
         bank_qr_payload = $3, bank_transfer_note = $4 WHERE id = $1`,
      [id, expiresAt, qr.payload, qr.note],
    );
    await keepRequest(ctx, tx, { addonId: id }, qr);
    queueAddon(ctx, tx, id);
  });
  return addonJson(await readAddon(ctx.pool, id));
}

export async function confirmAddonCash(ctx: Ctx, id: string): Promise<AddonOrder> {
  await withTx(ctx.pool, async (tx) => {
    const shift = await lockOpenShift(ctx, tx);
    if (!shift) throw noOpenShift();
    const addon = await lockUnpaid(ctx, tx, id);
    await markAddonPaid(ctx, tx, addon, "cash");
    await addCashEntry(ctx, tx, shift.id, addon.total_vnd, "addon", id);
    queueShiftState(ctx, tx);
  });
  return addonJson(await readAddon(ctx.pool, id));
}

export async function cancelAddon(ctx: Ctx, id: string, reason: string): Promise<AddonOrder> {
  await withTx(ctx.pool, async (tx) => {
    await lockUnpaid(ctx, tx, id);
    await tx.query("UPDATE addon_orders SET status = 'cancelled', cancel_reason = $2 WHERE id = $1", [id, reason]);
    queueAddon(ctx, tx, id);
  });
  return addonJson(await readAddon(ctx.pool, id));
}

/** The code is too old to scan. The order stays on the board, where staff show a new one, take cash or cancel. */
export async function expireAddonQrs(ctx: Ctx): Promise<number> {
  return withTx(ctx.pool, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      `UPDATE addon_orders SET status = 'awaiting_cash', payment_method = 'cash'
        WHERE id IN (SELECT id FROM addon_orders
                      WHERE shop_code = $1 AND status = 'awaiting_payment' AND expires_at <= $2 FOR UPDATE SKIP LOCKED)
        RETURNING id`,
      [ctx.settings.shop.code, ctx.clock()],
    );
    for (const { id } of rows) queueAddon(ctx, tx, id);
    return rows.length;
  });
}
