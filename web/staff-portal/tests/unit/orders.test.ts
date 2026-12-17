import { describe, expect, it } from "vitest";
import { validActions, filterOrders, needsActionSort } from "../../src/orders.ts";
import type { StaffOrder } from "../../src/api/types.ts";

const base = (partial: Partial<StaffOrder>): StaffOrder => ({
  id: "1",
  code: "D417",
  shopCode: "DL01",
  source: "ipad",
  deviceId: "door-1",
  status: "awaiting_payment",
  method: "bank",
  packageId: "cap-doi",
  people: 2,
  amountVnd: 79000,
  lang: "vi",
  zaloPhone: null,
  zalo: "none",
  createdAt: "2024-01-01T10:00:00Z",
  expiresAt: "2024-01-01T11:00:00Z",
  payments: [],
  ticket: null,
  needsAction: false,
  needsActionReason: null,
  history: [],
  ...partial,
});

describe("orders", () => {
  it("validActions awaiting_cash", () => {
    expect(validActions(base({ status: "awaiting_cash", needsAction: true }))).toEqual([
      "confirmCash",
      "cancel",
    ]);
  });
  it("filterOrders ignores spaces in search", () => {
    const orders = [base({ code: "D417" })];
    expect(filterOrders(orders, "all", "d 417")).toHaveLength(1);
  });
  it("needsActionSort oldest first", () => {
    const orders = [
      base({ id: "a", needsAction: true, createdAt: "2024-01-01T12:00:00Z" }),
      base({ id: "b", needsAction: true, createdAt: "2024-01-01T10:00:00Z" }),
    ];
    expect(needsActionSort(orders).map((o) => o.id)).toEqual(["b", "a"]);
  });
});