import type { Ctx } from "./context.ts";
import type { Tx } from "./db.ts";
import { ApiError } from "./errors.ts";
import { addMs, minutes } from "./time.ts";

/** Counts the wrong codes a device sends in a row, and locks it for a while after too many. */
export interface CodeGuard {
  /** Set while the device may not try. */
  lockedUntil: Date | null;
  right(): Promise<void>;
  /** Gives back until when the device is locked, or null when it may try again. */
  wrong(): Promise<Date | null>;
}

/** Locks the device's own row, so its attempts count one at a time. */
export async function openGuard(ctx: Ctx, tx: Tx, deviceId: string): Promise<CodeGuard> {
  const shop = ctx.settings.shop.code;
  const now = ctx.clock();
  await tx.query("INSERT INTO booth_guards (shop_code, device_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [
    shop,
    deviceId,
  ]);
  const row = (
    await tx.query<{ wrong_count: number; locked_until: Date | null }>(
      "SELECT wrong_count, locked_until FROM booth_guards WHERE shop_code = $1 AND device_id = $2 FOR UPDATE",
      [shop, deviceId],
    )
  ).rows[0]!;
  const save = (wrongCount: number, lockedUntil: Date | null) =>
    tx.query("UPDATE booth_guards SET wrong_count = $3, locked_until = $4 WHERE shop_code = $1 AND device_id = $2", [
      shop, deviceId, wrongCount, lockedUntil,
    ]);
  return {
    lockedUntil: row.locked_until && row.locked_until > now ? row.locked_until : null,
    async right() {
      await save(0, null);
    },
    async wrong() {
      const count = row.wrong_count + 1;
      const until = count < ctx.settings.codeGuard.maxWrong ? null : addMs(now, minutes(ctx.settings.codeGuard.lockMinutes));
      await save(until ? 0 : count, until);
      return until;
    },
  };
}

export function tooManyAttempts(until: Date, now: Date): ApiError {
  const wait = Math.max(1, Math.ceil((until.getTime() - now.getTime()) / 1000));
  return new ApiError(429, "too_many_attempts", "too many wrong codes, wait before trying again", wait);
}
