import type { Package } from "./catalog.ts";
import type { Ctx } from "./context.ts";
import { nextNumber, withTx, type Queryable, type Tx } from "./db.ts";
import { ApiError, invalidRequest, invalidState, noOpenShift, orderNotFound } from "./errors.ts";
import { newId } from "./ids.ts";
import { keepRequest, requireBank, type IssuedQr } from "./qr.ts";
import { checkRepeatCode, repeatPrice, takeRepeatDiscount } from "./repeat.ts";
import { addCashEntry, lockOpenShift, queueShiftState } from "./shifts.ts";
import { issueTicket, type TicketRow } from "./tickets.ts";
import { addMs, dayRange, minutes, shopDay } from "./time.ts";

export type OrderStatus =
  | "awaiting_payment" | "awaiting_cash" | "paid" | "paid_late"
  | "duplicate" | "wrong_amount" | "expired" | "cancelled";
export type NeedsReason = "awaiting_cash" | "late_no_ticket" | "wrong_amount" | "duplicate";
export type Lang = "vi" | "en";

export interface OrderRow {
  id: string;
  shop_code: string;
  code: string;
  source: "ipad" | "manual";
  device_id: string | null;
  status: OrderStatus;
  method: "bank" | "cash";
  package_id: string;
  people: number;
  amount_vnd: number;
  discount_vnd: number;
  lang: Lang;
  zalo_phone: string | null;
  zalo: "none" | "queued" | "sent" | "failed";
  created_at: Date;
  expires_at: Date;
  bank_qr_payload: string | null;
  bank_transfer_note: string | null;
  bank_expires_at: Date | null;
  needs_action: boolean;
  needs_action_reason: NeedsReason | null;
}

interface OrderView extends OrderRow {
  ticket: {
    queueNumber: string;
    pin: string | null;
    issuedAt: string;
    expiresAt: string;
    usedAt: string | null;
    usedByBooth: number | null;
  } | null;
  payments: { amountVnd: number; at: string; ref: string }[];
  history: { at: string; action: string; note: string | null; by: string | null }[];
}

const STAFF = "staff-board";

const VIEW_SQL = `
  SELECT o.*,
    (SELECT json_build_object('queueNumber', t.queue_number, 'pin', t.pin, 'issuedAt', t.issued_at,
                              'expiresAt', t.expires_at, 'usedAt', t.used_at, 'usedByBooth', s.booth_number)
       FROM tickets t LEFT JOIN photo_sessions s ON s.ticket_id = t.id AND s.reopened_at IS NULL
      WHERE t.order_id = o.id) AS ticket,
    (SELECT coalesce(json_agg(json_build_object('amountVnd', b.amount_vnd, 'at', b.paid_at, 'ref', b.provider_ref)
                              ORDER BY b.received_at, b.id), '[]')
       FROM bank_transfers b WHERE b.order_id = o.id) AS payments,
    (SELECT coalesce(json_agg(json_build_object('at', h.at, 'action', h.action, 'note', h.note, 'by', h.by_whom)
                              ORDER BY h.id), '[]')
       FROM order_history h WHERE h.order_id = o.id) AS history
  FROM orders o`;

async function viewOrder(q: Queryable, shopCode: string, id: string): Promise<OrderView | null> {
  const { rows } = await q.query<OrderView>(`${VIEW_SQL} WHERE o.shop_code = $1 AND o.id = $2`, [shopCode, id]);
  return rows[0] ?? null;
}

const iso = (text: string) => new Date(text).toISOString();

const bankJson = (o: OrderRow) =>
  o.bank_qr_payload
    ? {
        qrPayload: o.bank_qr_payload,
        transferNote: o.bank_transfer_note,
        expiresAt: o.bank_expires_at!.toISOString(),
      }
    : null;

/** What the ticket page sees. The PIN is here because the customer reads it on the iPad. */
function posJson(o: OrderView) {
  const t = o.ticket;
  return {
    id: o.id,
    code: o.code,
    status: o.status,
    method: o.method,
    packageId: o.package_id,
    people: o.people,
    amountVnd: o.amount_vnd,
    discountVnd: o.discount_vnd,
    lang: o.lang,
    zaloPhone: o.zalo_phone,
    createdAt: o.created_at.toISOString(),
    expiresAt: o.expires_at.toISOString(),
    bank: bankJson(o),
    // The code is erased after use or expiry, and a ticket without its code is no use on the iPad.
    ticket: t?.pin
      ? { queueNumber: t.queueNumber, pin: t.pin, issuedAt: iso(t.issuedAt), expiresAt: iso(t.expiresAt) }
      : null,
  };
}

/** 84912345678 becomes "0912 *** 678": staff can recognise a number but not collect it. */
export function maskPhone(phone: string | null): string | null {
  if (!phone) return null;
  const local = `0${phone.slice(2)}`;
  return `${local.slice(0, 4)} *** ${local.slice(-3)}`;
}

/** What the staff board sees: never the PIN, never the full phone number. */
function staffJson(o: OrderView) {
  const t = o.ticket;
  return {
    id: o.id,
    code: o.code,
    shopCode: o.shop_code,
    source: o.source,
    deviceId: o.device_id,
    status: o.status,
    method: o.method,
    packageId: o.package_id,
    people: o.people,
    amountVnd: o.amount_vnd,
    discountVnd: o.discount_vnd,
    lang: o.lang,
    zaloPhone: maskPhone(o.zalo_phone),
    zalo: o.zalo,
    createdAt: o.created_at.toISOString(),
    expiresAt: o.expires_at.toISOString(),
    // The customer of a hand-sold order scans it on the staff screen, and only while it waits for the money.
    bank: o.source === "manual" && o.status === "awaiting_payment" ? bankJson(o) : null,
    payments: o.payments.map((p) => ({ ...p, at: iso(p.at) })),
    ticket: t
      ? {
          queueNumber: t.queueNumber,
          issuedAt: iso(t.issuedAt),
          expiresAt: iso(t.expiresAt),
          usedAt: t.usedAt ? iso(t.usedAt) : null,
          usedByBooth: t.usedByBooth,
        }
      : null,
    needsAction: o.needs_action,
    needsActionReason: o.needs_action_reason,
    history: o.history.map((h) => ({ ...h, at: iso(h.at) })),
  };
}

export type PosOrder = ReturnType<typeof posJson>;
export type StaffOrder = ReturnType<typeof staffJson>;

/** After the write is saved, sends the order's current state to the staff board and to its iPad. */
export function queueOrder(ctx: Ctx, tx: Tx, id: string): void {
  tx.afterCommit(() =>
    ctx.live.enqueue(async () => {
      const o = await viewOrder(ctx.pool, ctx.settings.shop.code, id);
      if (!o) return;
      ctx.live.toStaff("order", staffJson(o));
      if (o.device_id) ctx.live.toPos(o.device_id, "order", posJson(o));
    }),
  );
}

export async function lockOrder(ctx: Ctx, tx: Tx, id: string): Promise<OrderRow> {
  const { rows } = await tx.query<OrderRow>("SELECT * FROM orders WHERE shop_code = $1 AND id = $2 FOR UPDATE", [
    ctx.settings.shop.code,
    id,
  ]);
  if (!rows[0]) throw orderNotFound();
  return rows[0];
}

export async function addHistory(
  ctx: Ctx,
  tx: Tx,
  orderId: string,
  action: string,
  note: string | null = null,
  by: string | null = null,
): Promise<void> {
  await tx.query(
    "INSERT INTO order_history (shop_code, order_id, at, action, note, by_whom) VALUES ($1, $2, $3, $4, $5, $6)",
    [ctx.settings.shop.code, orderId, ctx.clock(), action, note, by],
  );
}

export async function setStatus(tx: Tx, id: string, status: OrderStatus, reason: NeedsReason | null): Promise<void> {
  await tx.query("UPDATE orders SET status = $2, needs_action = $3, needs_action_reason = $4 WHERE id = $1", [
    id,
    status,
    reason !== null,
    reason,
  ]);
}

async function hasTicket(tx: Tx, orderId: string): Promise<boolean> {
  return (await tx.query("SELECT 1 FROM tickets WHERE order_id = $1", [orderId])).rowCount === 1;
}

/** "DL1-007": the shop part keeps codes unique across a chain. */
async function nextOrderCode(ctx: Ctx, tx: Queryable): Promise<{ number: number; code: string }> {
  const { code: shopCode, orderCodePrefix } = ctx.settings.shop;
  const number = await nextNumber(tx, shopCode, "order");
  return { number, code: `${orderCodePrefix}-${String(number).padStart(3, "0")}` };
}

/** The iPad stops showing a code long before the order stops waiting. */
const qrExpiry = (ctx: Ctx) => addMs(ctx.clock(), minutes(ctx.settings.times.qrMinutes));

function findPackage(ctx: Ctx, packageId: string, people: number) {
  const pkg = ctx.catalog.packages.packages.find((p) => p.id === packageId);
  if (!pkg) throw invalidRequest("unknown package");
  if (people > (pkg.maxPeople ?? ctx.settings.defaultMaxPeople)) throw invalidRequest("too many people");
  return pkg;
}

interface NewOrder {
  id: string;
  number: number;
  code: string;
  source: OrderRow["source"];
  deviceId: string | null;
  status: "awaiting_payment" | "awaiting_cash" | "paid";
  method: "bank" | "cash";
  pkg: Package;
  people: number;
  amountVnd: number;
  lang: Lang;
  /** Only with the customer's consent. */
  phone: string | null;
  createdAt: Date;
  expiresAt: Date;
  qr: IssuedQr | null;
  repeatCode?: string;
  note: string | null;
  by: string | null;
}

async function insertOrder(ctx: Ctx, tx: Tx, o: NewOrder): Promise<void> {
  const waitsForCash = o.status === "awaiting_cash";
  await tx.query(
    `INSERT INTO orders (id, shop_code, number, code, source, device_id, status, method, package_id, people,
       amount_vnd, lang, zalo_phone, zalo_consent_at, created_at, expires_at,
       bank_qr_payload, bank_transfer_note, bank_expires_at, needs_action, needs_action_reason, discount_vnd)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)`,
    [
      o.id, ctx.settings.shop.code, o.number, o.code, o.source, o.deviceId, o.status, o.method, o.pkg.id, o.people,
      o.amountVnd, o.lang, o.phone, o.phone ? o.createdAt : null, o.createdAt, o.expiresAt,
      o.qr?.payload ?? null, o.qr?.note ?? null, o.qr ? qrExpiry(ctx) : null,
      waitsForCash, waitsForCash ? "awaiting_cash" : null, o.pkg.priceVnd - o.amountVnd,
    ],
  );
  if (o.repeatCode) await takeRepeatDiscount(ctx, tx, o.repeatCode, o.id);
  if (o.qr) await keepRequest(ctx, tx, { orderId: o.id }, o.qr);
  await addHistory(ctx, tx, o.id, "created", o.note, o.by);
  queueOrder(ctx, tx, o.id);
}

export interface CreateOrder {
  packageId: string;
  people: number;
  zaloPhone: string | null;
  zaloConsent: boolean;
  lang: Lang;
  method: "bank" | "cash";
  /** Code of a ticket used earlier the same day, for the discount on another round. */
  repeatCode?: string;
}

export async function createOrder(ctx: Ctx, deviceId: string, req: CreateOrder): Promise<PosOrder> {
  if (req.method === "bank") requireBank(ctx);
  const pkg = findPackage(ctx, req.packageId, req.people);
  if (req.repeatCode) await checkRepeatCode(ctx, deviceId, req.repeatCode);
  const amountVnd = req.repeatCode ? repeatPrice(ctx, pkg) : pkg.priceVnd;
  const createdAt = ctx.clock();
  const expiresAt = addMs(createdAt, minutes(ctx.settings.times.orderKeepMinutes));
  const id = newId("ord");
  const cash = req.method === "cash";
  // The provider is asked before the write starts, so a slow one never holds the database. When
  // none of them works the number is lost, which leaves a gap and nothing else.
  const { number, code } = await nextOrderCode(ctx, ctx.pool);
  const qr = cash ? null : await ctx.qr.make(ctx, code, amountVnd, expiresAt);
  await withTx(ctx.pool, (tx) =>
    insertOrder(ctx, tx, {
      id, number, code, source: "ipad", deviceId, status: cash ? "awaiting_cash" : "awaiting_payment",
      method: req.method, pkg, people: req.people, amountVnd, lang: req.lang,
      // Without consent the number is not kept at all.
      phone: req.zaloConsent ? req.zaloPhone : null,
      createdAt, expiresAt, qr, repeatCode: req.repeatCode, note: null, by: null,
    }),
  );
  return posJson((await viewOrder(ctx.pool, ctx.settings.shop.code, id))!);
}

/** An iPad only sees its own orders. */
export async function getPosOrder(ctx: Ctx, deviceId: string, id: string): Promise<PosOrder> {
  const o = await viewOrder(ctx.pool, ctx.settings.shop.code, id);
  if (!o || o.device_id !== deviceId) throw orderNotFound();
  return posJson(o);
}

async function changeOwnOrder(
  ctx: Ctx,
  deviceId: string,
  id: string,
  change: (tx: Tx, order: OrderRow) => Promise<void>,
): Promise<PosOrder> {
  await withTx(ctx.pool, async (tx) => {
    const order = await lockOrder(ctx, tx, id);
    if (order.device_id !== deviceId) throw orderNotFound();
    await change(tx, order);
  });
  return getPosOrder(ctx, deviceId, id);
}

/** Only an order that is still waiting, or that ran out of time, may change its payment way. */
const canStillPay = (o: OrderRow) =>
  o.status === "awaiting_payment" || o.status === "awaiting_cash" || o.status === "expired";

/** Customer switches to cash. The QR data stays, so a late transfer still finds this order. */
export function switchToCash(ctx: Ctx, deviceId: string, id: string): Promise<PosOrder> {
  return changeOwnOrder(ctx, deviceId, id, async (tx, order) => {
    if (!canStillPay(order) || order.status === "awaiting_cash") return;
    await tx.query("UPDATE orders SET method = 'cash', expires_at = $2 WHERE id = $1", [
      id,
      addMs(ctx.clock(), minutes(ctx.settings.times.orderKeepMinutes)),
    ]);
    await setStatus(tx, id, "awaiting_cash", "awaiting_cash");
    queueOrder(ctx, tx, id);
  });
}

/** New QR code for the same order. An order that already took money is returned unchanged. */
export async function renewOrder(ctx: Ctx, deviceId: string, id: string): Promise<PosOrder> {
  const before = await viewOrder(ctx.pool, ctx.settings.shop.code, id);
  if (!before || before.device_id !== deviceId) throw orderNotFound();
  if (!canStillPay(before)) return posJson(before);
  requireBank(ctx);
  const expiresAt = addMs(ctx.clock(), minutes(ctx.settings.times.orderKeepMinutes));
  const qr = await ctx.qr.make(ctx, before.code, before.amount_vnd, expiresAt);
  return changeOwnOrder(ctx, deviceId, id, async (tx, order) => {
    // Money may have come in while the new code was made.
    if (!canStillPay(order)) return;
    await tx.query(
      `UPDATE orders SET method = 'bank', expires_at = $2, bank_qr_payload = $3, bank_transfer_note = $4,
         bank_expires_at = $5 WHERE id = $1`,
      [id, expiresAt, qr.payload, qr.note, qrExpiry(ctx)],
    );
    await keepRequest(ctx, tx, { orderId: id }, qr);
    await setStatus(tx, id, "awaiting_payment", null);
    queueOrder(ctx, tx, id);
  });
}

/** The customer walked away. The order stays so late money still matches. */
export async function leaveOrder(ctx: Ctx, deviceId: string, id: string): Promise<void> {
  await changeOwnOrder(ctx, deviceId, id, async (tx) => {
    await addHistory(ctx, tx, id, "left");
    queueOrder(ctx, tx, id);
  }).catch((err) => {
    // Leaving an order the server no longer knows is not a problem for the iPad.
    if (!(err instanceof ApiError && err.status === 404)) throw err;
  });
}

/**
 * Orders of one day. Today's list also carries older orders that still need staff, so late money
 * for yesterday's order is never hidden.
 */
export async function listOrders(ctx: Ctx, day: string): Promise<StaffOrder[]> {
  const range = dayRange(day);
  if (!range) throw invalidRequest("day must be YYYY-MM-DD");
  const withOlder = day === shopDay(ctx.clock());
  const { rows } = await ctx.pool.query<OrderView>(
    `${VIEW_SQL}
     WHERE o.shop_code = $1
       AND ((o.created_at >= $2 AND o.created_at < $3) OR ($4 AND o.needs_action AND o.created_at < $2))
     ORDER BY o.created_at DESC, o.number DESC`,
    [ctx.settings.shop.code, range.from, range.to, withOlder],
  );
  return rows.map(staffJson);
}

export async function getStaffOrder(ctx: Ctx, id: string): Promise<StaffOrder> {
  const o = await viewOrder(ctx.pool, ctx.settings.shop.code, id);
  if (!o) throw orderNotFound();
  return staffJson(o);
}

export interface Handover {
  orderId: string;
  code: string;
  queueNumber: string;
  pin: string;
  expiresAt: string;
}
export interface OrderHandover {
  order: StaffOrder;
  handover: Handover;
}

export const handover = (order: Pick<OrderRow, "id" | "code">, t: TicketRow): Handover => ({
  orderId: order.id,
  code: order.code,
  queueNumber: t.queue_number,
  pin: t.pin!,
  expiresAt: t.expires_at.toISOString(),
});

/** Staff took the cash: the order is paid, the drawer goes up and the ticket comes out, as one write. */
export async function confirmCash(ctx: Ctx, id: string): Promise<OrderHandover> {
  const given = await withTx(ctx.pool, async (tx) => {
    const shift = await lockOpenShift(ctx, tx);
    if (!shift) throw noOpenShift();
    const order = await lockOrder(ctx, tx, id);
    if (order.status !== "awaiting_cash" || order.expires_at <= ctx.clock()) throw invalidState("not awaiting cash");
    await setStatus(tx, id, "paid", null);
    await addHistory(ctx, tx, id, "cash_confirmed", null, STAFF);
    await addCashEntry(ctx, tx, shift.id, order.amount_vnd, "ticket_order", id);
    const ticket = await issueTicket(ctx, tx, id);
    queueOrder(ctx, tx, id);
    queueShiftState(ctx, tx);
    return handover(order, ticket);
  });
  return { order: await getStaffOrder(ctx, id), handover: given };
}

/** Staff decide that late or wrong-amount money is good enough for a ticket. */
export async function issueTicketByStaff(ctx: Ctx, id: string, note: string): Promise<OrderHandover> {
  const given = await withTx(ctx.pool, async (tx) => {
    const order = await lockOrder(ctx, tx, id);
    if ((order.status !== "paid_late" && order.status !== "wrong_amount") || (await hasTicket(tx, id))) {
      throw invalidState("this order cannot get a ticket this way");
    }
    await setStatus(tx, id, "paid", null);
    await addHistory(ctx, tx, id, "ticket_issued", note, STAFF);
    const ticket = await issueTicket(ctx, tx, id);
    queueOrder(ctx, tx, id);
    return handover(order, ticket);
  });
  return { order: await getStaffOrder(ctx, id), handover: given };
}

export async function resolveOrder(ctx: Ctx, id: string, note: string): Promise<StaffOrder> {
  await withTx(ctx.pool, async (tx) => {
    const order = await lockOrder(ctx, tx, id);
    const handled = order.status === "duplicate" || (order.status === "wrong_amount" && (await hasTicket(tx, id)));
    if (!order.needs_action || !handled) throw invalidState("nothing to handle");
    await setStatus(tx, id, order.status, null);
    await addHistory(ctx, tx, id, "resolved", note, STAFF);
    queueOrder(ctx, tx, id);
  });
  return getStaffOrder(ctx, id);
}

export async function cancelOrder(ctx: Ctx, id: string, note: string): Promise<StaffOrder> {
  await withTx(ctx.pool, async (tx) => {
    const order = await lockOrder(ctx, tx, id);
    if (order.status === "expired" || order.status === "cancelled" || (await hasTicket(tx, id))) {
      throw invalidState("this order cannot be cancelled");
    }
    await setStatus(tx, id, "cancelled", null);
    await addHistory(ctx, tx, id, "cancelled", note, STAFF);
    queueOrder(ctx, tx, id);
  });
  return getStaffOrder(ctx, id);
}

/** Shows the code again at the counter, and leaves a trace that someone looked. */
export function revealPin(ctx: Ctx, id: string): Promise<Handover> {
  return withTx(ctx.pool, async (tx) => {
    const order = await lockOrder(ctx, tx, id);
    const { rows } = await tx.query<TicketRow>(
      "SELECT * FROM tickets WHERE order_id = $1 AND pin IS NOT NULL AND used_at IS NULL AND expires_at > $2",
      [id, ctx.clock()],
    );
    if (!rows[0]) throw invalidState("no usable ticket");
    await addHistory(ctx, tx, id, "pin_revealed", null, STAFF);
    queueOrder(ctx, tx, id);
    return handover(order, rows[0]);
  });
}

export interface ManualTicket {
  packageId: string;
  people: number;
  note: string | null;
  /** Missing means cash. */
  method?: "cash" | "bank";
  repeatCode?: string;
}

/**
 * Ticket sold at the counter. Cash is in the drawer already, so the ticket comes at once. A transfer
 * waits like an order from an iPad, and the money rules issue its ticket.
 */
export async function manualTicket(
  ctx: Ctx,
  deviceId: string,
  req: ManualTicket,
): Promise<{ order: StaffOrder; handover: Handover | null }> {
  const method = req.method ?? "cash";
  if (method === "bank") requireBank(ctx);
  const pkg = findPackage(ctx, req.packageId, req.people);
  if (req.repeatCode) await checkRepeatCode(ctx, deviceId, req.repeatCode);
  const id = newId("ord");
  const createdAt = ctx.clock();
  const order = {
    id, source: "manual", deviceId: null, method, pkg, people: req.people,
    amountVnd: req.repeatCode ? repeatPrice(ctx, pkg) : pkg.priceVnd,
    lang: "vi", phone: null, createdAt,
    expiresAt: addMs(createdAt, minutes(ctx.settings.times.orderKeepMinutes)),
    repeatCode: req.repeatCode, note: req.note, by: STAFF,
  } as const;
  const given = method === "bank" ? await waitForTransfer(ctx, order) : await sellForCash(ctx, order);
  return { order: await getStaffOrder(ctx, id), handover: given };
}

type HandSold = Omit<NewOrder, "number" | "code" | "status" | "qr">;

async function waitForTransfer(ctx: Ctx, order: HandSold): Promise<null> {
  const { number, code } = await nextOrderCode(ctx, ctx.pool);
  const qr = await ctx.qr.make(ctx, code, order.amountVnd, order.expiresAt);
  await withTx(ctx.pool, (tx) => insertOrder(ctx, tx, { ...order, number, code, status: "awaiting_payment", qr }));
  return null;
}

function sellForCash(ctx: Ctx, order: HandSold): Promise<Handover> {
  return withTx(ctx.pool, async (tx) => {
    const shift = await lockOpenShift(ctx, tx);
    if (!shift) throw noOpenShift();
    const { number, code } = await nextOrderCode(ctx, tx);
    await insertOrder(ctx, tx, { ...order, number, code, status: "paid", qr: null });
    await addCashEntry(ctx, tx, shift.id, order.amountVnd, "manual_ticket", order.id);
    const ticket = await issueTicket(ctx, tx, order.id);
    queueShiftState(ctx, tx);
    return handover({ id: order.id, code }, ticket);
  });
}

/** Closes orders nobody paid for in time. Money that arrives later still finds them. */
export async function expireOrders(ctx: Ctx): Promise<number> {
  return withTx(ctx.pool, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      `UPDATE orders SET status = 'expired', needs_action = false, needs_action_reason = NULL
        WHERE id IN (SELECT id FROM orders
                      WHERE shop_code = $1 AND status IN ('awaiting_payment', 'awaiting_cash') AND expires_at <= $2
                      FOR UPDATE SKIP LOCKED)
        RETURNING id`,
      [ctx.settings.shop.code, ctx.clock()],
    );
    for (const { id } of rows) {
      await addHistory(ctx, tx, id, "expired");
      queueOrder(ctx, tx, id);
    }
    return rows.length;
  });
}
