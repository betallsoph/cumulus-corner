import { findPackage } from "./catalog.ts";
import type { Ctx } from "./context.ts";
import { nextNumber, withTx, type Queryable, type Tx } from "./db.ts";
import { ApiError, invalidRequest, invalidState, noOpenShift, orderNotFound, sessionNotFound } from "./errors.ts";
import { newId } from "./ids.ts";
import { addCashEntry, lockOpenShift, queueShiftState } from "./shifts.ts";
import { addMs, dayRange, minutes } from "./time.ts";
import { vietQr } from "./vietqr.ts";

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

/** Shown on the staff board when a QR add-on runs out of time, so it is in Vietnamese. */
const EXPIRED_REASON = "Hết giờ chờ chuyển khoản";
/** Same place, for a reshoot the customer started over, for example to pay in cash instead. */
const REPLACED_REASON = "Khách đặt lại đơn chụp lại";

/** One more round of shots. Priced by the package of the session, so it is not in addons.json. */
const RESHOOT = "reshoot";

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
  paymentMethod: "cash" | "qr";
  sessionId?: string;
}

/** Locks the session, so two orders for it are made one at a time. */
async function lockSession(ctx: Ctx, tx: Tx, deviceId: string, sessionId: string): Promise<{ packageId: string }> {
  const { rows } = await tx.query<{ package_id: string }>(
    `SELECT o.package_id
       FROM photo_sessions s JOIN tickets t ON t.id = s.ticket_id JOIN orders o ON o.id = t.order_id
      WHERE s.shop_code = $1 AND s.id = $2 AND s.device_id = $3 FOR UPDATE OF s`,
    [ctx.settings.shop.code, sessionId, deviceId],
  );
  if (!rows[0]) throw sessionNotFound();
  return { packageId: rows[0].package_id };
}

/** A session pays for one reshoot. An unpaid order for it gives way to the new one. */
async function makeRoomForReshoot(ctx: Ctx, tx: Tx, sessionId: string): Promise<void> {
  const { rows } = await tx.query<{ id: string; status: AddonRow["status"] }>(
    `SELECT id, status FROM addon_orders
      WHERE session_id = $1 AND status <> 'cancelled' AND items @> $2 FOR UPDATE`,
    [sessionId, JSON.stringify([{ id: RESHOOT }])],
  );
  if (!rows[0]) return;
  if (rows[0].status === "paid") throw invalidState("this session already has a paid reshoot");
  await tx.query("UPDATE addon_orders SET status = 'cancelled', cancel_reason = $2 WHERE id = $1", [
    rows[0].id,
    REPLACED_REASON,
  ]);
  queueAddon(ctx, tx, rows[0].id);
}

export async function createAddon(ctx: Ctx, deviceId: string, req: CreateAddon): Promise<AddonOrder> {
  const booth = boothNumber(ctx, deviceId);
  if (req.paymentMethod === "qr" && !ctx.settings.bank.enabled) {
    throw new ApiError(503, "payment_offline", "bank payment is off");
  }
  // The same item listed twice counts together, so the limit per order cannot be stepped around.
  const wanted = new Map<string, number>();
  for (const { id, quantity } of req.items) wanted.set(id, (wanted.get(id) ?? 0) + quantity);
  const isReshoot = wanted.has(RESHOOT);
  if (isReshoot && (wanted.size > 1 || wanted.get(RESHOOT) !== 1)) throw invalidRequest("a reshoot is ordered alone, once");
  if (isReshoot && !req.sessionId) throw invalidRequest("a reshoot needs a session");
  const price = (id: string, quantity: number, packageId: string | null) => {
    if (id === RESHOOT) return findPackage(ctx.catalog, packageId!).reshootPriceVnd;
    const item = ctx.catalog.addons.items.find((i) => i.id === id);
    if (!item) throw invalidRequest("unknown add-on");
    if (quantity > item.maxPerOrder) throw invalidRequest("too many of one add-on");
    return item.priceVnd * quantity;
  };
  const now = ctx.clock();
  const id = newId("add");
  const row = await withTx(ctx.pool, async (tx) => {
    const session = req.sessionId ? await lockSession(ctx, tx, deviceId, req.sessionId) : null;
    const items = [...wanted].map(([itemId, quantity]) => ({
      id: itemId,
      quantity,
      amountVnd: price(itemId, quantity, session?.packageId ?? null),
    }));
    const total = items.reduce((sum, i) => sum + i.amountVnd, 0);
    if (isReshoot) await makeRoomForReshoot(ctx, tx, req.sessionId!);
    const { code: shop, orderCodePrefix } = ctx.settings.shop;
    const number = await nextNumber(tx, shop, "addon");
    // The M (for "mua thêm") keeps add-on codes apart from ticket codes in transfer notes.
    const code = `${orderCodePrefix}-M${String(number).padStart(3, "0")}`;
    const qr = req.paymentMethod === "qr";
    const note = `${code} Cumulus`;
    const { rows } = await tx.query<AddonRow>(
      `INSERT INTO addon_orders (id, shop_code, number, code, booth_number, device_id, items, total_vnd, payment_method,
         status, created_at, expires_at, bank_qr_payload, bank_transfer_note, session_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING *`,
      [
        id, shop, number, code, booth, deviceId, JSON.stringify(items), total, req.paymentMethod,
        qr ? "awaiting_payment" : "awaiting_cash", now, addMs(now, minutes(ctx.settings.times.addonKeepMinutes)),
        qr ? vietQr(ctx.settings.bank.account, total, note) : null, qr ? note : null, req.sessionId ?? null,
      ],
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

/** Paid: prints join the print queue and digital files unlock. */
export async function markAddonPaid(ctx: Ctx, tx: Tx, addon: AddonRow): Promise<void> {
  const has = (itemId: string) => addon.items.some((i) => i.id === itemId);
  await tx.query(
    "UPDATE addon_orders SET status = 'paid', paid_at = $2, print_state = $3, digital_unlocked = $4 WHERE id = $1",
    [addon.id, ctx.clock(), has("extra_print") ? "waiting_to_print" : "none", has("digital_upgrade")],
  );
  queueAddon(ctx, tx, addon.id);
}

async function lockAddon(ctx: Ctx, tx: Tx, id: string): Promise<AddonRow> {
  const { rows } = await tx.query<AddonRow>("SELECT * FROM addon_orders WHERE shop_code = $1 AND id = $2 FOR UPDATE", [
    ctx.settings.shop.code,
    id,
  ]);
  if (!rows[0]) throw orderNotFound();
  if (rows[0].status !== "awaiting_cash") throw invalidState("not awaiting cash");
  return rows[0];
}

export async function confirmAddonCash(ctx: Ctx, id: string): Promise<AddonOrder> {
  await withTx(ctx.pool, async (tx) => {
    const shift = await lockOpenShift(ctx, tx);
    if (!shift) throw noOpenShift();
    const addon = await lockAddon(ctx, tx, id);
    await markAddonPaid(ctx, tx, addon);
    await addCashEntry(ctx, tx, shift.id, addon.total_vnd, "addon", id);
    queueShiftState(ctx, tx);
  });
  return addonJson(await readAddon(ctx.pool, id));
}

export async function cancelAddon(ctx: Ctx, id: string, reason: string): Promise<AddonOrder> {
  await withTx(ctx.pool, async (tx) => {
    await lockAddon(ctx, tx, id);
    await tx.query("UPDATE addon_orders SET status = 'cancelled', cancel_reason = $2 WHERE id = $1", [id, reason]);
    queueAddon(ctx, tx, id);
  });
  return addonJson(await readAddon(ctx.pool, id));
}

/** QR add-ons nobody paid for in time. Cash ones stay on the board until staff decide. */
export async function expireAddons(ctx: Ctx): Promise<number> {
  return withTx(ctx.pool, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      `UPDATE addon_orders SET status = 'cancelled', cancel_reason = $3
        WHERE id IN (SELECT id FROM addon_orders
                      WHERE shop_code = $1 AND status = 'awaiting_payment' AND expires_at <= $2 FOR UPDATE SKIP LOCKED)
        RETURNING id`,
      [ctx.settings.shop.code, ctx.clock(), EXPIRED_REASON],
    );
    for (const { id } of rows) queueAddon(ctx, tx, id);
    return rows.length;
  });
}
