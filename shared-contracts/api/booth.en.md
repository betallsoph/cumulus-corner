Vietnamese version: [`booth.md`](booth.md). The two versions match section by section; whenever one changes, change the other in the same commit.

Proposed version, to be decided when building api-gateway and payment

# API contract between the booth and the server

This contract is **proposed**; it lives in `shared-contracts` like the staff board contract. Real calls go through api-gateway to payment; the booth only knows one base address.

OpenAPI: `shared-contracts/api/booth.openapi.yaml`. Data types: `shared-contracts/schemas/booth.schema.json`, `addon.schema.json`, and `staff.schema.json` (`AddonOrder`). Reuses `Bank`, `ErrorBody` from `pos.schema.json`.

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
| 404 | `ticket_not_usable` | The ticket code is wrong, used or expired. The server does not say which |
| 404 | `session_not_found` | The `sessionId` sent is not a session of this booth |
| 409 | `invalid_state` | This session has already paid for shooting again once |
| 429 | `too_many_attempts` | Too many wrong codes in a row. The booth takes no codes for the number of seconds in `Retry-After` and asks the customer to call staff |
| other, or network error | | Retry or show an error on the booth screen |

Add-on prices and maximum extra prints per order come from `shared-contracts/data/addons.json`; the server reads that file and does not trust prices from the booth. The price of shooting again is not in this file: the server takes `reshootPriceVnd` of the package the session was bought with.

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
  items: { id: "extra_print" | "digital_upgrade" | "reshoot"; quantity: number }[];
  paymentMethod: "cash" | "qr";
  sessionId?: string;
}

type AddonOrderStatus = "awaiting_cash" | "awaiting_payment" | "paid" | "cancelled";
interface AddonLineItem {
  id: "extra_print" | "digital_upgrade" | "reshoot";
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
  code?: string;
  bank?: Bank | null;
  sessionId?: string | null;
}

interface RedeemTicketRequest { code: string }
interface RedeemedTicket {
  sessionId: string;
  packageId: string;
  people: number;
  lang: "vi" | "en";
  queueNumber: string;
  startedAt: string;
  package: Package;
}
interface Package {
  id: string;
  tier: number;
  name: { vi: string; en: string };
  priceVnd: number;
  minutes: { total: number; shoot: number; select: number };
  poses: number | null;
  outputs: { vi: string; en: string };
  digital: boolean;
  highlight: boolean;
  maxPeople: number | null;
  prints: { sheet: "strip-2x6" | "large-4x6"; count: number };
  reshootPriceVnd: number;
}
```

`code` and `bank` exist only when the add-on is paid by QR; `Bank` is the same as in the ticket page contract. `package` is exactly the package's row in `shared-contracts/data/packages.json`, so the booth knows the minutes, poses, print sheets and the price of shooting again without keeping its own table. One `strip-2x6` sheet is one 4x6 paper with two identical strips.


## 8.3 Routes

| Call | Sends | Returns |
|---|---|---|
| `GET {API}/catalog` | | 200 `AddonCatalog` |
| `POST {API}/addons` | `CreateAddonOrderRequest` | 201 `AddonOrder`; 400 for unknown items or invalid quantities; 404 `session_not_found`; 409 `invalid_state` |
| `GET {API}/addons/{id}` | | 200 `AddonOrder`; 404 if it is not this booth's order |
| `POST {API}/tickets/redeem` | `RedeemTicketRequest` | 200 `RedeemedTicket`; 404 `ticket_not_usable`; 429 `too_many_attempts` |

- `sessionId` is optional for extra prints and the digital upgrade, but should be sent so the order's session is known.
- **Shooting again** (`reshoot`): needs `sessionId`, quantity 1, and must be alone on the order. A session can pay for it once. If the booth sends it again while the previous order is unpaid (the customer changed the payment method, or the network dropped), the previous order is cancelled and the booth gets a new one. The booth starts shooting only when the order becomes `paid`.
- Each ticket code works once. When two booths send the same code at the same time, only one gets it.
- If the same booth sends the same code again within 2 minutes (for example after a dropped connection), it gets the same `sessionId` back and the ticket is not lost.
- After 5 wrong codes in a row the booth is locked for 5 minutes and the staff board shows a card. One right code starts the count again. Both numbers are payment settings.