import { findPackage, type Package } from "./catalog.ts";
import type { Ctx } from "./context.ts";
import { nextNumber, withTx, type Tx } from "./db.ts";
import { ApiError } from "./errors.ts";
import { newId, randomPin } from "./ids.ts";
import type { Lang } from "./orders.ts";
import { queueOrder } from "./orders.ts";
import { addMs, minutes, seconds, shopDay } from "./time.ts";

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
  // A code that is still in use at this shop is skipped by the unique index; just draw again.
  for (let i = 0; i < 50; i++) {
    const { rows } = await tx.query<TicketRow>(
      `INSERT INTO tickets (id, shop_code, order_id, queue_day, queue_number, pin, issued_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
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

export interface RedeemedTicket {
  sessionId: string;
  packageId: string;
  people: number;
  lang: Lang;
  queueNumber: string;
  startedAt: string;
  package: Package;
}

export interface BoothLock {
  boothNumber: number;
  lockedUntil: string;
}

type Outcome = "ok" | "resent" | "unknown" | "expired" | "used" | "locked";

/**
 * A booth trades the 6-digit code for a photo session. Wrong, expired and used codes all get the
 * same answer, so someone guessing cannot tell how close they are.
 */
export async function redeemTicket(ctx: Ctx, deviceId: string, booth: number, pin: string): Promise<RedeemedTicket> {
  const shop = ctx.settings.shop.code;
  const result = await withTx(ctx.pool, async (tx): Promise<RedeemedTicket | ApiError> => {
    const now = ctx.clock();
    // Locking the booth's own row makes its attempts count one at a time.
    await tx.query("INSERT INTO booth_guards (shop_code, device_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [
      shop,
      deviceId,
    ]);
    const guard = (
      await tx.query<{ wrong_count: number; locked_until: Date | null }>(
        "SELECT wrong_count, locked_until FROM booth_guards WHERE shop_code = $1 AND device_id = $2 FOR UPDATE",
        [shop, deviceId],
      )
    ).rows[0]!;
    const log = (outcome: Outcome, ticketId: string | null = null) =>
      tx.query("INSERT INTO redeem_attempts (shop_code, device_id, at, outcome, ticket_id) VALUES ($1, $2, $3, $4, $5)", [
        shop, deviceId, now, outcome, ticketId,
      ]);
    const setGuard = (wrongCount: number, lockedUntil: Date | null) =>
      tx.query("UPDATE booth_guards SET wrong_count = $3, locked_until = $4 WHERE shop_code = $1 AND device_id = $2", [
        shop, deviceId, wrongCount, lockedUntil,
      ]);

    if (guard.locked_until && guard.locked_until > now) {
      await log("locked");
      return tooManyAttempts(guard.locked_until, now);
    }

    const ticket = (
      await tx.query<TicketRow>("SELECT * FROM tickets WHERE shop_code = $1 AND pin = $2 FOR UPDATE", [shop, pin])
    ).rows[0];

    if (ticket?.used_at) {
      const resendUntil = addMs(ticket.used_at, seconds(ctx.settings.times.redeemResendSeconds));
      if (ticket.used_by_device === deviceId && now < resendUntil) {
        await log("resent", ticket.id);
        await setGuard(0, null);
        return readSession(ctx, tx, ticket.id);
      }
    }

    if (!ticket || ticket.used_at || ticket.expires_at <= now) {
      await log(!ticket ? "unknown" : ticket.used_at ? "used" : "expired", ticket?.id ?? null);
      const wrong = guard.wrong_count + 1;
      if (wrong < ctx.settings.codeGuard.maxWrong) {
        await setGuard(wrong, null);
        return new ApiError(404, "ticket_not_usable", "this code cannot be used");
      }
      const until = addMs(now, minutes(ctx.settings.codeGuard.lockMinutes));
      await setGuard(0, until);
      const lock: BoothLock = { boothNumber: booth, lockedUntil: until.toISOString() };
      tx.afterCommit(() => {
        ctx.log.warn({ deviceId, booth }, "booth locked after wrong ticket codes");
        ctx.live.toStaff("booth_lock", lock);
      });
      return tooManyAttempts(until, now);
    }

    await tx.query("UPDATE tickets SET used_at = $2, used_by_device = $3 WHERE id = $1", [ticket.id, now, deviceId]);
    await tx.query(
      `INSERT INTO photo_sessions (id, shop_code, ticket_id, booth_number, device_id, started_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [newId("ses"), shop, ticket.id, booth, deviceId, now],
    );
    await log("ok", ticket.id);
    await setGuard(0, null);
    queueOrder(ctx, tx, ticket.order_id);
    return readSession(ctx, tx, ticket.id);
  });
  // Returned, not thrown, inside the write: a wrong try must be saved, not rolled back.
  if (result instanceof ApiError) throw result;
  return result;
}

function tooManyAttempts(until: Date, now: Date): ApiError {
  const wait = Math.max(1, Math.ceil((until.getTime() - now.getTime()) / 1000));
  return new ApiError(429, "too_many_attempts", "too many wrong codes, wait before trying again", wait);
}

async function readSession(ctx: Ctx, tx: Tx, ticketId: string): Promise<RedeemedTicket> {
  const { rows } = await tx.query(
    `SELECT s.id, s.started_at, t.queue_number, o.package_id, o.people, o.lang
       FROM photo_sessions s JOIN tickets t ON t.id = s.ticket_id JOIN orders o ON o.id = t.order_id
      WHERE s.ticket_id = $1`,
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
    package: findPackage(ctx.catalog, r.package_id),
  };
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
  const { rowCount } = await ctx.pool.query(
    `UPDATE tickets SET pin = NULL
      WHERE shop_code = $1 AND pin IS NOT NULL
        AND ((used_at IS NULL AND expires_at <= $2) OR used_at <= $3)`,
    [ctx.settings.shop.code, now, addMs(now, -seconds(ctx.settings.times.redeemResendSeconds))],
  );
  return rowCount ?? 0;
}
