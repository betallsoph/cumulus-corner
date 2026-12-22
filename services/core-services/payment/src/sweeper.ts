import { expireAddons } from "./addons.ts";
import type { Ctx } from "./context.ts";
import type { DeviceWatch } from "./devices.ts";
import { expireOrders } from "./orders.ts";
import { eraseDeadPins } from "./tickets.ts";

/** Work that only time triggers. Every step reads the clock, so running it late or twice is harmless. */
export async function sweepOnce(ctx: Ctx, watch: DeviceWatch): Promise<void> {
  await expireOrders(ctx);
  await expireAddons(ctx);
  await eraseDeadPins(ctx);
  await watch.sweep();
}

export function startSweeper(ctx: Ctx, watch: DeviceWatch, everyMs = 1000): () => Promise<void> {
  let stopped = false;
  let timer: NodeJS.Timeout;
  let running: Promise<void> = Promise.resolve();
  let failing = false;
  const tick = async () => {
    try {
      await sweepOnce(ctx, watch);
      if (failing) ctx.log.info("sweeper is working again");
      failing = false;
    } catch (err) {
      // Log once, not every second, while the database is away.
      if (!failing) ctx.log.error({ err }, "sweeper failed, will keep trying");
      failing = true;
    }
    if (!stopped) schedule();
  };
  const schedule = () => {
    timer = setTimeout(() => {
      running = tick();
    }, everyMs);
  };
  schedule();
  return async () => {
    stopped = true;
    clearTimeout(timer);
    await running;
  };
}
