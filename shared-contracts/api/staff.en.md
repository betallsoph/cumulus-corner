Vietnamese version: [`staff.md`](staff.md). The two versions match section by section; whenever one changes, change the other in the same commit.

Proposed version, to be decided when building api-gateway and payment

# API contract between the staff board and the server

This contract is **proposed**; it lives in `shared-contracts` like the ticket page contract. Real calls go through api-gateway to payment; the board only knows one base address.

OpenAPI: `shared-contracts/api/staff.openapi.yaml`. Data types: `shared-contracts/schemas/staff.schema.json`. Reuses `PosStatus`, `OrderStatus`, `Screen`, `Bank`, `RepeatOffer`, `ErrorBody` from `pos.schema.json`, `Lang` from `common.schema.json`, and `Catalog` from `package.schema.json`.

## 8.1 General

- The base address comes from `VITE_STAFF_API` at build time, e.g. `/api/payment/staff`. Empty means the board runs on mock data.
- Every call sends `Authorization: Device <key>` when the machine has a key, read from browser storage key `staff.deviceKey`. How the key gets onto the machine is decided when building the gateway.
- JSON in and out; times as ISO 8601 with time zone; errors as `{ "error": { "code": "...", "message": "..." } }` like the ticket page.

| HTTP | `code` | What the board does |
|---|---|---|
| 400 | `invalid_request` | Show the error inside the open dialog, keep the dialog open |
| 401 | `unauthorized_device` | Cover the whole board with "Máy này chưa được cấp quyền. Báo quản lý." |
| 404 | `order_not_found` | Show "Không tìm thấy đơn", reload the list |
| 404 | `payment_not_found` | The payment is no longer listed, reload |
| 404 | `repeat_code_not_usable` | The old ticket code brings no discount: say why below the code field, keep the regular price |
| 404 | `checklist_item_not_found` | The item is no longer on the list (for example a printer was just taken away): reload the list |
| 409 | `checklist_not_ready` | Some items are not green yet, so it cannot be finished: reload the list |
| 409 | `invalid_state` | The order changed elsewhere: show "Đơn vừa thay đổi, xem lại rồi bấm lại", reload that order |
| 409 | `shift_already_open` | Show the error inside the open shift dialog, keep the dialog open |
| 409 | `already_printed` | That session was printed or is waiting to print: say so inside the reopen dialog, keep it open |
| 409 | `discount_taken` | The old code already bought a cheaper ticket: say so inside the reopen dialog |
| 409 | `no_open_shift` | Show "Open a shift before collecting cash"; do not call the server for cash collection until a shift is open |
| 429 | `too_many_attempts` | Too many wrong old codes: say to wait 5 minutes or sell at the regular price |
| 503 | `print_offline` | Nobody can say whether that session was printed: say so inside the reopen dialog, try again later |
| 503 | `payment_offline` | No QR can be made now: say to sell for cash, keep the dialog open |
| other, or network error | | Show "Chưa làm được, thử lại", change nothing on the board |

## 8.2 Data types

Reuses `Lang`, `Text`, `Package`, `Catalog`, `PosStatus`, `OrderStatus`, `Screen`, `Bank`, `RepeatOffer` from the ticket page contract.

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
  | "ticket_reopened"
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
  discountVnd?: number;       // already taken off amountVnd
  lang: Lang;
  zaloPhone: string | null;
  zalo: "none" | "queued" | "sent" | "failed";
  createdAt: string;
  expiresAt: string;
  bank?: Bank | null;         // only for a hand-sold transfer still waiting for the money
  payments: Payment[];
  ticket: {
    queueNumber: string;
    issuedAt: string;
    expiresAt: string;
    usedAt?: string | null;
    usedByBooth?: number | null;
  } | null;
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
interface ManualTicketRequest {
  packageId: string;
  people: number;
  note: string | null;
  method?: "cash" | "bank";   // missing = cash
  repeatCode?: string;        // 6-digit code of a ticket used today, for the discount
}
interface ManualTicketResponse {
  order: StaffOrder;
  handover: Handover | null;  // null for a transfer: there is no ticket before the money
}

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
  printState: AddonPrintState;
  digitalUnlocked: boolean;
  createdAt: string;
  paidAt: string | null;
  code?: string;
  bank?: Bank | null;
  sessionId?: string | null;
}
interface CancelAddonRequest { reason: string }

type UnmatchedReason = "no_order" | "addon_wrong_amount" | "addon_not_waiting";
interface UnmatchedPayment {
  id: string;
  provider: string;
  ref: string;
  amountVnd: number;
  note: string;
  at: string;
  reason: UnmatchedReason;
  suggestedCode: string | null;
  resolvedAt: string | null;
  resolveNote: string | null;
  resolvedCode: string | null;
}
interface ResolvePaymentRequest { note: string; orderCode: string | null }

interface BoothLock { boothNumber: number; lockedUntil: string }

type ChecklistKind = "opening" | "closing";
type ChecklistCheck =
  | "database" | "disk" | "internet" | "cloud" | "bank" | "photos_sent"
  | "printer" | "ipad" | "drawer_open" | "test_print" | "test_shot"
  | "ticket_sales" | "booth_empty" | "orders_waiting" | "prints_waiting"
  | "drawer_closed" | "clean_booth" | "switch_off";
type ChecklistItemState = "ok" | "waiting" | "problem" | "todo" | "off" | "skipped";
type ChecklistReason =
  | "no_answer" | "not_connected" | "never_used" | "low_disk"
  | "photos_waiting" | "photos_failed" | "booth_sending"
  | "printer_offline" | "printer_stopped" | "paper_low" | "ipad_offline"
  | "shift_not_open" | "shift_left_open" | "shift_not_counted" | "shift_still_open"
  | "customer_buying" | "customer_in_booth" | "orders_waiting" | "prints_waiting" | "print_stuck";
type ChecklistSkipReason = "tomorrow" | "cash_only" | "send_later" | "out_of_use";
interface ChecklistMark { at: string; staffName: string | null; note: string | null }
interface ChecklistItem {
  key: string;
  check: ChecklistCheck;
  subject: string | null;
  by: "machine" | "person";
  state: ChecklistItemState;
  reason: ChecklistReason | null;
  count: number | null;
  at: string | null;
  skip: ChecklistSkipReason | null;
  mark: ChecklistMark | null;
}
interface Checklist {
  kind: ChecklistKind;
  day: string;
  checkedAt: string;
  items: ChecklistItem[];
  ready: boolean;
  finishedAt: string | null;
  finishedBy: string | null;
}
interface ChecklistDone { finishedAt: string | null; finishedBy: string | null }
interface ChecklistsToday {
  day: string;
  opensAt: string;
  closingDueAt: string;
  closesAt: string;
  opening: ChecklistDone;
  closing: ChecklistDone;
}
interface ChecklistTickRequest { key: string; done: boolean }
interface ChecklistSkipRequest { key: string; staffName: string; note: string | null }
interface ChecklistFinishRequest { staffName: string }
interface ChecklistSkipAlert {
  id: string;
  shopCode: string;
  type: "checklist_skip";
  checklist: ChecklistKind;
  check: ChecklistCheck;
  subject: string | null;
  reason: ChecklistSkipReason;
  staffName: string;
  note: string | null;
  recipients: string[];
  createdAt: string;
}
type StaffAlert = DiscrepancyAlert | ChecklistSkipAlert;
```

Add-on prices and maximum extra prints per order: `shared-contracts/data/addons.json`.

The board never receives a full Zalo number; the server masks it first.

- `StaffOrder.discountVnd`: taken off because this is another round the same day; `amountVnd` is what to collect, already lower.
- `StaffOrder.bank`: what the customer scans at the counter. Filled only when `source = manual`, `method = bank` and the order is `awaiting_payment`; otherwise `null` or missing, because the QR of an iPad order belongs on the iPad. It comes with every list and every `order` event, so the board can show the QR again after a reload.
- `ticket.usedAt` and `usedByBooth`: when and which booth took the ticket code. Once set, the board no longer offers to show the code.
- `AddonOrder`: customers choose and see the price in the booth, then pay at the counter. A new order is `awaiting_cash`. Staff take cash, or show a QR code to scan: then the order is `awaiting_payment`, `paymentMethod` is `qr` and `bank` holds what to scan. When the code gets too old the order goes back to `awaiting_cash`; it is not lost. Money that comes late still pays the order as long as nobody else did.
- `AddonOrder.code`: the order code, also the transfer note.
- `AddonOrder.sessionId`: the photo session the order belongs to, when the booth sent one. The items `reshoot_1` and `reshoot_3` are 1 or 3 more shots (see `booth.en.md`).
- `UnmatchedPayment`: money that arrived but no order could take. `no_order`: the transfer note has no order code (or two different ones); `addon_wrong_amount`: the add-on code is right but the amount is not; `addon_not_waiting`: that add-on order is already paid or cancelled.
- `BoothLock`: a booth that takes no ticket codes for a while after several wrong codes in a row.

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
| `POST {API}/orders/{id}/reveal-pin` | | 200 `Handover`; 409 if there is no ticket, or the code has expired or been used |
| `POST {API}/orders/{id}/reopen-ticket` | `NoteRequest` | 200 `{ order, handover }`; 409 `invalid_state` if nobody used the code of this order today; 409 `already_printed`, `discount_taken`, `no_open_shift`; 503 `print_offline` |
| `POST {API}/repeat-offers` | `{ "code": "482913" }` | 200 `RepeatOffer`; 404 `repeat_code_not_usable`; 429 `too_many_attempts` with `Retry-After` |
| `POST {API}/tickets` | `ManualTicketRequest` | 201 `ManualTicketResponse`. Cash: 409 `no_open_shift`. Transfer: 503 `payment_offline`. With `repeatCode`, also the 404 and 429 of the line above |
| `GET {API}/shift` | | 200 `ShiftState` |
| `POST {API}/shift/open` | `OpenShiftRequest` | 201 `Shift`; 409 `shift_already_open` |
| `POST {API}/shift/close` | `CloseShiftRequest` | 200 `ShiftCloseResult`; 409 `no_open_shift` |
| `GET {API}/shifts?day=YYYY-MM-DD` | | 200 `{ shifts: Shift[] }` |
| `GET {API}/alerts?day=YYYY-MM-DD` | | 200 `{ alerts: StaffAlert[] }` |
| `GET {API}/addons?day=YYYY-MM-DD` | | 200 `{ orders: AddonOrder[] }` |
| `POST {API}/addons/{id}/confirm-cash` | | 200 `AddonOrder`; 409 `invalid_state` if already paid or cancelled; 409 `no_open_shift`. Cash can still be taken while the QR code is shown |
| `POST {API}/addons/{id}/show-qr` | | 200 `AddonOrder` with `bank`; a code that still works is given back as it is. 404 `order_not_found`; 409 `invalid_state` if already paid or cancelled; 503 `payment_offline`. Needs no open shift |
| `POST {API}/addons/{id}/cancel` | `CancelAddonRequest` | 200 `AddonOrder`; 409 `invalid_state` if already paid or cancelled |
| `GET {API}/unmatched-payments?day=YYYY-MM-DD` | | 200 `{ payments: UnmatchedPayment[] }` |
| `POST {API}/unmatched-payments/{id}/resolve` | `ResolvePaymentRequest` | 200 `UnmatchedPayment`; 404 `payment_not_found`, 404 `order_not_found`; 409 `invalid_state` if already handled or the add-on order cannot take this payment |
| `GET {API}/devices` | | 200 `{ devices: DeviceStatus[] }` |
| `POST {API}/devices/{id}/reset` | | 204; the server sends `reset` to that iPad |
| `GET {API}/checklists` | | 200 `ChecklistsToday` |
| `GET {API}/checklists/{kind}` | | 200 `Checklist`; `kind` is `opening` or `closing` |
| `POST {API}/checklists/{kind}/tick` | `ChecklistTickRequest` | 200 `Checklist`; 404 `checklist_item_not_found`; 409 `invalid_state` |
| `POST {API}/checklists/{kind}/skip` | `ChecklistSkipRequest` | 200 `Checklist`; 404 `checklist_item_not_found`; 409 `invalid_state` if this item cannot be skipped |
| `POST {API}/checklists/{kind}/finish` | `ChecklistFinishRequest` | 200 `Checklist`; 409 `checklist_not_ready`; 409 `invalid_state` if it is finished already |
| `POST {API}/checklists/{kind}/restart` | | 200 a fresh `Checklist`; 409 `invalid_state` if this one is not finished |
| `GET {API}/events` | | Live channel, section 8.4 |

- Today's lists (`/orders`, `/unmatched-payments`) also carry older items that still need staff, so nothing is lost after midnight.
- Selling by hand: cash is in the drawer already, so the ticket comes at once and a shift must be open. A transfer moves no cash and needs no shift: the order waits (`awaiting_payment`) with the same transfer code, QR and deadline as an iPad order, and the usual rules for incoming money issue the ticket. The `order` event then carries the ticket, and `reveal-pin` gives the code to show.
- **Opening a ticket again** (proposed, waiting for the PO): for a booth that broke down after the customer typed the code, before any sheet was printed. The customer gets a new 6-digit code, keeps the queue number, and has the full 45 minutes of a new ticket. The old code opens no booth any more, and the old session can buy no extras.
- It needs an open shift: `history` records the name of whoever has the shift in `by` and the reason in `note`. Only a code used today can be opened again. A print job that is still waiting counts as printed; cancel that job first.
- Handling a payment: with an `orderCode` the money goes to that order and the usual rules for incoming money apply (the right amount gives a ticket, also when the order is no longer kept; wrong amount, duplicate, a cancelled order or a late one from another day goes to the "Cần xử lý" column). A bare number works too, for example `417` means `DL1-417`. With `orderCode` `null` only the note is recorded, for example a refund.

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
data: {StaffAlert}

event: unmatched_payment
data: {UnmatchedPayment}

event: booth_lock
data: {BoothLock}

event: checklists
data: {ChecklistsToday}

: ping
```

- The server sends `: ping` every 15 seconds.
- `booth_lock` is sent when a booth gets locked, and again when a board connects while the booth is still locked. After `lockedUntil` the board hides it by itself; there is no unlock event.
- `checklists` is sent when a board connects, and whenever somebody ticks, skips, finishes or restarts a checklist, so a second board of the shop follows along.
- When the channel drops: reconnect after 1, 2, 5, 10 seconds, then every 10 seconds; more than 35 seconds of silence counts as dropped. While dropped: poll `GET /orders`, `GET /devices`, `GET /status` every 5 seconds.

## 8.5 Opening and closing checklists

The `opening` list is done in the morning, the `closing` list shortly before closing time. What a machine can check it checks itself (`by: "machine"`); staff only tick what no machine can see (`by: "person"`). The lists record and remind; they do not lock the ticket page yet.

- **The list follows what the shop really has.** Each printer of `print-worker`, each iPad named in the settings and each booth in the settings is an item of its own. `key` is the name of the item, or that name plus the id of the machine, for example `printer:may-1`, `clean_booth:1`; the board sends `key` back unchanged when ticking. `subject` is the name of the printer or iPad, or the number of the booth.
- **Every call checks again.** The items are checked at the same time, and each one waits a few seconds at most (a setting, 3 seconds). When a service does not answer, its item is a `problem` with `reason: "no_answer"`, and the other items still get their result. The call never fails just because one service is down, not even the database.

| `state` | Means | Holds `ready` up |
|---|---|---|
| `ok` | The machine sees no trouble, or staff ticked it | no |
| `waiting` | Passes by itself with time, for example customers still in a booth | yes |
| `problem` | Somebody has to do something | yes |
| `todo` | Work for staff, not ticked yet | yes |
| `off` | The shop has not connected this part, so there is nothing to check. Not green | no |
| `skipped` | Staff let it pass; `mark` has the name | no |

| `check` | List | Checks |
|---|---|---|
| `database` | opening | The database answers |
| `disk` | opening | `count` is the free space in GB; below the setting it is `low_disk` |
| `internet` | opening | An address on the internet answers |
| `cloud` | opening | The cloud answers the photo uploader; `at` is the last time it did |
| `bank` | opening | The payment provider answers; `at` is the last contact. Without keys it is `off` with `not_connected`; with keys that were never used it is `off` with `never_used` |
| `photos_sent` | opening, closing | Morning: all photos of yesterday are in the cloud. Evening: all photos of today are, and no booth is still sending. `count` is how many visits are left |
| `printer` | opening | Each printer: connected, not jammed, has paper. `count` is the sheets left |
| `ipad` | opening | Each iPad at the door: connected |
| `drawer_open` | opening | The drawer is counted and today's shift is open |
| `test_print` | opening | Each printer: staff print a test sheet |
| `test_shot` | opening | Each booth: staff take a test photo |
| `ticket_sales` | closing | No iPad is in the middle of a sale; `count` is how many are |
| `booth_empty` | closing | Each booth: the customers are out; `at` is when they went in |
| `orders_waiting` | closing | No ticket or add-on order waits for money |
| `prints_waiting` | closing | No print job is waiting, printing or stuck |
| `drawer_closed` | closing | The drawer is counted and today's shift is closed |
| `clean_booth` | closing | Each booth: staff clean it |
| `switch_off` | closing | Staff switch off the lights and the printers |

- **Skipping.** An item with a `skip` other than `null` can be skipped, and `skip` says what that means: `tomorrow` (evening, waits for the internet until the morning), `cash_only` (morning without internet: open anyway and sell for cash), `send_later` (morning, yesterday's photos go later), `out_of_use` (this booth, printer or iPad stays off today). The last booth and the last printer still in use cannot be out of use. Whoever skips types their name; it is kept in `mark` and goes to the area manager the same way as a cash difference (`ChecklistSkipAlert` in `GET {API}/alerts` and in the `alert` event).
- Skipping `internet` in the morning also lets `cloud`, `bank` and `photos_sent` pass while they wait for the internet, under the same name, with one report only. When a printer is out of use, its test sheet is no longer on the list.
- A skipped item that the machine sees fine again becomes `ok` by itself. `tick` with `done: false` takes back a tick or a skip. Nobody can tick for the machine: 409 `invalid_state`.
- `ready` means nothing holds the list up. `finish` checks once more before it accepts, then keeps the name and the result of every item. After that `GET` answers with what was kept and checks no more, until somebody restarts the list or a new day begins.
- The day of a checklist begins at 4 in the morning (a setting), so closing late after midnight still counts as the evening before.
- `opensAt`, `closesAt` and `closingDueAt` (15 minutes before `closesAt` by default) come from the shop's settings. The board compares them with the server's clock to remind staff, and keeps no such number itself.
