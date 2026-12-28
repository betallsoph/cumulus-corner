import addonsJson from "../../../shared-contracts/data/addons.json";
import { copy } from "./copy.ts";
import type { AddonLineItem, AddonOrder, AddonOrderStatus, Bank } from "./api/types.ts";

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

/** Orders whose customer still has to pay at the counter, with or without a QR code on screen. */
export function addonUnpaid(orders: AddonOrder[]): AddonOrder[] {
  return [...orders]
    .filter((o) => o.status === "awaiting_cash" || o.status === "awaiting_payment")
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

/** Its customers took more photos. The sheet of their package is printed once this is paid. */
export function isReshoot(order: AddonOrder): boolean {
  return order.items.some((i) => i.id.startsWith("reshoot"));
}

/** The transfer details while the QR code of this order is shown. */
export function addonQr(order: AddonOrder): Bank | null {
  return order.status === "awaiting_payment" ? (order.bank ?? null) : null;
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