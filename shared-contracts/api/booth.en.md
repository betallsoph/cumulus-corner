Vietnamese version: [`booth.md`](booth.md). The two versions match section by section; whenever one changes, change the other in the same commit.

Proposed version, to be decided when building api-gateway and payment

# API contract between the booth and the server

This contract is **proposed**; it lives in `shared-contracts` like the staff board contract. Real calls go through api-gateway to payment; the booth only knows one base address.

OpenAPI: `shared-contracts/api/booth.openapi.yaml`. Data types: `shared-contracts/schemas/booth.schema.json`, `addon.schema.json`, and `staff.schema.json` (`AddonOrder`). Reuses `ErrorBody` from `pos.schema.json`.

## 8.1 General

- The base address is the shop gateway plus `/api/payment/booth`, configured at deploy time. The fake booth command reads the gateway address from flags or environment variables.
- Every call sends `Authorization: Device <key>` when the booth has a key. How the key gets onto the booth machine is decided when building the gateway.
- The booth number is derived from the booth device id via server settings. It is **never** sent in the request body.
- JSON in and out; times as ISO 8601 with time zone; errors as `{ "error": { "code": "...", "message": "..." } }`.

| HTTP | `code` | What the booth does |
|---|---|---|
| 400 | `invalid_request` | Unknown add-on item, invalid print count, or other bad input |
| 401 | `unauthorized_device` | Stop and report that the booth is not authorized |
| 403 | `unknown_booth` | Device is known to the gateway but not mapped to a booth number in payment settings |
| 404 | `order_not_found` | Order id is not this booth's order |
| other, or network error | | Retry or show an error on the booth screen |

Add-on prices and maximum extra prints per order come from `shared-contracts/data/addons.json`; the server reads that file and does not trust prices from the booth.

## 8.2 Data types

```ts
interface AddonCatalogItem {
  id: "extra_print" | "digital_upgrade";
  name: { vi: string; en: string };
  priceVnd: number;
  maxPerOrder: number;
}
interface AddonCatalog { items: AddonCatalogItem[] }

interface CreateAddonOrderRequest {
  items: { id: "extra_print" | "digital_upgrade"; quantity: number }[];
  paymentMethod: "cash" | "qr";
}

type AddonOrderStatus = "awaiting_cash" | "awaiting_payment" | "paid" | "cancelled";
interface AddonLineItem {
  id: "extra_print" | "digital_upgrade";
  quantity: number;
  amountVnd: number;
}
interface AddonOrder {
  id: string;
  boothNumber: number;
  items: AddonLineItem[];
  totalVnd: number;
  paymentMethod: "cash" | "qr";
  status: AddonOrderStatus;
  cancelReason: string | null;
  printState: "none" | "waiting_to_print";
  digitalUnlocked: boolean;
  createdAt: string;
  paidAt: string | null;
}
```

## 8.3 Routes

| Call | Sends | Returns |
|---|---|---|
| `GET {API}/catalog` | | 200 `AddonCatalog` |
| `POST {API}/addons` | `CreateAddonOrderRequest` | 201 `AddonOrder`; 400 for unknown items or invalid print counts |
| `GET {API}/addons/{id}` | | 200 `AddonOrder`; 404 if it is not this booth's order |