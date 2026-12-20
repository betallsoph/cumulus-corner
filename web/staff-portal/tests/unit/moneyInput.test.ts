import { describe, expect, it } from "vitest";
import {
  appendMoneyDigit,
  clearMoneyDigits,
  deleteMoneyDigit,
  digitsToVnd,
  formatVndDigits,
} from "../../src/moneyInput.ts";

describe("moneyInput", () => {
  it("builds whole VND from keypad digits", () => {
    let d = "";
    d = appendMoneyDigit(d, "5");
    d = appendMoneyDigit(d, "0");
    d = appendMoneyDigit(d, "0");
    d = appendMoneyDigit(d, "0");
    d = appendMoneyDigit(d, "0");
    d = appendMoneyDigit(d, "0");
    expect(digitsToVnd(d)).toBe(500_000);
    expect(formatVndDigits(d)).toBe("500.000đ");
  });

  it("delete and clear", () => {
    let d = "123";
    d = deleteMoneyDigit(d);
    expect(digitsToVnd(d)).toBe(12);
    d = clearMoneyDigits();
    expect(digitsToVnd(d)).toBe(0);
  });
});