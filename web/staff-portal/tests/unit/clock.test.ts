import { describe, expect, it } from "vitest";
import { getOffsetMs, resetClock, syncServerTime } from "../../src/clock.ts";

describe("clock", () => {
  it("syncs server offset", () => {
    resetClock();
    const client = Date.parse("2025-06-01T10:00:00.000Z");
    syncServerTime("2025-06-01T10:00:05.000Z", client);
    expect(getOffsetMs()).toBe(5000);
  });
});