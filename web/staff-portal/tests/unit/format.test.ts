import { describe, expect, it } from "vitest";
import { clockTime, clockTimeSeconds, money, pinGrouped, waitedFor } from "../../src/format.ts";

describe("format", () => {
  it("formats money", () => {
    expect(money(99000)).toBe("99.000đ");
  });

  it("formats clock in Vietnam TZ", () => {
    expect(clockTime("2025-06-01T10:30:00+07:00")).toBe("10:30");
    expect(clockTimeSeconds("2025-06-01T10:30:05+07:00")).toBe("10:30:05");
  });

  it("formats waited-for labels", () => {
    const from = "2025-06-01T10:00:00+07:00";
    expect(waitedFor(from, new Date("2025-06-01T10:03:00+07:00").getTime())).toBe("3 phút");
    expect(waitedFor(from, new Date("2025-06-01T11:05:00+07:00").getTime())).toBe("1 giờ 5 phút");
  });

  it("groups PIN", () => {
    expect(pinGrouped("482913")).toBe("482 913");
  });
});