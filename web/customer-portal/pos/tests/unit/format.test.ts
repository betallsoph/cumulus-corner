import { describe, expect, it } from "vitest";
import { clockTime, countdown, money, phoneMasked, phoneTyping, pinGrouped } from "../../src/format";

describe("format", () => {
  it("money", () => {
    expect(money(99000, "vi")).toBe("99.000đ");
    expect(money(99000, "en")).toBe("99,000 VND");
  });

  it("clockTime uses Vietnam timezone", () => {
    // 2026-06-15T08:40:00Z = 15:40 tại Asia/Ho_Chi_Minh
    expect(clockTime("2026-06-15T08:40:00.000Z", "vi")).toBe("15:40");
    expect(clockTime("2026-06-15T08:40:00.000Z", "en")).toBe("15:40");
  });

  it("countdown", () => {
    expect(countdown(292_000)).toBe("04:52");
    expect(countdown(-1000)).toBe("00:00");
    expect(countdown(0)).toBe("00:00");
  });

  it("phoneTyping", () => {
    expect(phoneTyping("0912345678")).toBe("0912 345 678");
    expect(phoneTyping("0912")).toBe("0912");
    expect(phoneTyping("09123")).toBe("0912 3");
  });

  it("phoneMasked", () => {
    expect(phoneMasked("84912345678")).toBe("0912 *** 678");
  });

  it("pinGrouped", () => {
    expect(pinGrouped("482913")).toBe("482 913");
  });
});