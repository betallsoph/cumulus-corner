# Plan: Staff board, part 1 (ticket orders and the door iPad)

This file is the plan for the staff board (staff portal), part 1 only. The step-by-step instructions for agents are in the companion file: [`03-bang-nhan-vien-implement.en.md`](03-bang-nhan-vien-implement.en.md).

Vietnamese version: [`03-bang-nhan-vien.md`](03-bang-nhan-vien.md) and [`03-bang-nhan-vien-implement.md`](03-bang-nhan-vien-implement.md). The two versions match section by section; whenever one changes, change the other in the same commit. If they ever disagree, the Vietnamese version wins (proposed).

- Source of every decision: `docs/cumulus-plan-context-global.docx` (Vietnamese), sections 2.1, 2.3, 2.4, 3.7, 4.1, 4.8, 7.1, 7.4, 7.6, 8.3, 8.4, 8.5, 13.1, 13.5, 13.7; and section 12 of [`02-trang-mua-ve.en.md`](02-trang-mua-ve.en.md) (what the staff board must match on the ticket page).
- Status: **proposal**. Claude wrote it on 17/12 so an agent can build it ahead on mock data while spare usage is left. On the evening of 17/12 the PO told the agent to build it; the PO has not read it closely or decided each point yet. Anything not marked "Decided" is proposed. Part 1 was built in React, moved to SvelteKit on the night of 19/12 as the PO decided, and merged into main on 19/12.

**How to read this file**

- **Decided**: the PO decided it and it is recorded in the docx. Agents must not change it.
- **Proposed**: Claude suggested it and the PO has not decided yet. Agents implement the proposal, but every temporary number must live in `src/config.ts` and every piece of copy in `src/copy.ts`, so the PO can change it in one place.
- Anything this file does not mention: agents do not invent new features. Write it down as a question in the handover report.

---

## 1. What part 1 does

Shop staff stand at the counter in front of a 27-inch screen, using a mouse and keyboard:

1. See every ticket order from the door iPad, in every status, updated live without reloading.
2. Orders that need staff rise into their own column, oldest first: waiting for cash, late payment, wrong amount, paid twice.
3. Press "Đã thu" (received) on a cash order; the server issues the ticket; the board shows the queue number and PIN to hand over.
4. Create a manual ticket when the bank is down or a customer pays cash without using the iPad.
5. See whether the door iPad is running or disconnected, which screen it is on, which order it has open; press "Đưa iPad về màn chờ" (send iPad back to Idle).
6. Search orders by the short order code customers read out (e.g. D417).

Like the ticket page, the board runs right away on mock data that follows the API contract in section 8. Later, payment and api-gateway that follow the same contract can be plugged in.

## 2. What has been decided (from the docx)

| Topic | Decided | Docx section |
|---|---|---|
| Technology | React, TypeScript | 13.1 |
| Hosting | The hub server in the shop | 13.1 |
| Folder | `web/staff-portal/` | 1.3, 13.1 |
| Machine | The Windows PC at the counter, opened in an up-to-date Chrome or Edge | 3.7 |
| Screen | 27-inch 2K (2560×1440); Windows scaling 100 to 125% | 3.7 |
| Must show | Every ticket order status: waiting for payment; paid; paid late after expiry; paid twice; wrong amount; waiting for cash; expired; cancelled | 13.5 |
| Must show | Door iPad: running; which screen it is on; disconnected | 13.5 |
| Button | "Đưa iPad về màn chờ": only resets the screen; an order awaiting payment is kept until it expires | 13.5 |
| Manual tickets | Staff create manual tickets when the network is down or the customer pays cash | 8.3, 13.5 |
| Cash orders | Show up on the staff board waiting for confirmation | 13.2 |
| Late, duplicate or wrong-amount payments | Never swallow customer money: issue a ticket or hand over to staff | 7.6, 13.2 |
| Zalo send failure | The staff board shows one line | 7.6 |
| PIN | 6 digits, single use, expires after 30 to 60 minutes | 7.1, 8.3 |
| Device key | Every machine (the staff PC included) has its own key; the gateway rejects unknown devices | 4.8 |
| Live status channel | The gateway has this channel so the staff board updates without reloading | 4.8 |
| Chain readiness (provisional) | Everything carries a shop code; order codes never clash between shops | 4.1 |
| Who sees what (provisional) | Shop staff see their own shop | 2.4 |
| Look | No emoji, no icons | 13.7 |

## 3. Not in part 1, and why

| Item | Why later |
|---|---|
| Add-on order cards from the booth (Kanban "[Buồng 1] In thêm 1 tấm, đợi thu 15k") | Needs the booth app; the add-on flow is not detailed yet (7.3, 7.4) |
| Print jobs, printers, the "In ở máy quầy" button | print-worker not discussed in detail (13.5 says so) |
| End-of-shift cash reconciliation screen | Decided that it must exist and be done carefully (8.5), but still open: what gap triggers a report, who handles it, whether the drawer is counted at shift start. Build after that is settled |
| Comparing booth sessions with tickets sold | Needs session data from the booth app (8.5) |
| Booth health, booth app updates | Approach not decided (4.10, 4.11) |
| Staff login, per-level permissions | Not discussed |

The layout in section 4 leaves room for these columns, so later parts slot in without a rewrite.

## 4. Screen layout (proposed)

One screen, no page changes. Designed for browser windows from 1920×1080 to 2560×1440 (a 2K screen at 125% scaling gives the browser about 2048×1152). No horizontal scrollbar; a long column scrolls inside itself.

**Top bar**, one row:

- Shop name and shop code (e.g. "Cumulus Corner Đà Lạt · DL01").
- Bank status: "Ngân hàng: bình thường" or "Ngân hàng gián đoạn, chỉ nhận tiền mặt" (red text).
- Queue: "Đang chờ: 2 nhóm, khoảng 15 phút" (the same numbers the iPad shows).
- Server time, hh:mm:ss.
- The board's own connection: "Đang cập nhật liền tay" or "Mất kết nối với máy chủ, đang thử lại" (red, with "cập nhật lần cuối lúc hh:mm:ss").
- The "Tạo vé tay" (manual ticket) button.

**Below, three columns** (following the Kanban direction in docx 3.7: task cards rise in the order they need doing):

1. **"Cần xử lý" (needs action) column** (about 1/3 wide): cards for orders that need staff (section 5), oldest on top. Each card: the order code very large, the reason in words ("Chờ thu tiền mặt", "Tiền về trễ, chưa có vé"...), package name, group size, the amount to collect or the amount received, time created, how long it has waited, and the main action button. Empty column: "Không có việc gì cần xử lý".
2. **"Đơn hôm nay" (today's orders) column** (widest): a table of every order today, newest on top. A search box for the order code, and a row of status filters (Tất cả, Đang chờ tiền, Đã trả, Tiền về trễ, Chuyển trùng, Sai số tiền, Chờ thu tiền mặt, Hết hạn, Đã hủy), each with its count. Each row: time created, order code, status, package, group size, amount, payment method, queue number (if ticketed), Zalo number masked like on the iPad (0912 *** 678), and a "Gửi Zalo lỗi" line if sending failed. Clicking a row opens the detail panel (section 6).
3. **"iPad ở cửa" (door iPads) column** (narrow): one card per iPad. Name ("iPad cửa 1"), "Đang chạy" or "Mất kết nối" (red), current screen, open order (code), last report time, page build, and the "Đưa iPad về màn chờ" button.

Later columns (one per booth, print jobs) slot in between columns 1 and 2.

**Keyboard shortcuts** (proposed, per docx 3.7: shortcuts for frequent actions):

| Key | Action |
|---|---|
| `/` | Focus the order code search |
| `N` | Open "Tạo vé tay" |
| `↑` `↓` | Move between cards in "Cần xử lý" |
| `Enter` | Press the main action of the selected card (still through the confirm dialog) |
| `Esc` | Close the open dialog |

Shortcuts do nothing while typing in an input.

## 5. Order statuses and staff work

Status names follow the list in docx 13.5 exactly (**decided** in meaning; the wording is proposed).

| `status` | Label | When it is in "Cần xử lý" | Main action | Other actions |
|---|---|---|---|---|
| `awaiting_payment` | Đang chờ tiền | Never | | Cancel |
| `awaiting_cash` | Chờ thu tiền mặt | Always, until received, cancelled or expired | Đã thu (received) | Cancel |
| `paid` | Đã trả | Never | | Show PIN |
| `paid_late` | Tiền về trễ | While it has no ticket | Issue ticket | Cancel and refund (no ticket); Show PIN (ticketed) |
| `duplicate` | Chuyển trùng | Until "Đã xử lý" (extra money refunded) | Đã xử lý (handled) | Show PIN |
| `wrong_amount` | Sai số tiền | Until "Đã xử lý" (ticketed) or "Issue ticket" (no ticket) | Issue ticket (no ticket), or Đã xử lý (ticketed) | Cancel and refund (no ticket); Show PIN (ticketed) |
| `expired` | Hết hạn | Never | | |
| `cancelled` | Đã hủy | Never | | |

- The server decides which orders need action (the `needsAction` field); the board only displays it. The mock follows the table above exactly.
- An order with `payments` (money received) lists every payment in its detail: amount, time, transaction reference. Paid twice shows two payments; wrong amount shows the received amount against the amount due.

## 6. Actions (proposed)

Every action goes through a small confirm dialog whose confirm button uses roomio's primary button style. When an action succeeds the order changes on the board at once (the server returns the new order, and the live channel also reports it).

| Action | Allowed on | Note required | What the server does | What the iPad sees |
|---|---|---|---|---|
| **Đã thu** (received) | `awaiting_cash` orders | No | Moves to `paid`, issues the ticket, returns queue number and PIN | If still on side screen A: screen 5 |
| **Cấp vé** (issue ticket) | `paid_late` or `wrong_amount` without a ticket | Yes (e.g. "collected 10k more in cash") | Issues the ticket, returns queue number and PIN | If still on side screen B: screen 5 |
| **Đã xử lý** (handled) | `duplicate`; `wrong_amount` with a ticket | Yes (e.g. "refunded 99k by bank transfer") | Marks handled, removes it from "Cần xử lý" | No change |
| **Hủy** (cancel) | Orders without a ticket, not expired, not cancelled | Yes | Moves to `cancelled`; if money was received the note must say it was refunded | Side screen B "Đơn đã được nhân viên hủy." |
| **Hiện mã PIN** (show PIN) | Ticketed orders | No | Returns the PIN; records in the order history which machine viewed it and when | No change |
| **Đưa iPad về màn chờ** | iPad card | No | Sends `reset` to the iPad; that iPad's order awaiting payment is recorded as left and kept until it expires | Idle |
| **Tạo vé tay** (manual ticket) | Top bar button | Optional | Creates an order with `source: manual`, `method: cash`, `paid`, with a ticket | No change |

**Order detail panel** (opens when a row or card is clicked): every field of the order, every payment, the history (created, payments, who pressed what, notes), and the actions valid for that order.

**Handover dialog** (after Đã thu, Cấp vé, Tạo vé tay, Hiện mã PIN): the queue number and the PIN very large, the PIN split in groups of three like on the iPad ("482 913"), the expiry time, and an "Đã đưa khách" (handed over) button to close it. The PIN lives only in page memory while the dialog is open; order lists never contain a PIN.

**Manual ticket**: pick a package (5 buttons in tier order, in the same tier colors as the ticket page cards), pick the group size, the amount comes from this shop's package price (not editable), a note box, and the "Tạo vé" button. The method is always cash.

## 7. Door iPads

- The iPad reports every 5 seconds (ticket page plan sections 7 and 8.4).
- The server marks an iPad disconnected after 15 seconds without a report (**proposed**, `deviceOfflineSec` on the server; the mock uses 15).
- Screen names shown as words: `idle` Màn chờ, `package` Chọn gói, `info` Thông tin, `payment` Thanh toán, `done` Xong, `cash` Trả tiền mặt, `counter` Mời ra quầy, `paused` Tạm ngưng.
- "Đưa iPad về màn chờ" always asks first: "iPad cửa 1 đang ở màn Thanh toán, đơn D417. Đưa về màn chờ?". If the iPad is disconnected the button still works; the server keeps the command and delivers it when the iPad reconnects (**proposed**).

## 8. Staff API contract (proposed)

This contract is **proposed**, to be decided when building api-gateway and payment. It lives in `shared-contracts` like the ticket page contract: `shared-contracts/api/staff.md`, `staff.en.md`, `staff.openapi.yaml`, with data types in `shared-contracts/schemas/staff.schema.json`.

### 8.1 General

- The base address comes from `VITE_STAFF_API` at build time, e.g. `/api/payment/staff`. Empty means the board runs on mock data.
- Every call sends `Authorization: Device <key>` when the machine has a key, read from browser storage key `staff.deviceKey` (docx 4.8: the staff PC has its own key too). How the key gets onto the machine is decided when building the gateway.
- JSON in and out; times as ISO 8601 with time zone; errors as `{ "error": { "code": "...", "message": "..." } }` like the ticket page.

| HTTP | `code` | What the board does |
|---|---|---|
| 400 | `invalid_request` | Show the error inside the open dialog, keep the dialog open |
| 401 | `unauthorized_device` | Cover the whole board with "Máy này chưa được cấp quyền. Báo quản lý." |
| 404 | `order_not_found` | Show "Không tìm thấy đơn", reload the list |
| 409 | `invalid_state` | The order changed elsewhere: show "Đơn vừa thay đổi, xem lại rồi bấm lại", reload that order |
| other, or network error | | Show "Chưa làm được, thử lại", change nothing on the board |

### 8.2 Data types

Reuses `Lang`, `Text`, `Package`, `Catalog`, `PosStatus`, `OrderStatus`, `Screen` from the ticket page contract.

```ts
interface StaffStatus extends PosStatus {
  shop: { code: string; name: string };   // docx 4.1: everything carries a shop code
}

interface Payment {
  amountVnd: number;
  at: string;                 // when the money arrived
  ref: string;                // payment gateway transaction reference
}

type HistoryAction =
  | "created" | "payment" | "left" | "expired" | "ticket_issued"
  | "cash_confirmed" | "resolved" | "cancelled" | "pin_revealed"
  | "zalo_sent" | "zalo_failed";

interface HistoryEntry {
  at: string;
  action: HistoryAction;
  note: string | null;
  by: string | null;          // which machine pressed it (no staff login yet)
}

interface StaffOrder {
  id: string;
  code: string;               // short order code, unique across shops
  shopCode: string;
  source: "ipad" | "manual";
  deviceId: string | null;    // which iPad created it; null for manual tickets
  status: OrderStatus;
  method: "bank" | "cash";
  packageId: string;
  people: number;
  amountVnd: number;          // amount due
  lang: Lang;
  zaloPhone: string | null;   // already masked, e.g. "0912 *** 678"
  zalo: "none" | "queued" | "sent" | "failed";
  createdAt: string;
  expiresAt: string;
  payments: Payment[];
  ticket: { queueNumber: string; issuedAt: string; expiresAt: string } | null; // no PIN
  needsAction: boolean;
  needsActionReason: "awaiting_cash" | "late_no_ticket" | "wrong_amount" | "duplicate" | null;
  history: HistoryEntry[];
}

interface Handover {          // only returned right after a ticket-issuing action or Show PIN
  orderId: string;
  code: string;
  queueNumber: string;
  pin: string;                // 6 digits
  expiresAt: string;
}

interface DeviceStatus {
  id: string;                 // e.g. "door-1"
  name: string;               // e.g. "iPad cửa 1"
  online: boolean;            // decided by the server, section 7
  lastSeenAt: string | null;
  screen: Screen | null;
  lang: Lang | null;
  orderId: string | null;
  orderCode: string | null;
  build: string | null;
  resetPending: boolean;      // "send to Idle" pressed but not yet delivered
}

interface NoteRequest { note: string }               // must not be empty
interface ManualTicketRequest { packageId: string; people: number; note: string | null }
```

The board never receives a full Zalo number: the server masks it first (**proposed**, because the counter screen shows customer phone numbers, docx 3.7).

### 8.3 Routes

| Call | Sends | Returns |
|---|---|---|
| `GET {API}/status` | | 200 `StaffStatus` |
| `GET {API}/catalog` | | 200 `Catalog` (this shop's prices) |
| `GET {API}/orders?day=YYYY-MM-DD` | | 200 `{ orders: StaffOrder[] }`, newest first; without `day`, today in shop time |
| `GET {API}/orders/{id}` | | 200 `StaffOrder`; 404 |
| `POST {API}/orders/{id}/confirm-cash` | | 200 `{ order, handover }`; 409 if no longer `awaiting_cash` |
| `POST {API}/orders/{id}/issue-ticket` | `NoteRequest` | 200 `{ order, handover }`; 409 if the order cannot get a ticket this way |
| `POST {API}/orders/{id}/resolve` | `NoteRequest` | 200 `StaffOrder`; 409 if there is nothing to handle |
| `POST {API}/orders/{id}/cancel` | `NoteRequest` | 200 `StaffOrder`; 409 if the order has a ticket |
| `POST {API}/orders/{id}/reveal-pin` | | 200 `Handover`; 409 if there is no ticket |
| `POST {API}/tickets` | `ManualTicketRequest` | 201 `{ order, handover }` |
| `GET {API}/devices` | | 200 `{ devices: DeviceStatus[] }` |
| `POST {API}/devices/{id}/reset` | | 204; the server sends `reset` to that iPad |
| `GET {API}/events` | | Live channel, section 8.4 |

### 8.4 Live channel

Same style as the ticket page (Server-Sent Events, read with `fetch` so the device key can be sent):

```
event: order
data: {StaffOrder}

event: device
data: {DeviceStatus}

event: status
data: {StaffStatus}

event: catalog
data: {}

: ping
```

- The server sends `: ping` every 15 seconds.
- When the channel drops: reconnect after 1, 2, 5, 10 seconds, then every 10 seconds; more than 35 seconds of silence counts as dropped. While dropped: call `GET /orders`, `GET /devices`, `GET /status` every 5 seconds (**proposed**), and the top bar shows the disconnection.

## 9. Mock data and scenarios

Without `VITE_STAFF_API` the board runs on a mock server inside the page that follows the contract in section 8, including the live channel. Choose a scenario with `?demo=<name>` (default `demo`). Add `&panel=1` to show a simulation panel at the side so the PO can press things.

| Scenario | Situation |
|---|---|
| `demo` | A normal mid-day: about 20 orders in every status, 1 iPad running; a new order about every 20 seconds; a new cash order after 10 seconds |
| `quiet` | Start of the day, no orders yet; the iPad is on Idle |
| `rush` | Busy hour: 6 orders waiting for cash, 2 late payments without tickets, 1 wrong amount, 1 paid twice; the "Cần xử lý" column must scroll |
| `ipad-offline` | The iPad disconnects after 10 seconds and comes back after 40 seconds |
| `two-ipads` | Two door iPads (checks the iPad column when a shop has two) |
| `bank-off` | Bank unavailable |
| `stream-down` | The live channel never connects; the board still updates by polling |
| `hub-down` | The server does not answer for 30 seconds, then comes back |
| `conflict` | Pressing "Đã thu" gets a 409 because the order just expired |
| `zalo-fail` | Sending the ticket code via Zalo fails for a few orders |
| `unauthorized` | The machine is not authorized (401) |

The simulation panel (`&panel=1`) has buttons for: add a paid bank order, add a cash order, add a late payment, add a wrong amount, add a duplicate payment, iPad disconnects or reconnects, iPad changes screen, bank down or back, cut the live channel.

The 5 packages are read directly from `shared-contracts/data/packages.json`, like the ticket page.

## 10. UI (proposed)

- **Proposed:** use roomio's UI like the ticket page (ticket page plan section 4, "Shared UI"): the same verbatim style file, Tailwind 4.3.3, Google Sans, the same buttons, cards, tabs and hover effect. Reason: one shop, one look; staff get used to it; nothing to choose again.
- **Proposed:** keep **roomio's own sizes** (roomio is built for desktops, the same kind of machine as the counter PC), not enlarged like the iPad. Body text at least 16px so it reads clearly from 50 to 70cm (docx 3.7); order codes, queue numbers and PINs much larger.
- Order statuses show as words on a light background (roomio's label style); no icons (**decided**, 13.7). Colors by group: needs action (light orange), done (light green), expired or cancelled (grey), error (light red).
- The package buttons in "Tạo vé tay" use the ticket page tier colors.
- Vietnamese only (**proposed**: the staff are Vietnamese); all copy in `src/copy.ts` so another language is easy later.
- No sound for new orders in part 1 (**proposed**, listed in section 13).

## 11. Temporary numbers (all in `src/config.ts`)

| Name | Temporary value | Used for |
|---|---|---|
| `pollWhileDisconnectedSec` | 5 | Polling while the live channel is down |
| `streamSilenceSec` | 35 | Silence after which the channel counts as dropped |
| `reconnectBackoffSec` | 1, 2, 5, 10 | Reconnecting the channel |
| `mockDeviceOfflineSec` | 15 | When the mock server marks an iPad disconnected |
| `waitingWarnMin` | 5 | A "Cần xử lý" card waiting longer than this shows its wait time in red |
| `noteMaxLength` | 200 | Note length |

## 12. What the server must match

Written down so payment and api-gateway get it right. The staff board does not do these things.

- Follow the contract in section 8 and the ticket page contract; both share one order store.
- Compute `needsAction` and `needsActionReason` exactly as the table in section 5.
- Never send a PIN in lists or on the live channel; only inside `Handover`, and record every time one is returned.
- Mask Zalo numbers before sending them to the board.
- "Đã thu" and "Cấp vé" move an iPad still on side screen A or B to screen 5 (through the ticket page `order` event).
- "Hủy" moves an iPad that has that order open to side screen B with "Đơn đã được nhân viên hủy."
- "Đưa iPad về màn chờ" sends `reset` to exactly that iPad; if it is disconnected, keep the command until it reconnects.
- Short order codes are searchable on the board and never clash between shops (docx 4.1).
- Manual tickets also count toward the cash that should be in the drawer, for the later end-of-shift reconciliation screen (docx 8.5).
- Record which machine pressed what; switch to recording the person once staff login exists.

## 13. Open, waiting for the PO

1. This whole file is a proposal. The PO reads it and decides the three-column layout, the actions in section 6, and the status labels.
2. Whether the staff board uses roomio's UI like the ticket page, and whether it keeps roomio's sizes or enlarges them.
3. How cash customers get their PIN: read quietly, written on paper, a small printed slip, or sent via Zalo if they gave a number. The counter screen faces the staff so customers can hardly see it (docx 3.7).
4. Whether staff may look up the PIN of a paid order (customer forgot it), or must issue a new ticket instead.
5. Cancelling an order that already received money: refund by hand outside the system with only a note on the board, or later through the payment gateway.
6. Whether a sound should play when a new cash order arrives.
7. Whether staff log in (one code each) so the board knows who pressed what, especially for cash reconciliation (docx 8.5).
8. Vietnamese only, or Vietnamese and English.
9. Whether manual tickets allow discounts or edited amounts (this file proposes no).
