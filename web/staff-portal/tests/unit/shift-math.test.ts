import { describe, expect, it } from "vitest";
import { alertBannerText, cashCollectedFromEntries, expectedCashVnd } from "../../src/shift.ts";
import type { CashEntry, DiscrepancyAlert } from "../../src/api/types.ts";

describe("shift math", () => {
  const entries: CashEntry[] = [
    {
      at: "2025-06-01T10:00:00+07:00",
      amountVnd: 15_000,
      source: "addon",
      referenceId: "a1",
    },
    {
      at: "2025-06-01T10:05:00+07:00",
      amountVnd: 39_000,
      source: "ticket_order",
      referenceId: "o1",
    },
  ];

  it("sums collected cash and expected drawer", () => {
    expect(cashCollectedFromEntries(entries)).toBe(54_000);
    expect(expectedCashVnd(500_000, entries)).toBe(554_000);
  });

  it("formats alert banner from server difference", () => {
    const alert: DiscrepancyAlert = {
      id: "alert-1",
      shiftId: "s1",
      shopCode: "DL01",
      type: "close",
      expectedAmountVnd: 500_000,
      countedAmountVnd: 480_000,
      differenceVnd: -20_000,
      note: null,
      recipients: ["Area Manager (sample)", "Shop Owner (sample)"],
      createdAt: "2025-06-01T18:00:00+07:00",
    };
    const text = alertBannerText(alert, "Lan");
    expect(text).toContain("Ca của Lan lệch");
    expect(text).toContain("20.000đ");
    expect(text).toContain("chủ tiệm");
  });
});