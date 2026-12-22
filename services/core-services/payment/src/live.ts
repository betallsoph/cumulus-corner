/** Pushes changes to the pages that are listening. One process per shop, so memory is enough. */

export interface Listener {
  send(event: string, data: unknown): void;
}

export class Live {
  readonly #staff = new Set<Listener>();
  readonly #pos = new Map<string, Set<Listener>>();
  #queue: Promise<void> = Promise.resolve();
  readonly #onError: (err: unknown) => void;

  constructor(onError: (err: unknown) => void) {
    this.#onError = onError;
  }

  addStaff(listener: Listener): () => void {
    this.#staff.add(listener);
    return () => this.#staff.delete(listener);
  }

  addPos(deviceId: string, listener: Listener): () => void {
    const set = this.#pos.get(deviceId) ?? new Set();
    this.#pos.set(deviceId, set.add(listener));
    return () => {
      set.delete(listener);
      if (set.size === 0 && this.#pos.get(deviceId) === set) this.#pos.delete(deviceId);
    };
  }

  toStaff(event: string, data: unknown): void {
    for (const l of this.#staff) l.send(event, data);
  }

  toPos(deviceId: string, event: string, data: unknown): void {
    for (const l of this.#pos.get(deviceId) ?? []) l.send(event, data);
  }

  /**
   * Runs jobs one after another. Each job reads the saved state and sends it, so a page never
   * receives an older state after a newer one.
   */
  enqueue(job: () => Promise<void>): void {
    this.#queue = this.#queue.then(job).catch(this.#onError);
  }

  /** Resolves once everything queued so far has been sent. */
  idle(): Promise<void> {
    return this.#queue;
  }
}
