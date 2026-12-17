import { afterEach, describe, expect, it, vi } from "vitest";
import { getOffsetMs, now, resetClock, syncServerTime } from "../../src/clock";

describe("clock", () => {
  afterEach(() => {
    vi.useRealTimers();
    resetClock();
  });

  it("now() follows server offset", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));

    syncServerTime("2026-01-01T12:05:00.000Z", Date.now());
    expect(getOffsetMs()).toBe(5 * 60 * 1000);
    expect(now().toISOString()).toBe("2026-01-01T12:05:00.000Z");

    vi.advanceTimersByTime(10_000);
    expect(now().toISOString()).toBe("2026-01-01T12:05:10.000Z");
  });

  it("resetClock", () => {
    syncServerTime("2026-01-01T12:05:00.000Z");
    resetClock();
    expect(getOffsetMs()).toBe(0);
  });
});