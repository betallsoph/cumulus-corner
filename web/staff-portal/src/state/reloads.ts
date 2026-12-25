/** Replaces the item with the same id, or adds it when it is new. */
export function upsert<T extends { id: string }>(
  list: T[],
  item: T,
  where: "start" | "end" = "start",
): T[] {
  if (list.some((x) => x.id === item.id)) return list.map((x) => (x.id === item.id ? item : x));
  return where === "start" ? [item, ...list] : [...list, item];
}

/**
 * A reload answers with what the server knew when it read the lists, so an event that
 * arrives meanwhile is newer. Each running reload collects those events and applies them
 * again on top of its answer; without this a new card could disappear.
 */
export function trackReloads(touch: () => void = () => {}) {
  let running: (() => void)[][] = [];
  return {
    applyEvent(change: () => void): void {
      change();
      touch();
      for (const missed of running) missed.push(change);
    },
    async reload<T>(read: () => Promise<T>, apply: (answer: T) => void): Promise<void> {
      const missed: (() => void)[] = [];
      running.push(missed);
      try {
        apply(await read());
        for (const change of missed) change();
        touch();
      } finally {
        running = running.filter((r) => r !== missed);
      }
    },
  };
}
