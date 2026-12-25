import { setTimeout as sleep } from "node:timers/promises";
import type { FastifyBaseLogger } from "fastify";

export interface LoopOptions {
  name: string;
  log: FastifyBaseLogger;
  /** Returns true when there is more to do right away. */
  job: (signal: AbortSignal) => Promise<boolean>;
  everyMs: number;
  /** After a failure the pauses double from the first number up to the second. */
  retryFirstMs: number;
  retryMaxMs: number;
}

/** Does a job over and over, one at a time. Returns the way to stop it, which also breaks off the running job. */
export function startLoop({ name, log, job, everyMs, retryFirstMs, retryMaxMs }: LoopOptions): () => Promise<void> {
  const stop = new AbortController();
  const { signal } = stop;
  const run = async () => {
    let failures = 0;
    while (!signal.aborted) {
      let pause = everyMs;
      try {
        if (await job(signal)) pause = 0;
        if (failures > 0) log.info(`${name} is working again`);
        failures = 0;
      } catch (err) {
        if (signal.aborted) return;
        // Log once, not at every try, while the internet or the database is away.
        if (failures === 0) log.error({ err }, `${name} failed, will keep trying`);
        pause = Math.min(retryMaxMs, retryFirstMs * 2 ** Math.min(failures, 20));
        failures++;
      }
      if (pause > 0) await sleep(pause, undefined, { signal }).catch(() => {});
    }
  };
  const running = run();
  return async () => {
    stop.abort();
    await running;
  };
}
