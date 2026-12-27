import { liveReshoot, shotsOf } from "./addons.ts";
import { openGuard, tooManyAttempts } from "./codeGuard.ts";
import type { Ctx } from "./context.ts";
import { nextNumber, withTx, type Tx } from "./db.ts";
import { ApiError, sessionNotFound } from "./errors.ts";
import { newId, randomPin } from "./ids.ts";
import type { Lang } from "./orders.ts";
import { queueOrder } from "./orders.ts";
import { addMs, dayRange, minutes, seconds, shopDay } from "./time.ts";

export interface TicketRow {
  id: string;
  order_id: string;
  queue_number: string;
  pin: string | null;
  issued_at: Date;
  expires_at: Date;
  used_at: Date | null;
  used_by_device: string | null;
}

/** 1 gives "A001", 999 gives "A999", 1000 gives "B001". */
export function queueLabel(n: number): string {
  const letter = String.fromCharCode(65 + (Math.floor((n - 1) / 999) % 26));
  return letter + String(((n - 1) % 999) + 1).padStart(3, "0");
}

/** Creates the ticket inside the caller's write. The caller has locked the order. */
export async function issueTicket(ctx: Ctx, tx: Tx, orderId: string): Promise<TicketRow> {
  const now = ctx.clock();
  const shop = ctx.settings.shop.code;
  const day = shopDay(now);
  const queueNumber = queueLabel(await nextNumber(tx, shop, "queue", day));
  // A code that is still in use at this shop is skipped by the unique index, and one that customers
  // may come back with by the condition; just draw again.
  for (let i = 0; i < 50; i++) {
    const { rows } = await tx.query<TicketRow>(
      `INSERT INTO tickets (id, shop_code, order_id, queue_day, queue_number, pin, issued_at, expires_at)
       SELECT $1, $2, $3, $4, $5, $6, $7, $8
        WHERE NOT EXISTS (SELECT 1 FROM photo_sessions s WHERE s.shop_code = $2 AND s.return_code = $6)
       ON CONFLICT (shop_code, pin) WHERE pin IS NOT NULL DO NOTHING
       RETURNING *`,
      [
        newId("tkt"), shop, orderId, day, queueNumber, randomPin(), now,
        addMs(now, minutes(ctx.settings.times.ticketMinutes)),
      ],
    );
    if (rows[0]) return rows[0];
  }
  throw new Error("could not find a free ticket code");
}

/** A used ticket opens a booth again with a new code; the old one stays dead. The caller has locked the ticket. */
export async function giveCode(ctx: Ctx, tx: Tx, ticketId: string): Promise<TicketRow> {
  const expires = addMs(ctx.clock(), minutes(ctx.settings.times.ticketMinutes));
  for (let i = 0; i < 50; i++) {
    const { rows } = await tx.query<TicketRow>(
      `UPDATE tickets SET pin = $2, expires_at = $3, used_at = NULL, used_by_device = NULL,
                          repeat_code = NULL, repeat_order_id = NULL
        WHERE id = $1 AND pin IS DISTINCT FROM $2
          AND NOT EXISTS (SELECT 1 FROM tickets x WHERE x.shop_code = $4 AND x.pin = $2)
          AND NOT EXISTS (SELECT 1 FROM photo_sessions s WHERE s.shop_code = $4 AND s.return_code = $2)
       RETURNING *`,
      [ticketId, randomPin(), expires, ctx.settings.shop.code],
    );
    if (rows[0]) return rows[0];
  }
  throw new Error("could not find a free ticket code");
}

export interface RedeemedTicket {
  sessionId: string;
  packageId: string;
  people: number;
  lang: Lang;
  queueNumber: string;
  startedAt: string;
  /** Set when the customers come back to a session they left to pay for more photos. */
  resume: { reshootShots: number } | null;
}

export interface BoothLock {
  boothNumber: number;
  lockedUntil: string;
}

type Outcome = "ok" | "resent" | "returned" | "unknown" | "expired" | "used" | "locked";

/**
 * The customers were at the counter to pay for more photos. Their photos are on the booth they left, so
 * only that one can go on. Nothing here counts as a wrong code: whoever types it has the right one.
 */
async function comeBack(ctx: Ctx, tx: Tx, deviceId: string, code: string): Promise<{ ticketId: string; shots: number } | ApiError | null> {
  const now = ctx.clock();
  const { rows } = await tx.query<{ id: string; ticket_id: string; device_id: string }>(
    `SELECT id, ticket_id, device_id FROM photo_sessions
      WHERE shop_code = $1 AND return_code = $2 AND reopened_at IS NULL AND (away_since IS NOT NULL OR returned_at > $3)
        FOR UPDATE`,
    [ctx.settings.shop.code, code, addMs(now, -seconds(ctx.settings.times.redeemResendSeconds))],
  );
  const session = rows[0];
  if (!session) return null;
  if (session.device_id !== deviceId) return new ApiError(409, "other_booth", "the photos are on another booth");
  const reshoot = await liveReshoot(tx, session.id);
  if (reshoot && reshoot.status !== "paid") return new ApiError(409, "reshoot_not_paid", "pay at the counter first");
  await tx.query("UPDATE photo_sessions SET away_since = NULL, returned_at = coalesce(returned_at, $2) WHERE id = $1", [
    session.id,
    now,
  ]);
  return { ticketId: session.ticket_id, shots: reshoot ? shotsOf(ctx, reshoot) : 0 };
}

/**
 * A booth trades the 6-digit code for a photo session. Wrong, expired and used codes all get the
 * same answer, so someone guessing cannot tell how close they are.
 */
export async function redeemTicket(ctx: Ctx, deviceId: string, booth: number, pin: string): Promise<RedeemedTicket> {
  const shop = ctx.settings.shop.code;
  const result = await withTx(ctx.pool, async (tx): Promise<RedeemedTicket | ApiError> => {
    const now = ctx.clock();
    const guard = await openGuard(ctx, tx, deviceId);
    const log = (outcome: Outcome, ticketId: string | null = null) =>
      tx.query("INSERT INTO redeem_attempts (shop_code, device_id, at, outcome, ticket_id) VALUES ($1, $2, $3, $4, $5)", [
        shop, deviceId, now, outcome, ticketId,
      ]);

    if (guard.lockedUntil) {
      await log("locked");
      return tooManyAttempts(guard.lockedUntil, now);
    }

    const back = await comeBack(ctx, tx, deviceId, pin);
    if (back instanceof ApiError) return back;
    if (back) {
      await log("returned", back.ticketId);
      await guard.right();
      return { ...(await readSession(tx, back.ticketId)), resume: { reshootShots: back.shots } };
    }

    const ticket = (
      await tx.query<TicketRow>("SELECT * FROM tickets WHERE shop_code = $1 AND pin = $2 FOR UPDATE", [shop, pin])
    ).rows[0];

    if (ticket?.used_at) {
      const resendUntil = addMs(ticket.used_at, seconds(ctx.settings.times.redeemResendSeconds));
      if (ticket.used_by_device === deviceId && now < resendUntil) {
        await log("resent", ticket.id);
        await guard.right();
        return readSession(tx, ticket.id);
      }
    }

    if (!ticket || ticket.used_at || ticket.expires_at <= now) {
      await log(!ticket ? "unknown" : ticket.used_at ? "used" : "expired", ticket?.id ?? null);
      const until = await guard.wrong();
      if (!until) return new ApiError(404, "ticket_not_usable", "this code cannot be used");
      const lock: BoothLock = { boothNumber: booth, lockedUntil: until.toISOString() };
      tx.afterCommit(() => {
        ctx.log.warn({ deviceId, booth }, "booth locked after wrong ticket codes");
        ctx.live.toStaff("booth_lock", lock);
      });
      return tooManyAttempts(until, now);
    }

    // A full-price ticket keeps its code for the discount on another round; a discounted one earns no more.
    await tx.query(
      `UPDATE tickets t SET used_at = $2, used_by_device = $3, repeat_code = CASE WHEN o.discount_vnd = 0 THEN t.pin END
         FROM orders o WHERE t.id = $1 AND o.id = t.order_id`,
      [ticket.id, now, deviceId],
    );
    await tx.query(
      `INSERT INTO photo_sessions (id, shop_code, ticket_id, booth_number, device_id, started_at, return_code)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [newId("ses"), shop, ticket.id, booth, deviceId, now, ticket.pin],
    );
    await log("ok", ticket.id);
    await guard.right();
    queueOrder(ctx, tx, ticket.order_id);
    return readSession(tx, ticket.id);
  });
  // Returned, not thrown, inside the write: a wrong try must be saved, not rolled back.
  if (result instanceof ApiError) throw result;
  return result;
}

async function readSession(tx: Tx, ticketId: string): Promise<RedeemedTicket> {
  const { rows } = await tx.query(
    `SELECT s.id, s.started_at, t.queue_number, o.package_id, o.people, o.lang
       FROM photo_sessions s JOIN tickets t ON t.id = s.ticket_id JOIN orders o ON o.id = t.order_id
      WHERE s.ticket_id = $1 AND s.reopened_at IS NULL`,
    [ticketId],
  );
  const r = rows[0];
  return {
    sessionId: r.id,
    packageId: r.package_id,
    people: r.people,
    lang: r.lang,
    queueNumber: r.queue_number,
    startedAt: r.started_at.toISOString(),
    resume: null,
  };
}

export interface SessionState {
  sessionId: string;
  reopenedAt: string | null;
}

/** A booth that was off asks whether staff opened the ticket again for another booth meanwhile. */
export async function sessionState(ctx: Ctx, deviceId: string, sessionId: string): Promise<SessionState> {
  const { rows } = await ctx.pool.query<{ reopened_at: Date | null }>(
    "SELECT reopened_at FROM photo_sessions WHERE shop_code = $1 AND id = $2 AND device_id = $3",
    [ctx.settings.shop.code, sessionId, deviceId],
  );
  if (!rows[0]) throw sessionNotFound();
  return { sessionId, reopenedAt: rows[0].reopened_at?.toISOString() ?? null };
}

/** Booths that are locked right now, for a board that has just connected. */
export async function activeBoothLocks(ctx: Ctx): Promise<BoothLock[]> {
  const { rows } = await ctx.pool.query<{ device_id: string; locked_until: Date }>(
    "SELECT device_id, locked_until FROM booth_guards WHERE shop_code = $1 AND locked_until > $2",
    [ctx.settings.shop.code, ctx.clock()],
  );
  return rows.flatMap((r) => {
    const boothNumber = ctx.settings.boothDevices[r.device_id];
    return boothNumber ? [{ boothNumber, lockedUntil: r.locked_until.toISOString() }] : [];
  });
}

/** Erases codes that can no longer be used. Only the history stays. */
export async function eraseDeadPins(ctx: Ctx): Promise<number> {
  const now = ctx.clock();
  const today = dayRange(shopDay(now))!.from;
  await ctx.pool.query("UPDATE tickets SET repeat_code = NULL WHERE shop_code = $1 AND repeat_code IS NOT NULL AND used_at < $2", [
    ctx.settings.shop.code,
    today,
  ]);
  await ctx.pool.query(
    "UPDATE photo_sessions SET return_code = NULL WHERE shop_code = $1 AND return_code IS NOT NULL AND started_at < $2",
    [ctx.settings.shop.code, today],
  );
  const { rowCount } = await ctx.pool.query(
    `UPDATE tickets SET pin = NULL
      WHERE shop_code = $1 AND pin IS NOT NULL
        AND ((used_at IS NULL AND expires_at <= $2) OR used_at <= $3)`,
    [ctx.settings.shop.code, now, addMs(now, -seconds(ctx.settings.times.redeemResendSeconds))],
  );
  return rowCount ?? 0;
}
