Vietnamese version: [`staff.md`](staff.md). The two versions match section by section; whenever one changes, change the other in the same commit.

Proposed version, to be decided when building api-gateway and payment

# API contract between the staff board and the server

This contract is **proposed**; it lives in `shared-contracts` like the ticket page contract. Real calls go through api-gateway to payment; the board only knows one base address.

OpenAPI: `shared-contracts/api/staff.openapi.yaml`. Data types: `shared-contracts/schemas/staff.schema.json`. Reuses `PosStatus`, `OrderStatus`, `Screen`, `ErrorBody` from `pos.schema.json`, `Lang` from `common.schema.json`, and `Catalog` from `package.schema.json`.

## 8.1 General

- The base address comes from `VITE_STAFF_API` at build time, e.g. `/api/payment/staff`. Empty means the board runs on mock data.
- Every call sends `Authorization: Device <key>` when the machine has a key, read from browser storage key `staff.deviceKey`. How the key gets onto the machine is decided when building the gateway.
- JSON in and out; times as ISO 8601 with time zone; errors as `{ "error": { "code": "...", "message": "..." } }` like the ticket page.

| HTTP | `code` | What the board does |
|---|---|---|
| 400 | `invalid_request` | Show the error inside the open dialog, keep the dialog open |
| 401 | `unauthorized_device` | Cover the whole board with "Máy này chưa được cấp quyền. Báo quản lý." |
| 404 | `order_not_found` | Show "Không tìm thấy đơn", reload the list |
| 409 | `invalid_state` | The order changed elsewhere: show "Đơn vừa thay đổi, xem lại rồi bấm lại", reload that order |
| 409 | `shift_already_open` | Show the error inside the open shift dialog, keep the dialog open |
| 409 | `no_open_shift` | Show "Open a shift before collecting cash"; do not call the server for cash collection until a shift is open |
| other, or network error | | Show "Chưa làm được, thử lại", change nothing on the board |

## 8.2 Data types

Reuses `Lang`, `Text`, `Package`, `Catalog`, `PosStatus`, `OrderStatus`, `Screen` from the ticket page contract.

```ts
interface StaffStatus extends PosStatus {
  shop: { code: string; name: string };
}

interface Payment {
  amountVnd: number;
  at: string;
  ref: string;
}

type HistoryAction =
  | "created" | "payment" | "left" | "expired" | "ticket_issued"
  | "cash_confirmed" | "resolved" | "cancelled" | "pin_revealed"
  | "zalo_sent" | "zalo_failed";

interface HistoryEntry {
  at: string;
  action: HistoryAction;
  note: string | null;
  by: string | null;
}

interface StaffOrder {
  id: string;
  code: string;
  shopCode: string;
  source: "ipad" | "manual";
  deviceId: string | null;
  status: OrderStatus;
  method: "bank" | "cash";
  packageId: string;
  people: number;
  amountVnd: number;
  lang: Lang;
  zaloPhone: string | null;
  zalo: "none" | "queued" | "sent" | "failed";
  createdAt: string;
  expiresAt: string;
  payments: Payment[];
  ticket: { queueNumber: string; issuedAt: string; expiresAt: string } | null;
  needsAction: boolean;
  needsActionReason: "awaiting_cash" | "late_no_ticket" | "wrong_amount" | "duplicate" | null;
  history: HistoryEntry[];
}

interface Handover {
  orderId: string;
  code: string;
  queueNumber: string;
  pin: string;
  expiresAt: string;
}

interface DeviceStatus {
  id: string;
  name: string;
  online: boolean;
  lastSeenAt: string | null;
  screen: Screen | null;
  lang: Lang | null;
  orderId: string | null;
  orderCode: string | null;
  build: string | null;
  resetPending: boolean;
}

interface NoteRequest { note: string }
interface ManualTicketRequest { packageId: string; people: number; note: string | null }

type ShiftStatus = "open" | "closed";
interface Shift {
  id: string;
  shopCode: string;
  staffName: string;
  openedAt: string;
  openingAmountVnd: number;
  closedAt: string | null;
  countedAmountVnd: number | null;
  note: string | null;
  status: ShiftStatus;
  cashCollectedVnd: number;
  expectedAmountVnd: number | null;
  differenceVnd: number | null;
}
interface ShiftState {
  shift: Shift | null;
  lastClosed: Shift | null;
  entries: CashEntry[];
  cashCollectedVnd: number;
}
interface OpenShiftRequest { staffName: string; openingAmountVnd: number }
interface CloseShiftRequest { countedAmountVnd: number; note: string | null }

type CashEntrySource = "ticket_order" | "manual_ticket" | "addon";
interface CashEntry {
  at: string;
  amountVnd: number;
  source: CashEntrySource;
  referenceId: string;
}
type DifferenceLevel = "match" | "small" | "alert";
interface ShiftCloseResult {
  shift: Shift;
  expectedAmountVnd: number;
  countedAmountVnd: number;
  differenceVnd: number;
  level: DifferenceLevel;
  entries: CashEntry[];
  alert: DiscrepancyAlert | null;
}

type DiscrepancyType = "close" | "handover";
interface DiscrepancyAlert {
  id: string;
  shiftId: string;
  shopCode: string;
  type: DiscrepancyType;
  expectedAmountVnd: number;
  countedAmountVnd: number;
  differenceVnd: number;
  note: string | null;
  recipients: string[];
  createdAt: string;
}

type AddonOrderStatus = "awaiting_cash" | "awaiting_payment" | "paid" | "cancelled";
type AddonPrintState = "none" | "waiting_to_print";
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
  printState: AddonPrintState;
  digitalUnlocked: boolean;
  createdAt: string;
  paidAt: string | null;
}
interface CancelAddonRequest { reason: string }
```

Add-on prices and maximum extra prints per order: `shared-contracts/data/addons.json`.

The board never receives a full Zalo number; the server masks it first.

## 8.3 Routes

| Call | Sends | Returns |
|---|---|---|
| `GET {API}/status` | | 200 `StaffStatus` |
| `GET {API}/catalog` | | 200 `Catalog` |
| `GET {API}/orders?day=YYYY-MM-DD` | | 200 `{ orders: StaffOrder[] }` |
| `GET {API}/orders/{id}` | | 200 `StaffOrder`; 404 |
| `POST {API}/orders/{id}/confirm-cash` | | 200 `{ order, handover }`; 409 `invalid_state` if no longer `awaiting_cash`; 409 `no_open_shift` |
| `POST {API}/orders/{id}/issue-ticket` | `NoteRequest` | 200 `{ order, handover }`; 409 if the order cannot get a ticket this way |
| `POST {API}/orders/{id}/resolve` | `NoteRequest` | 200 `StaffOrder`; 409 if there is nothing to handle |
| `POST {API}/orders/{id}/cancel` | `NoteRequest` | 200 `StaffOrder`; 409 if the order has a ticket |
| `POST {API}/orders/{id}/reveal-pin` | | 200 `Handover`; 409 if there is no ticket |
| `POST {API}/tickets` | `ManualTicketRequest` | 201 `{ order, handover }`; 409 `no_open_shift` |
| `GET {API}/shift` | | 200 `ShiftState` |
| `POST {API}/shift/open` | `OpenShiftRequest` | 201 `Shift`; 409 `shift_already_open` |
| `POST {API}/shift/close` | `CloseShiftRequest` | 200 `ShiftCloseResult`; 409 `no_open_shift` |
| `GET {API}/shifts?day=YYYY-MM-DD` | | 200 `{ shifts: Shift[] }` |
| `GET {API}/alerts?day=YYYY-MM-DD` | | 200 `{ alerts: DiscrepancyAlert[] }` |
| `GET {API}/addons?day=YYYY-MM-DD` | | 200 `{ orders: AddonOrder[] }` |
| `POST {API}/addons/{id}/confirm-cash` | | 200 `AddonOrder`; 409 `invalid_state` if no longer `awaiting_cash`; 409 `no_open_shift` |
| `POST {API}/addons/{id}/cancel` | `CancelAddonRequest` | 200 `AddonOrder`; 409 `invalid_state` if no longer `awaiting_cash` |
| `GET {API}/devices` | | 200 `{ devices: DeviceStatus[] }` |
| `POST {API}/devices/{id}/reset` | | 204; the server sends `reset` to that iPad |
| `GET {API}/events` | | Live channel, section 8.4 |

## 8.4 Live channel

Server-Sent Events, read with `fetch` so the device key can be sent:

```
event: order
data: {StaffOrder}

event: device
data: {DeviceStatus}

event: status
data: {StaffStatus}

event: catalog
data: {}

event: shift
data: {ShiftState}

event: addon
data: {AddonOrder}

event: alert
data: {DiscrepancyAlert}

: ping
```

- The server sends `: ping` every 15 seconds.
- When the channel drops: reconnect after 1, 2, 5, 10 seconds, then every 10 seconds; more than 35 seconds of silence counts as dropped. While dropped: poll `GET /orders`, `GET /devices`, `GET /status` every 5 seconds.