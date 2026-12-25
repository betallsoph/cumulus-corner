import { describe, expect, it } from "vitest";
import { mockVietQr } from "../../src/api/mock/hand-sold.ts";
import { vietQrAccount } from "../../src/vietqr.ts";

describe("vietQrAccount", () => {
  it("reads the account out of a real VietQR text", () => {
    // Example of the vietnam-qr-pay package, https://www.npmjs.com/package/vietnam-qr-pay
    const text =
      "00020101021138530010A0000007270123000697041601092576788590208QRIBFTTA53037045802VN6304AE9F";
    expect(vietQrAccount(text)).toEqual({ bank: "ACB", number: "257678859" });
    expect(vietQrAccount(mockVietQr(39_000, "D417 Cumulus"))).toEqual({
      bank: "MB Bank",
      number: "0000000000",
    });
  });

  it("shows the number of a bank it does not know", () => {
    const text = mockVietQr(39_000, "x").replace("970422", "999999");
    expect(vietQrAccount(text)?.bank).toBe("999999");
  });

  it("gives nothing for a text that is not VietQR or is cut short", () => {
    const whole = mockVietQr(39_000, "D417 Cumulus");
    for (const text of ["", "MOCK", "PAYOS-QR-1", whole.slice(0, 40), whole.slice(1)]) {
      expect(vietQrAccount(text), text).toBeNull();
    }
  });
});
