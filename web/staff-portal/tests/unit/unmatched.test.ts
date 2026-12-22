import { describe, expect, it } from "vitest";
import type { UnmatchedPayment } from "../../src/api/types.ts";
import { activeBoothLocks, unmatchedOpen, unmatchedReasonText } from "../../src/unmatched.ts";

const payment = (partial: Partial<UnmatchedPayment>): UnmatchedPayment => ({
  id: "trf-1",
  provider: "fake",
  ref: "FT1",
  amountVnd: 39_000,
  note: "",
  at: "2025-06-01T10:00:00+07:00",
  reason: "no_order",
  suggestedCode: null,
  resolvedAt: null,
  resolveNote: null,
  resolvedCode: null,
  ...partial,
});

describe("unmatched payments", () => {
  it("lists only the ones still open, oldest first", () => {
    const list = [
      payment({ id: "new", at: "2025-06-01T11:00:00+07:00" }),
      payment({ id: "done", resolvedAt: "2025-06-01T10:30:00+07:00" }),
      payment({ id: "old" }),
    ];
    expect(unmatchedOpen(list).map((p) => p.id)).toEqual(["old", "new"]);
  });

  it("names the add-on order when the note pointed at one", () => {
    expect(
      unmatchedReasonText(payment({ reason: "addon_wrong_amount", suggestedCode: "DL1-M003" })),
    ).toContain("DL1-M003");
  });
});

describe("activeBoothLocks", () => {
  it("drops locks that are over", () => {
    const now = new Date("2025-06-01T10:00:00+07:00").getTime();
    const locks = [
      { boothNumber: 2, lockedUntil: "2025-06-01T10:01:00+07:00" },
      { boothNumber: 1, lockedUntil: "2025-06-01T10:02:00+07:00" },
      { boothNumber: 3, lockedUntil: "2025-06-01T10:00:00+07:00" },
    ];
    expect(activeBoothLocks(locks, now).map((l) => l.boothNumber)).toEqual([1, 2]);
  });
});
