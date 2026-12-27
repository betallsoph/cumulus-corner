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
| 409 | `invalid_state` | This session has already paid for a reshoot |
| 429 | `too_many_attempts` | Too many wrong codes in a row. The booth takes no codes for the number of seconds in `Retry-After` and asks the customer to call staff |
| other, or network error | | Retry or show an error on the booth screen |

Add-on prices and maximum extra prints per order come from `shared-contracts/data/addons.json`; the server reads that file and does not trust prices from the booth.

## 8.2 Data types

```ts
interface AddonCatalogItem {
  id: "extra_print" | "digital_upgrade" | "reshoot_1" | "reshoot_3";
  name: { vi: string; en: string };
  priceVnd: number;
  maxPerOrder: number;
  shots?: number;              // only on a reshoot: how many more shots the customer gets
}
interface AddonCatalog { items: AddonCatalogItem[] }

interface CreateAddonOrderRequest {
  items: { id: "extra_print" | "digital_upgrade" | "reshoot_1" | "reshoot_3"; quantity: number }[];
  sessionId?: string;
}

type AddonOrderStatus = "awaiting_cash" | "awaiting_payment" | "paid" | "cancelled";
interface AddonLineItem {
  id: "extra_print" | "digital_upgrade" | "reshoot_1" | "reshoot_3";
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
  resume: { reshootShots: number } | null; // not null: customers came back from the counter to their old session
}

interface BoothSession {
  sessionId: string;
  reopenedAt: string | null;
}
```

The booth only takes the order, never money. Customers pay at the counter, in cash or by scanning a QR code on the staff screen, so the booth has no use for `bank`. `code` is the order code. `Bank` is the same as in the ticket page contract.


## 8.3 Routes

| Call | Sends | Returns |
|---|---|---|
| `GET {API}/catalog` | | 200 `AddonCatalog` |
| `POST {API}/addons` | `CreateAddonOrderRequest` | 201 `AddonOrder`; 400 for unknown items or invalid quantities; 404 `session_not_found`; 409 `invalid_state` |
| `GET {API}/addons/{id}` | | 200 `AddonOrder`; 404 if it is not this booth's order |
| `POST {API}/tickets/redeem` | `RedeemTicketRequest` | 200 `RedeemedTicket`; 404 `ticket_not_usable`; 409 `reshoot_not_paid`, `other_booth`; 429 `too_many_attempts` |
| `GET {API}/sessions/{id}` | | 200 `BoothSession`; 404 `session_not_found` if it is not a session of this booth |

- `sessionId` is optional for extra prints and the digital upgrade, but should be sent so the order's session is known. With a `sessionId`, a new order replaces the unpaid one of that session (the customers changed their mind in the booth), so the counter sees one order. Reshoot orders count apart.
- **Shooting again** (`reshoot_1` is 1 shot, `reshoot_3` is 3 shots): needs `sessionId`, quantity 1, and must be alone on the order. A session pays for one reshoot, either item. If the booth sends it again while the previous order is unpaid (the customer changed their mind, or the network dropped), the previous order is cancelled and the booth gets a new one. Once the order is placed the booth puts the visit aside and serves others; the customers pay, type their old ticket code and go on shooting.
- Each ticket code works once. When two booths send the same code at the same time, only one gets it.
- If the same booth sends the same code again within 2 minutes (for example after a dropped connection), it gets the same `sessionId` back and the ticket is not lost.
- **Coming back after paying for a reshoot**: once the booth has placed a reshoot order the customers go to the counter, and their old ticket code opens that same session again. The answer is a `RedeemedTicket` with the old `sessionId` and with `resume.reshootShots`, the number of shots they paid for, or 0 when staff cancelled the order. Not paid yet: 409 `reshoot_not_paid`. Photos on another booth: 409 `other_booth`. Neither counts as a wrong code. Once they are back the code is used up, apart from the 2 minutes for sending it again as above. The code works only on that day.
- After 5 wrong codes in a row the booth is locked for 5 minutes and the staff board shows a card. One right code starts the count again. Both numbers are payment settings.
- A `reopenedAt` that is not `null` means that staff opened the ticket again for another booth, and this session is over. A booth that comes back after going down asks before it finishes an unfinished visit by itself, and before it sends the print of the package. Without an answer from the server the booth drops nothing.
