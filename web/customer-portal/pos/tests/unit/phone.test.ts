import { describe, expect, it } from "vitest";
import {
  isValidVnMobile,
  limitPhoneDigits,
  MAX_PHONE_DIGITS,
  toZaloFormat,
} from "../../src/phone";

describe("phone", () => {
  it("giới hạn 10 chữ số", () => {
    expect(MAX_PHONE_DIGITS).toBe(10);
    expect(limitPhoneDigits("09123456789")).toBe("0912345678");
    expect(limitPhoneDigits("09ab12")).toBe("0912");
  });

  it("isValidVnMobile", () => {
    expect(isValidVnMobile("0912345678")).toBe(true);
    expect(isValidVnMobile("0312345678")).toBe(true);
    expect(isValidVnMobile("0212345678")).toBe(false);
    expect(isValidVnMobile("0412345678")).toBe(false);
    expect(isValidVnMobile("091234567")).toBe(false);
    for (const second of ["3", "5", "7", "8", "9"]) {
      expect(isValidVnMobile(`0${second}12345678`)).toBe(true);
    }
  });

  it("toZaloFormat", () => {
    expect(toZaloFormat("0912345678")).toBe("84912345678");
  });
});