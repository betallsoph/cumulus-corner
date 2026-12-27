import { expireAddonQrs } from "./addons.ts";
import type { Ctx } from "./context.ts";
import type { DeviceWatch } from "./devices.ts";
import { expireOrders } from "./orders.ts";
import { eraseDeadPins } from "./tickets.ts";

/** Work that only time triggers. Every step reads the clock, so running it late or twice is harmless. */
export async function sweepOnce(ctx: Ctx, watch: DeviceWatch): Promise<void> {
  await expireOrders(ctx);
  await expireAddonQrs(ctx);
  await eraseDeadPins(ctx);
  await watch.sweep();
}

/** Does a job over and over, one at a time. Returns the way to stop it. */
export function startLoop(ctx: Ctx, name: string, job: () => Promise<void>, everyMs = 1000): () => Promise<void> {
  let stopped = false;
  let timer: NodeJS.Timeout;
  let running: Promise<void> = Promise.resolve();
  let failing = false;
  const tick = async () => {
    try {
      await job();
      if (failing) ctx.log.info(`${name} is working again`);
      failing = false;
    } catch (err) {
      // Log once, not every second, while the database is away.
      if (!failing) ctx.log.error({ err }, `${name} failed, will keep trying`);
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
