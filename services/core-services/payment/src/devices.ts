import type { Ctx } from "./context.ts";
import type { Lang } from "./orders.ts";
import { minutes, seconds } from "./time.ts";

export type Screen = "idle" | "package" | "info" | "payment" | "done" | "cash" | "counter" | "paused";
export interface Heartbeat {
  screen: Screen;
  lang: Lang;
  orderId: string | null;
  build: string;
}

interface DeviceRow {
  id: string;
  screen: Screen | null;
  lang: Lang | null;
  order_id: string | null;
  order_code: string | null;
  build: string | null;
  last_seen_at: Date | null;
  reset_pending: boolean;
}

const DEVICE_VIEW = `
  SELECT d.*, o.code AS order_code
    FROM devices d LEFT JOIN orders o ON o.id = d.order_id AND o.shop_code = d.shop_code`;

function deviceJson(ctx: Ctx, d: DeviceRow) {
  return {
    id: d.id,
    name: ctx.settings.deviceNames[d.id] ?? d.id,
    online: isOnline(ctx, d.last_seen_at),
    lastSeenAt: d.last_seen_at?.toISOString() ?? null,
    screen: d.screen,
    lang: d.lang,
    orderId: d.order_id,
    orderCode: d.order_code,
    build: d.build,
    resetPending: d.reset_pending,
  };
}
export type DeviceStatus = ReturnType<typeof deviceJson>;

const isOnline = (ctx: Ctx, lastSeen: Date | null) =>
  lastSeen !== null && ctx.clock().getTime() - lastSeen.getTime() < seconds(ctx.settings.times.deviceOfflineSeconds);

async function readDevice(ctx: Ctx, id: string): Promise<DeviceStatus | null> {
  const { rows } = await ctx.pool.query<DeviceRow>(`${DEVICE_VIEW} WHERE d.shop_code = $1 AND d.id = $2`, [
    ctx.settings.shop.code,
    id,
  ]);
  return rows[0] ? deviceJson(ctx, rows[0]) : null;
}

export async function listDevices(ctx: Ctx): Promise<DeviceStatus[]> {
  const { deviceNames, times, shop } = ctx.settings;
  // A replaced iPad gets a new id; the old one must not stay on the board as "lost" forever.
  const { rows } = await ctx.pool.query<DeviceRow>(
    `${DEVICE_VIEW}
      WHERE d.shop_code = $1 AND (d.id = ANY($2) OR d.last_seen_at > $3)
      ORDER BY d.id`,
    [shop.code, Object.keys(deviceNames), new Date(ctx.clock().getTime() - minutes(times.deviceForgetMinutes))],
  );
  return rows.map((d) => deviceJson(ctx, d));
}

/** Tells the staff board about iPads, but only when something it shows has changed. */
export class DeviceWatch {
  readonly #ctx: Ctx;
  readonly #sent = new Map<string, string>();

  constructor(ctx: Ctx) {
    this.#ctx = ctx;
  }

  /** The last-seen time moves on every beat, so it does not count as a change. */
  #changed(d: DeviceStatus): boolean {
    const key = JSON.stringify({ ...d, lastSeenAt: null });
    if (this.#sent.get(d.id) === key) return false;
    this.#sent.set(d.id, key);
    return true;
  }

  publish(id: string): void {
    this.#ctx.live.enqueue(async () => {
      const d = await readDevice(this.#ctx, id);
      if (d && this.#changed(d)) this.#ctx.live.toStaff("device", d);
    });
  }

  /** Finds iPads that went quiet. */
  async sweep(): Promise<void> {
    for (const d of await listDevices(this.#ctx)) if (this.#changed(d)) this.#ctx.live.toStaff("device", d);
  }
}

export async function recordHeartbeat(ctx: Ctx, watch: DeviceWatch, deviceId: string, beat: Heartbeat): Promise<void> {
  // An iPad back on the waiting screen has done what "send to waiting screen" asked for.
  await ctx.pool.query(
    `INSERT INTO devices (shop_code, id, screen, lang, order_id, build, last_seen_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (shop_code, id) DO UPDATE SET screen = $3, lang = $4, order_id = $5, build = $6, last_seen_at = $7,
       reset_pending = devices.reset_pending AND $3 <> 'idle'`,
    [ctx.settings.shop.code, deviceId, beat.screen, beat.lang, beat.orderId, beat.build, ctx.clock()],
  );
  watch.publish(deviceId);
}

export async function resetDevice(ctx: Ctx, watch: DeviceWatch, id: string): Promise<void> {
  const { rowCount } = await ctx.pool.query(
    "UPDATE devices SET reset_pending = true WHERE shop_code = $1 AND id = $2",
    [ctx.settings.shop.code, id],
  );
  if (rowCount === 0) return;
  ctx.live.toPos(id, "reset", { reason: "staff" });
  watch.publish(id);
}

/** An iPad that was offline when staff pressed reset gets the message when it reconnects. */
export async function isResetPending(ctx: Ctx, deviceId: string): Promise<boolean> {
  const { rows } = await ctx.pool.query<{ reset_pending: boolean }>(
    "SELECT reset_pending FROM devices WHERE shop_code = $1 AND id = $2",
    [ctx.settings.shop.code, deviceId],
  );
  return rows[0]?.reset_pending ?? false;
}
