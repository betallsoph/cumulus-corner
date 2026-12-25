import { setTimeout as sleep } from "node:timers/promises";

/** Knows whether a booth is sending files right now, so that uploads can keep out of the way. */
export class Quiet {
  readonly #quietMs: number;
  readonly #maxWaitMs: number;
  #busy = 0;
  #last = 0;

  constructor(quietSeconds: number, maxWaitSeconds: number) {
    this.#quietMs = quietSeconds * 1000;
    this.#maxWaitMs = maxWaitSeconds * 1000;
  }

  /** Runs work for a booth. */
  async during<T>(work: () => Promise<T>): Promise<T> {
    this.#busy++;
    try {
      return await work();
    } finally {
      this.#busy--;
      this.#last = performance.now();
    }
  }

  /** Comes back when the booths have been silent for a moment, or when it has waited long enough. */
  async wait(signal: AbortSignal): Promise<void> {
    const until = performance.now() + this.#maxWaitMs;
    while (true) {
      signal.throwIfAborted();
      const now = performance.now();
      const left = this.#busy > 0 ? this.#quietMs : this.#last === 0 ? 0 : this.#last + this.#quietMs - now;
      if (left <= 0 || now >= until) return;
      await sleep(Math.min(left, until - now, 250), undefined, { signal });
    }
  }
}
