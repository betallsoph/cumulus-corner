# POS ticket page handover (store iPad)

**Status:** complete (phases 0–9 per `docs/plans/02-trang-mua-ve-implement.md`).

Machine-readable OpenAPI: `shared-contracts/api/pos.openapi.yaml` (do not mount Swagger UI on the iPad).

## Delivered

- Shared contract in `shared-contracts/` (narrative, OpenAPI, JSON Schema, `packages.json`).
- POS app in `web/customer-portal/pos/`: five main screens, three auxiliary screens, idle warning; `vi`/`en`; iPad Pro 11 landscape and portrait.
- Mock server with 19 `?demo=` scenarios and `&panel=1` simulation panel; unit, contract, integration, and e2e tests.
- Phase 9: README, `scripts/check-size.mjs`, production build with `VITE_POS_API=/api/payment/pos` excluding mock QR text (Vite plugin strips mock when `VITE_POS_API` is set).

## Try it

```bash
cd web/customer-portal/pos
npm install
npm run dev
# open http://localhost:5173/?demo=demo&panel=1
```

## Test results

- `npm run check`: **passed** — typecheck, lint, **75** vitest tests, build, size.
- `npm run e2e`: **passed** — **30** tests executed, **26** skipped (flow scenarios run on `ipad-ngang` only); **Chromium**; iPad Pro 11 viewports (`PW_USE_WEBKIT=1` for WebKit).
- Production bundle (gzip, initial load from `index.html`): **JS 86.2 KB**, **CSS 2.7 KB** (limits 100 / 15 KB).

Screenshots: `web/customer-portal/pos/test-results/screens/`.

## API contract (content of `shared-contracts/api/pos.md`)

Proposed draft; to be finalized with api-gateway and payment.

This contract is **proposed**; the product doc is still open (13.2). Per docx 12.2, the contract lives in `shared-contracts`. Live calls go through api-gateway to payment; the page only knows one base URL.

### 8.1 General

- Base URL from `VITE_POS_API` at build time, e.g. `/api/payment/pos`. Empty means the page runs on mock data.
- Each call sends `Authorization: Device <key>` **if** the iPad already has a key. Key is read from browser storage as `pos.deviceKey`. How the key is provisioned is for gateway work (section 13); the page only reserves the hook.
- Request and response bodies are JSON; timestamps are ISO 8601 with timezone.
- Errors: `{ "error": { "code": "...", "message": "..." } }`. Codes the page handles:

| HTTP | `code` | Page behaviour |
|---|---|---|
| 400 | `invalid_request` | Show payment code creation failure; allow retry |
| 401 | `unauthorized_device` | Auxiliary screen C, device not authorized |
| 404 | `order_not_found` | On recovery: clear order id, return to idle |
| 503 | `payment_offline` | When creating a bank order: state 4c |
| other, or network | | Count as one network failure |

### 8.2 Data types

Field notes (also reflected in JSON Schema below):

- `poses` **null** means unlimited poses.
- `PosStatus.paymentOnline` **false** means the bank path is down; **cash only**.
- `zaloPhone` uses **84xxxxxxxxx** (nine digits after 84) or **null**.
- `CreateOrderRequest.zaloConsent` **true** only when there is a number and the guest ticked consent.
- `bank.qrPayload` is a **VietQR** string; the page renders the QR locally.
- `ticket.pin` is a **6-digit** booth code.

```ts
type Lang = "vi" | "en";
type Text = { vi: string; en: string };

interface Package {
  id: string;                 // "hoc-sinh", "cap-doi", "nhom-ban", "vip-dem", "thuong-luu"
  tier: number;               // 1..5 display order
  name: Text;
  priceVnd: number;           // integer, VND
  minutes: { total: number; shoot: number; select: number };
  poses: number | null;       // null = unlimited poses
  outputs: Text;              // one line of deliverables on the card
  digital: boolean;           // digital copies -> Info screen
  highlight: boolean;         // true = highlight (VIP Night)
  maxPeople: number | null;   // null = not set; page uses defaultMaxPeople
}

interface Catalog { packages: Package[] }

interface PosStatus {
  queue: { groupsWaiting: number; estimatedMinutes: number } | null; // null = unknown
  paymentOnline: boolean;     // false = bank disruption, cash only
  serverTime: string;         // server time for countdown sync
}

type OrderStatus =
  | "awaiting_payment" | "awaiting_cash" | "paid" | "paid_late"
  | "duplicate" | "wrong_amount" | "expired" | "cancelled";

interface Order {
  id: string;                 // internal opaque id
  code: string;               // short code for staff, e.g. "D417"
  status: OrderStatus;
  method: "bank" | "cash";
  packageId: string;
  people: number;
  amountVnd: number;
  lang: Lang;
  zaloPhone: string | null;   // 84xxxxxxxxx
  createdAt: string;
  expiresAt: string;          // order kept for late payment matching
  bank: {
    qrPayload: string;        // VietQR string; page draws QR
    transferNote: string;
    expiresAt: string;        // QR expiry
  } | null;
  ticket: {
    queueNumber: string;      // e.g. "A023"
    pin: string;              // 6 digits
    issuedAt: string;
    expiresAt: string;
  } | null;
}

interface CreateOrderRequest {
  packageId: string;
  people: number;
  zaloPhone: string | null;   // null when skipped or package has no digital
  zaloConsent: boolean;       // true only when number present and guest ticked
  lang: Lang;
  method: "bank" | "cash";
}

type Screen = "idle" | "package" | "info" | "payment" | "done" | "cash" | "counter" | "paused";

interface Heartbeat {
  screen: Screen;
  lang: Lang;
  orderId: string | null;
  build: string;              // e.g. "pos-0.1.0+abc1234"
  at: string;
}
```

### 8.3 Endpoints

| Call | Body | Response |
|---|---|---|
| `GET {API}/catalog` | | 200 `Catalog` |
| `GET {API}/status` | | 200 `PosStatus` |
| `POST {API}/orders` | `CreateOrderRequest` | 201 `Order`. 503 `payment_offline` if `method = bank` while bank is offline |
| `GET {API}/orders/{id}` | | 200 `Order`; 404 `order_not_found` |
| `POST {API}/orders/{id}/cash` | | 200 `Order` (moves to `awaiting_cash`; server still matches late bank transfers if any) |
| `POST {API}/orders/{id}/renew` | | 200 `Order` with new `bank`; if ticket already issued, same order |
| `POST {API}/orders/{id}/leave` | | 204. Guest left the screen; order kept until `expiresAt` for late payment |
| `POST {API}/device/heartbeat` | `Heartbeat` | 204 |
| `GET {API}/events` | | Real-time channel, section 8.4 |

### 8.4 Real-time channel (SSE)

**Proposed:** Server-Sent Events over HTTP because the iPad only listens; writes use normal HTTP. The page reads the stream with `fetch` (not `EventSource`), because `EventSource` cannot send `Authorization`. The `Authorization: Device <key>` header is sent only when `pos.deviceKey` exists.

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

- `order`: this iPad's order changed. The page **ignores orders that are not the order in progress**.
- `status`: queue or bank status changed.
- `catalog`: package list changed; the page **reloads catalog when returning to the idle screen**.
- `reset`: staff pressed “return iPad to idle”.
- `: ping`: server sends every 15 seconds to keep the connection alive.

### 8.5 When the real-time channel drops

- Reconnect with backoff 1, 2, 5, 10 seconds, then every 10 seconds.
- If the channel is silent for more than 35 seconds **without even a ping**, treat as dropped and reconnect (pings are what keep the channel alive; see above).
- While dropped: poll `GET /status` **once every 20 seconds**; if an order is awaiting payment, poll `GET /orders/{id}` **once every 3 seconds**. Payment can still update the UI, slightly slower.

### 8.6 Server time

On each `PosStatus`, the page stores offset `serverTime - iPad clock` and uses it for all countdowns so QR expiry stays correct if the iPad clock drifts.

## JSON Schema (draft 2020-12, byte copy)

`shared-contracts/schemas/common.schema.json`:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "common.schema.json",
  "$defs": {
    "Lang": {
      "type": "string",
      "enum": ["vi", "en"]
    },
    "Text": {
      "type": "object",
      "properties": {
        "vi": {
          "type": "string",
          "minLength": 1
        },
        "en": {
          "type": "string",
          "minLength": 1
        }
      },
      "required": ["vi", "en"],
      "additionalProperties": false
    }
  }
}
```

`shared-contracts/schemas/package.schema.json`:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "package.schema.json",
  "$defs": {
    "Minutes": {
      "type": "object",
      "properties": {
        "total": { "type": "integer", "minimum": 1 },
        "shoot": { "type": "integer", "minimum": 1 },
        "select": { "type": "integer", "minimum": 1 }
      },
      "required": ["total", "shoot", "select"],
      "additionalProperties": false
    },
    "PositiveIntegerOrNull": {
      "oneOf": [
        { "type": "integer", "minimum": 1 },
        { "type": "null" }
      ]
    },
    "Package": {
      "type": "object",
      "properties": {
        "id": { "type": "string", "minLength": 1 },
        "tier": { "type": "integer", "minimum": 1, "maximum": 5 },
        "name": { "$ref": "common.schema.json#/$defs/Text" },
        "priceVnd": { "type": "integer", "minimum": 1 },
        "minutes": { "$ref": "#/$defs/Minutes" },
        "poses": { "$ref": "#/$defs/PositiveIntegerOrNull" },
        "outputs": { "$ref": "common.schema.json#/$defs/Text" },
        "digital": { "type": "boolean" },
        "highlight": { "type": "boolean" },
        "maxPeople": { "$ref": "#/$defs/PositiveIntegerOrNull" }
      },
      "required": [
        "id",
        "tier",
        "name",
        "priceVnd",
        "minutes",
        "poses",
        "outputs",
        "digital",
        "highlight",
        "maxPeople"
      ],
      "additionalProperties": false
    },
    "Catalog": {
      "type": "object",
      "properties": {
        "packages": {
          "type": "array",
          "items": { "$ref": "#/$defs/Package" }
        }
      },
      "required": ["packages"],
      "additionalProperties": false
    }
  }
}
```

`shared-contracts/schemas/pos.schema.json`:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "pos.schema.json",
  "$defs": {
    "ZaloPhone": {
      "oneOf": [
        {
          "type": "string",
          "pattern": "^84[0-9]{9}$"
        },
        { "type": "null" }
      ]
    },
    "Queue": {
      "type": "object",
      "properties": {
        "groupsWaiting": { "type": "integer", "minimum": 0 },
        "estimatedMinutes": { "type": "integer", "minimum": 0 }
      },
      "required": ["groupsWaiting", "estimatedMinutes"],
      "additionalProperties": false
    },
    "PosStatus": {
      "type": "object",
      "properties": {
        "queue": {
          "oneOf": [{ "$ref": "#/$defs/Queue" }, { "type": "null" }]
        },
        "paymentOnline": { "type": "boolean" },
        "serverTime": { "type": "string", "format": "date-time" }
      },
      "required": ["queue", "paymentOnline", "serverTime"],
      "additionalProperties": false
    },
    "OrderStatus": {
      "type": "string",
      "enum": [
        "awaiting_payment",
        "awaiting_cash",
        "paid",
        "paid_late",
        "duplicate",
        "wrong_amount",
        "expired",
        "cancelled"
      ]
    },
    "Bank": {
      "type": "object",
      "properties": {
        "qrPayload": { "type": "string" },
        "transferNote": { "type": "string" },
        "expiresAt": { "type": "string", "format": "date-time" }
      },
      "required": ["qrPayload", "transferNote", "expiresAt"],
      "additionalProperties": false
    },
    "Ticket": {
      "type": "object",
      "properties": {
        "queueNumber": { "type": "string" },
        "pin": {
          "type": "string",
          "pattern": "^[0-9]{6}$"
        },
        "issuedAt": { "type": "string", "format": "date-time" },
        "expiresAt": { "type": "string", "format": "date-time" }
      },
      "required": ["queueNumber", "pin", "issuedAt", "expiresAt"],
      "additionalProperties": false
    },
    "Order": {
      "type": "object",
      "properties": {
        "id": { "type": "string", "minLength": 1 },
        "code": { "type": "string", "minLength": 1 },
        "status": { "$ref": "#/$defs/OrderStatus" },
        "method": { "type": "string", "enum": ["bank", "cash"] },
        "packageId": { "type": "string", "minLength": 1 },
        "people": { "type": "integer", "minimum": 1 },
        "amountVnd": { "type": "integer", "minimum": 1 },
        "lang": { "$ref": "common.schema.json#/$defs/Lang" },
        "zaloPhone": { "$ref": "#/$defs/ZaloPhone" },
        "createdAt": { "type": "string", "format": "date-time" },
        "expiresAt": { "type": "string", "format": "date-time" },
        "bank": {
          "oneOf": [{ "$ref": "#/$defs/Bank" }, { "type": "null" }]
        },
        "ticket": {
          "oneOf": [{ "$ref": "#/$defs/Ticket" }, { "type": "null" }]
        }
      },
      "required": [
        "id",
        "code",
        "status",
        "method",
        "packageId",
        "people",
        "amountVnd",
        "lang",
        "zaloPhone",
        "createdAt",
        "expiresAt",
        "bank",
        "ticket"
      ],
      "additionalProperties": false
    },
    "CreateOrderRequest": {
      "type": "object",
      "properties": {
        "packageId": { "type": "string", "minLength": 1 },
        "people": { "type": "integer", "minimum": 1 },
        "zaloPhone": { "$ref": "#/$defs/ZaloPhone" },
        "zaloConsent": { "type": "boolean" },
        "lang": { "$ref": "common.schema.json#/$defs/Lang" },
        "method": { "type": "string", "enum": ["bank", "cash"] }
      },
      "required": [
        "packageId",
        "people",
        "zaloPhone",
        "zaloConsent",
        "lang",
        "method"
      ],
      "additionalProperties": false
    },
    "Screen": {
      "type": "string",
      "enum": [
        "idle",
        "package",
        "info",
        "payment",
        "done",
        "cash",
        "counter",
        "paused"
      ]
    },
    "Heartbeat": {
      "type": "object",
      "properties": {
        "screen": { "$ref": "#/$defs/Screen" },
        "lang": { "$ref": "common.schema.json#/$defs/Lang" },
        "orderId": {
          "oneOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }]
        },
        "build": { "type": "string", "minLength": 1 },
        "at": { "type": "string", "format": "date-time" }
      },
      "required": ["screen", "lang", "orderId", "build", "at"],
      "additionalProperties": false
    },
    "ErrorBody": {
      "type": "object",
      "properties": {
        "error": {
          "type": "object",
          "properties": {
            "code": { "type": "string" },
            "message": { "type": "string" }
          },
          "required": ["code", "message"],
          "additionalProperties": false
        }
      },
      "required": ["error"],
      "additionalProperties": false
    }
  }
}
```

## Five packages (`shared-contracts/data/packages.json`)

```json
{
  "packages": [
    {
      "id": "hoc-sinh",
      "tier": 1,
      "name": {
        "vi": "Học Sinh Đà Lạt",
        "en": "Học Sinh Đà Lạt"
      },
      "priceVnd": 39000,
      "minutes": {
        "total": 12,
        "shoot": 5,
        "select": 7
      },
      "poses": 6,
      "outputs": {
        "vi": "2 dải ảnh dọc 2x6. Không kèm ảnh số",
        "en": "2 photo strips (2x6). No digital copies"
      },
      "digital": false,
      "highlight": false,
      "maxPeople": null
    },
    {
      "id": "cap-doi",
      "tier": 2,
      "name": {
        "vi": "Đà Lạt Cặp Đôi",
        "en": "Đà Lạt Cặp Đôi"
      },
      "priceVnd": 79000,
      "minutes": {
        "total": 12,
        "shoot": 5,
        "select": 7
      },
      "poses": 8,
      "outputs": {
        "vi": "2 dải ảnh dọc 2x6. Quét QR tải ảnh gốc",
        "en": "2 photo strips (2x6). Scan the QR code for the originals"
      },
      "digital": true,
      "highlight": false,
      "maxPeople": null
    },
    {
      "id": "nhom-ban",
      "tier": 3,
      "name": {
        "vi": "Nhóm Bạn Du Hí",
        "en": "Nhóm Bạn Du Hí"
      },
      "priceVnd": 99000,
      "minutes": {
        "total": 15,
        "shoot": 6,
        "select": 9
      },
      "poses": 10,
      "outputs": {
        "vi": "2 tấm ảnh lớn 4x6. Ảnh gốc và GIF",
        "en": "2 large 4x6 prints. Original photos and a GIF"
      },
      "digital": true,
      "highlight": false,
      "maxPeople": null
    },
    {
      "id": "vip-dem",
      "tier": 4,
      "name": {
        "vi": "Combo VIP Đêm",
        "en": "Combo VIP Đêm"
      },
      "priceVnd": 149000,
      "minutes": {
        "total": 18,
        "shoot": 7,
        "select": 11
      },
      "poses": null,
      "outputs": {
        "vi": "5 tấm ảnh lớn. Toàn bộ ảnh và video tua nhanh",
        "en": "5 large prints. All photos and a time-lapse video"
      },
      "digital": true,
      "highlight": true,
      "maxPeople": null
    },
    {
      "id": "thuong-luu",
      "tier": 5,
      "name": {
        "vi": "Gói Thượng Lưu",
        "en": "Gói Thượng Lưu"
      },
      "priceVnd": 169000,
      "minutes": {
        "total": 22,
        "shoot": 8,
        "select": 14
      },
      "poses": null,
      "outputs": {
        "vi": "6 tấm ảnh lớn. Toàn bộ ảnh và video tua nhanh",
        "en": "6 large prints. All photos and a time-lapse video"
      },
      "digital": true,
      "highlight": false,
      "maxPeople": null
    }
  ]
}
```

All five packages have `maxPeople: null` (page uses `defaultMaxPeople` in config).

## Deviations agreed at handover

- Idle samples: **SVG** in `public/samples/`.
- Manifest: no `icons` yet (no logo).
- ESLint (not oxlint), TypeScript 5.9.3.
- E2E: Chromium, iPad Pro 11 viewports; `PW_USE_WEBKIT=1` for WebKit.

## Open questions for product owner

Per section 13 of `docs/plans/02-trang-mua-ve.md` (max people per package, idle timeout, Zalo consent wording, PWA icons, iPad orientation, device keys, etc.).
