import { describe, expect, it } from "vitest";
import { validActions, filterOrders, needsActionSort } from "../../src/orders.ts";
import type { OrderStatus, StaffOrder } from "../../src/api/types.ts";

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

const ticket = {
  queueNumber: "A001",
  issuedAt: "2024-01-01T10:05:00Z",
  expiresAt: "2024-01-01T10:50:00Z",
};

const withoutTicket: Record<OrderStatus, string[]> = {
  awaiting_payment: ["cancel"],
  awaiting_cash: ["confirmCash", "cancel"],
  paid: [],
  paid_late: ["issueTicket", "cancel"],
  duplicate: ["resolve"],
  wrong_amount: ["issueTicket", "cancel"],
  expired: [],
  cancelled: [],
};

const withTicket: Record<OrderStatus, string[]> = {
  awaiting_payment: ["cancel"],
  awaiting_cash: ["confirmCash", "cancel"],
  paid: ["revealPin"],
  paid_late: ["revealPin"],
  duplicate: ["resolve", "revealPin"],
  wrong_amount: ["resolve", "revealPin"],
  expired: [],
  cancelled: [],
};

describe("orders", () => {
  for (const status of Object.keys(withoutTicket) as OrderStatus[]) {
    it(`validActions ${status} without ticket`, () => {
      const o = base({
        status,
        needsAction: status === "duplicate" || status === "awaiting_cash",
      });
      expect(validActions(o)).toEqual(withoutTicket[status]);
    });
  }

  for (const status of Object.keys(withTicket) as OrderStatus[]) {
    it(`validActions ${status} with ticket`, () => {
      const o = base({
        status,
        ticket,
        needsAction:
          status === "duplicate" || status === "wrong_amount" || status === "awaiting_cash",
      });
      expect(validActions(o)).toEqual(withTicket[status]);
    });
  }

  it("once a booth has taken the code it can only be opened again", () => {
    const used = { ...ticket, usedAt: "2024-01-01T10:20:00Z", usedByBooth: 1 };
    expect(validActions(base({ status: "paid", ticket: used }))).toEqual(["reopenTicket"]);
    expect(validActions(base({ status: "paid", ticket: { ...used, usedAt: null } }))).toEqual([
      "revealPin",
    ]);
  });

  it("resolve not offered on handled duplicate", () => {
    expect(
      validActions(base({ status: "duplicate", ticket, needsAction: false })),
    ).toEqual(["revealPin"]);
  });

  it("resolve not offered on ticketed wrong_amount when handled", () => {
    expect(
      validActions(base({ status: "wrong_amount", ticket, needsAction: false })),
    ).toEqual(["revealPin"]);
  });

  it("filterOrders ignores spaces in search", () => {
    expect(filterOrders([base({ code: "D417" })], "all", "d 417")).toHaveLength(1);
  });

  it("needsActionSort oldest first", () => {
    const orders = [
      base({ id: "a", needsAction: true, createdAt: "2024-01-01T12:00:00Z" }),
      base({ id: "b", needsAction: true, createdAt: "2024-01-01T10:00:00Z" }),
    ];
    expect(needsActionSort(orders).map((o) => o.id)).toEqual(["b", "a"]);
  });
});