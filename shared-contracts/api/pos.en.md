Vietnamese version: [`pos.md`](pos.md). The two versions match section by section; whenever one changes, change the other in the same commit.

Proposed version, to be decided when building api-gateway and payment.

# API contract between the page and the server

This contract is **proposed**; the docx does not have one (13.2 lists it as open). Per docx 12.2, the contract lives in `shared-contracts` (agents create it in phase 1 of the implement file). Real calls go through api-gateway to payment; the page only knows one base address.

There is also a Swagger version of the same contract: `shared-contracts/api/pos.openapi.yaml` (the PO asked for it; kept). Data types have a single source, the JSON Schema files in `shared-contracts/schemas/`; **proposed**: the OpenAPI file references those schemas instead of copying them, and a test keeps the routes in `pos.md` and in the OpenAPI file in sync.

## 8.1 General

- The base address comes from `VITE_POS_API` at build time, e.g. `/api/payment/pos`. Empty means the page runs on mock data.
- Every call sends `Authorization: Device <key>` when the iPad has a key. The key is read from browser storage, key `pos.deviceKey`. How the key gets onto the iPad is decided when building the gateway (section 13); for now only the slot exists.
- JSON in and out; times as ISO 8601 with time zone.
- Errors look like `{ "error": { "code": "...", "message": "..." } }`. Codes the page must handle:

| HTTP | `code` | What the page does |
|---|---|---|
| 400 | `invalid_request` | Show "Chưa tạo được mã thanh toán", allow retry |
| 401 | `unauthorized_device` | Side screen C, not-authorized sentence |
| 404 | `order_not_found` | During recovery: clear the order id, go to Idle |
| 404 | `repeat_code_not_usable` | The old ticket code brings no discount: say why on the code screen, back to the regular prices |
| 429 | `too_many_attempts` | This iPad sent 5 wrong old codes in a row: ask to wait 5 minutes. Tickets at the regular price still sell |
| 503 | `payment_offline` | When creating a QR order: switch to state 4c |
| other, or network error | | Counts as one network failure |

## 8.2 Data types

```ts
type Lang = "vi" | "en";
type Text = { vi: string; en: string };

interface Package {
  id: string;                 // "hoc-sinh", "cap-doi", "nhom-ban", "vip-dem", "thuong-luu"
  tier: number;               // 1..5, display order
  name: Text;
  priceVnd: number;           // integer, VND
  minutes: { total: number; shoot: number; select: number };
  poses: number | null;       // null = unlimited poses
  prints: { shape: "strip" | "large"; count: number };  // paper that comes with the package: 2x6 strips or 4x6 large prints, and how many; the page draws them from this
  outputs: Text;              // one line about prints and files, shown when the package is selected
  digital: boolean;           // has digital copies -> has the Info screen
  highlight: boolean;         // true = highlighted (VIP Đêm)
  maxPeople: number | null;   // null = not decided, the page uses defaultMaxPeople
}

interface Catalog {
  repeatPercentOff: number;   // percent off another round the same day; 0 = no discount
  packages: Package[];
}

interface RepeatOffer {
  percentOff: number;
  prices: Record<string, number>; // discounted price of each package, by package id
}

interface PosStatus {
  queue: { groupsWaiting: number; estimatedMinutes: number } | null; // null = not available
  paymentOnline: boolean;     // false = bank unavailable, cash only
  serverTime: string;         // server clock, so iPad countdowns are right
}

type OrderStatus =
  | "awaiting_payment" | "awaiting_cash" | "paid" | "paid_late"
  | "duplicate" | "wrong_amount" | "expired" | "cancelled";

interface Order {
  id: string;                 // internal id, hard to guess
  code: string;               // short order code customers read to staff, e.g. "DL1-417"
  status: OrderStatus;
  method: "bank" | "cash";
  packageId: string;
  people: number;
  amountVnd: number;
  discountVnd?: number;       // already taken off amountVnd
  lang: Lang;
  zaloPhone: string | null;   // 84xxxxxxxxx
  createdAt: string;
  expiresAt: string;          // order kept until this time to match payments
  bank: {
    qrPayload: string;        // VietQR string; the page draws the code
    transferNote: string;     // transfer note
    expiresAt: string;        // the QR expires at this time
  } | null;
  ticket: {
    queueNumber: string;      // "A023"
    pin: string;              // 6 digits
    issuedAt: string;
    expiresAt: string;
  } | null;
}

interface CreateOrderRequest {
  packageId: string;
  people: number;
  zaloPhone: string | null;   // null when skipped or for packages without digital copies
  zaloConsent: boolean;       // true only with a number and the box ticked
  lang: Lang;
  method: "bank" | "cash";
  repeatCode?: string;        // 6-digit code of a ticket used today, for the discount
}

type Screen = "idle" | "package" | "info" | "payment" | "done" | "cash" | "counter" | "paused";

interface Heartbeat {
  screen: Screen;
  lang: Lang;
  orderId: string | null;
  build: string;              // page build, e.g. "pos-0.1.0+abc1234"
  at: string;
}
```

## 8.3 Routes

| Call | Sends | Returns |
|---|---|---|
| `GET {API}/catalog` | | 200 `Catalog` |
| `GET {API}/status` | | 200 `PosStatus` |
| `POST {API}/repeat-offers` | `{ "code": "482913" }` | 200 `RepeatOffer`; 404 `repeat_code_not_usable`; 429 `too_many_attempts` with `Retry-After` |
| `POST {API}/orders` | `CreateOrderRequest` | 201 `Order`. 503 `payment_offline` if `method = bank` while the bank is down. With `repeatCode`, also the 404 and 429 of the line above |
| `GET {API}/orders/{id}` | | 200 `Order`; 404 `order_not_found` |
| `POST {API}/orders/{id}/cash` | | 200 `Order` (switches to `awaiting_cash`; late bank transfers still match) |
| `POST {API}/orders/{id}/renew` | | 200 `Order` with a new `bank`; an order that already has a ticket is returned unchanged |
| `POST {API}/orders/{id}/leave` | | 204. Records that the customer left the screen. The order is kept until `expiresAt` so late payments still match |
| `POST {API}/device/heartbeat` | `Heartbeat` | 204 |
| `GET {API}/events` | | Live channel, section 8.4 |

## 8.4 Live channel

**Proposed**: Server-Sent Events (the server keeps pushing text down one HTTP connection), because the iPad only needs to listen and already sends through normal calls. The page reads the channel with `fetch` (not `EventSource`), because `EventSource` cannot send `Authorization`.

```
event: order
data: {Order}

event: status
data: {PosStatus}

event: catalog
data: {}

event: reset
data: {"reason":"staff"}

: ping
```

- `order`: an order of this iPad changed. The page ignores orders other than the current one.
- `status`: the queue or bank status changed.
- `catalog`: the package list changed; the page reloads it on returning to Idle.
- `reset`: staff pressed "send iPad to Idle".
- `: ping`: sent by the server every 15 seconds to keep the connection alive.

## 8.5 When the live channel drops

- Reconnect after 1, 2, 5, 10 seconds, then every 10 seconds.
- More than 35 seconds of silence (not even a ping) counts as dropped; reconnect.
- While dropped: `GET /status` every 20 seconds; with an order awaiting payment, `GET /orders/{id}` every 3 seconds. Payments still switch the screen, just a little later.

## 8.6 Server time

Each `PosStatus` gives the offset `serverTime - iPad clock`, used for every countdown. If the iPad clock is off by a few minutes, the QR countdown is still right.