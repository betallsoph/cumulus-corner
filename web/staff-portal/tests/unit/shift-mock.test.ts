import { describe, expect, it } from "vitest";
import { createMockStaffApi } from "../../src/api/mock/staff-mock.ts";

describe("mock shift close", () => {
  it("returns close result with entries from the open shift", async () => {
    const api = createMockStaffApi({ scenario: "quiet", attachWindowMock: false });
    await api.openShift({ staffName: "Lan", openingAmountVnd: 500_000 });
    const orders = await api.listOrders();
    let cash = orders.find((o) => o.status === "awaiting_cash");
    if (!cash) {
      const cat = await api.getCatalog();
      const pkg = cat.packages[0]!;
      const created = await api.createManualTicket({
        packageId: pkg.id,
        people: 2,
        note: null,
      });
      cash = created.order;
    } else {
      await api.confirmCash(cash.id);
    }
    const shiftState = await api.getShift();
    expect(shiftState.entries.length).toBeGreaterThan(0);
    expect(shiftState.cashCollectedVnd).toBeGreaterThan(0);
    const expected =
      500_000 + shiftState.entries.reduce((sum, e) => sum + e.amountVnd, 0);
    const result = await api.closeShift({ countedAmountVnd: expected, note: null });
    expect(result.level).toBe("match");
    expect(result.expectedAmountVnd).toBe(expected);
    expect(result.entries.length).toBe(shiftState.entries.length);
  });
});