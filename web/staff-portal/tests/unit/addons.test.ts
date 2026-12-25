import { describe, expect, it } from "vitest";
import { addonCardHeadline, addonItemsDescription } from "../../src/addons.ts";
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
  });

  it("is the same text the add-on card shows", () => {
    expect(addonCardHeadline(order)).toBe(
      `[Buồng 3] ${addonItemsDescription(order)}, đợi thu 40.000đ`,
    );
  });
});
