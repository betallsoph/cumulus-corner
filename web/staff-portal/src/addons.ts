import addonsJson from "../../../shared-contracts/data/addons.json";
import { copy } from "./copy.ts";
import type { AddonLineItem, AddonOrder, AddonOrderStatus } from "./api/types.ts";

type AddonCatalogItem = {
  id: string;
  name: { vi: string; en: string };
  priceVnd: number;
};

const catalogItems = addonsJson.items as AddonCatalogItem[];

function itemName(id: string): string {
  return catalogItems.find((x) => x.id === id)?.name.vi ?? id;
}

export function addonStatusLabel(status: AddonOrderStatus): string {
  return copy.addonStatus[status];
}

export function addonAwaitingCash(orders: AddonOrder[]): AddonOrder[] {
  return [...orders]
    .filter((o) => o.status === "awaiting_cash")
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export function addonTodayRows(orders: AddonOrder[]): AddonOrder[] {
  return [...orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

function describeLine(item: AddonLineItem): string {
  if (item.id === "extra_print") {
    return `In thêm ${item.quantity} tấm`;
  }
  if (item.id === "reshoot") return "Chụp lại";
  const name = itemName(item.id);
  if (item.quantity === 1) return name;
  return `${item.quantity} ${name}`;
}

/** What was bought, from server line items, e.g. "In thêm 2 tấm, Nâng cấp ảnh số và video". */
export function addonItemsDescription(order: AddonOrder): string {
  return order.items.map(describeLine).join(", ");
}

/** Card headline from server line items and total. */
export function addonCardHeadline(order: AddonOrder): string {
  return copy.addonCard(order.boothNumber, addonItemsDescription(order), order.totalVnd);
}