import { describe, expect, it } from "vitest";
import { addonCardHeadline, addonItemsDescription, addonQr, addonUnpaid, isReshoot } from "../../src/addons.ts";
import type { AddonOrder } from "../../src/api/types.ts";

const order: AddonOrder = {
  id: "addon-1",
  boothNumber: 3,
  items: [
    { id: "extra_print", quantity: 2, amountVnd: 30_000 },
    { id: "digital_upgrade", quantity: 1, amountVnd: 10_000 },
  ],
  totalVnd: 40_000,
  paymentMethod: "cash",
  status: "awaiting_cash",
  cancelReason: null,
  printState: "none",
  digitalUnlocked: false,
  createdAt: "2025-06-01T10:00:00+07:00",
  paidAt: null,
};

describe("add-on item description", () => {
  it("lists every line item in order", () => {
    expect(addonItemsDescription(order)).toBe("In thêm 2 tấm, Nâng cấp ảnh số và video");
  });

  it("names a reshoot by its number of shots", () => {
    const items = [{ id: "reshoot_3" as const, quantity: 1, amountVnd: 20_000 }];
    expect(addonCardHeadline({ ...order, items, totalVnd: 20_000 })).toBe("[Buồng 3] Chụp lại 3 tấm, đợi thu 20.000đ");
    expect(isReshoot({ ...order, items })).toBe(true);
    expect(isReshoot(order)).toBe(false);
  });

  it("is the same text the add-on card shows", () => {
    expect(addonCardHeadline(order)).toBe(
      `[Buồng 3] ${addonItemsDescription(order)}, đợi thu 40.000đ`,
    );
  });
});

describe("add-on orders waiting for money", () => {
  const bank = { qrPayload: "000201", transferNote: "DL-M001", expiresAt: "2025-06-01T10:10:00+07:00" };

  it("keeps an order in the list while its QR code is shown", () => {
    const later = "2025-06-01T10:05:00+07:00";
    const orders: AddonOrder[] = [
      { ...order, id: "scanning", status: "awaiting_payment", createdAt: later },
      { ...order, id: "paid", status: "paid" },
      { ...order, id: "cancelled", status: "cancelled" },
      { ...order, id: "waiting" },
    ];
    expect(addonUnpaid(orders).map((o) => o.id)).toEqual(["waiting", "scanning"]);
  });

  it("has a QR code only while it waits for the transfer", () => {
    expect(addonQr({ ...order, status: "awaiting_payment", bank })).toEqual(bank);
    expect(addonQr({ ...order, status: "awaiting_payment" })).toBeNull();
    expect(addonQr({ ...order, status: "paid", bank })).toBeNull();
  });
});
