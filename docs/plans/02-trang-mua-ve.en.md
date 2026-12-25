# Plan: Ticket page on the door iPad

This file is the plan for the ticket page only. The step-by-step instructions for agents are in the companion file: [`02-trang-mua-ve-implement.en.md`](02-trang-mua-ve-implement.en.md).

Vietnamese version: [`02-trang-mua-ve.md`](02-trang-mua-ve.md) and [`02-trang-mua-ve-implement.md`](02-trang-mua-ve-implement.md). The two versions match section by section; whenever one changes, change the other in the same commit. If they ever disagree, the Vietnamese version wins (proposed).

- Source of every decision: `docs/cumulus-plan-context-global.docx` (Vietnamese), sections 7.1, 7.6, 8, 9.3, 13.1, 13.2, 13.5, 13.6, 13.7.
- Number 01 is reserved for the background upload page (its first version was built before plan files existed), as in the example in section 0.3.
- Status: an agent built it on branch `pos-page`, applied the roomio UI (section 4, "Shared UI") and fixed the issues Claude found; on 17/12 Claude reviewed it and merged it into `main`, together with running the tests on the WebKit engine. Still waiting for the PO to try it on a real iPad in Safari.

**How to read this file**

- **Decided**: the PO decided it and it is recorded in the docx. Agents must not change it.
- **Proposed**: Claude suggested it and the PO has not decided yet. Agents implement the proposal, but every temporary number must live in `src/config.ts` and every piece of copy in `src/i18n.ts`, so the PO can change it in one place.
- Anything this file does not mention: agents do not invent new features. Write it down as a question in the handover report (see the implement file).

---

## 1. What this page does

A customer standing at the shop door buys a ticket by themselves on the iPad:

1. Choose a package and the number of people in the group.
2. Enter a Zalo number to receive the ticket code and photos (skipped for packages without digital copies).
3. Pay with a VietQR code, or press "Trả tiền mặt ở quầy" (pay cash at the counter).
4. Receive a queue number (public; the TV calls it) and a 6-digit PIN (secret; entered on the iPad inside the booth).

This page does **not** build the back end (payment, api-gateway), the staff board, or the TV caller. Like the upload page, it runs right away on mock data that follows the API contract in section 8. Later, a back end that follows the same contract can be plugged in.

## 2. What has been decided (from the docx)

| Topic | Decided | Docx section |
|---|---|---|
| Technology | A web page (React, TypeScript, built with Vite). No separate Swift app | 13.1, 13.2 |
| Hosting | The hub server in the shop; the iPad opens it over the local network. Reason: fast, still opens when the internet is down, cash sales keep working | 13.1 |
| Folder | `web/customer-portal/pos/` | 13.1 |
| Screens | 5 screens (provisionally decided): Idle, Package, Info, Payment, Done | 7.1, 13.2 |
| Idle screen | Sample photos slideshow; "Chạm để bắt đầu" (touch to start); choose Vietnamese or English; a queue status line, e.g. "Đang chờ: 2 nhóm, khoảng 15 phút" | 13.2 |
| Package screen | 5 package cards from shared data (price changes without code changes); VIP Đêm is highlighted; asks for the group size | 13.2 |
| Info screen | Zalo number to receive photos, consent checkbox. Skipped for the Học Sinh package, which has no digital copies | 13.2, 9.3 |
| Payment screen | VietQR code with amount and order note prefilled; countdown; a "waiting for payment" line; a "pay cash at the counter" button. Cash orders show up on the staff board waiting for confirmation | 13.2 |
| Done screen | Queue number (e.g. A023) and 6-digit PIN; if a Zalo number was given, the code is also sent via Zalo; returns to Idle after about 30 seconds | 7.1, 13.2 |
| PIN | 6 digits, single use, expires after 30 to 60 minutes. The queue number and the PIN are two different codes | 7.1, 8.3 |
| Abandoned flow | No touch for 60 to 90 seconds returns to Idle. Staff can press "Đưa iPad về màn chờ" (send iPad back to Idle) on the staff board | 13.2, 13.5 |
| Order awaiting payment | Returning to Idle only resets the screen; the order is kept until it expires, so late transfers still match | 13.5 |
| Late, duplicate or wrong-amount payments | Never swallow customer money: issue a ticket or hand over to staff | 7.6, 13.2 |
| iPad reloads while waiting for payment | Order state lives on the server; after reload the same order is shown | 13.2 |
| Internet down | Hide the bank QR, offer cash only | 13.2 |
| Customers poking around | Lock the iPad to this page with iPadOS Guided Access | 13.2 |
| iPad status reports | Report to the server regularly (e.g. every few seconds): current screen, still connected | 13.5 |
| Languages | Vietnamese and English only; Korean customers use English | 13.1 |
| TV display / mosaic consent | Not asked at the door iPad; asked at the end of the session inside the booth | 13.2 |
| UI | Copy roomio's UI **exactly**: colors, font, borders, shadows, radii, press effect (sink then bounce on touch), hover, button styles, card styles. Take every value from roomio's source code, never guess from screenshots | 13.7 |
| Look | No emoji, no icons (roomio uses icons; this page does not) | 13.7 |
| Device key | Every device (door iPad...) has its own key; the gateway rejects unknown devices | 4.8 |
| Live status channel | The gateway has this channel so the iPad knows when money arrived and can switch screens | 4.8 |

## 3. Overall flow

```
Idle
  └─ touch ─> Package + group size
               └─ package with digital copies ─> Info (Zalo) ─┐
               └─ package without digital copies ─────────────┤
                                                              v
                                                           Payment
                     ┌──────────────┬────────────────┼────────────────┐
                 paid,          pressed         wrong amount,      bank
                 ticket         cash            late, no ticket    down
                     v              v                v                v
                   Done       Pay cash at       See staff at     cash button
                     │        the counter       the counter      only
                     └──────── back to Idle automatically ───┘

On any screen:
  - lost contact with the server      -> Tickets paused (recovers when back)
  - staff press "send iPad to Idle"   -> Idle
  - no touch for too long (screens 2, 3) -> "Are you still there?" -> Idle
```

The 5 main screens are decided. The three side screens (Pay cash at the counter, See staff at the counter, Tickets paused) and the idle reminder are **proposed**: they add no steps for the customer; they are how the page shows situations the docx requires us to handle.

## 4. Screens

Size: the iPad at the door stays in one place, so the page is **landscape only** (decided by the PO, 25/12); there is no portrait layout. **Proposed** (25/12): a 13-inch iPad (1366×1024). The page is drawn for 11 inches (1180×820) and everything is a fifth larger on 13 inches, so an 11-inch iPad can stand in when the big one breaks.

Buttons at least 64px tall, body text 20px or larger. No text input ever opens the iPad keyboard (see screen 3).

Every screen must fit within one iPad screen without scrolling, at both 13 and 11 inches, including when the demo banner is shown. Customers at a kiosk usually do not know they can scroll.

### Shared UI (from roomio)

**Decided** (PO, 14/12): copy roomio's UI exactly (repo `betallsoph/roomio`, on the PO's Mac at `~/Desktop/xxx/roomio`). Every value comes from the source code, never guessed from screenshots.

Source files in roomio:

| File | What to take |
|---|---|
| `apps/web/src/routes/layout.css` | Tokens in `@theme`, shadows `--shadow-primary` / `--shadow-secondary`, the primary button color, `.roomio-button`, `.roomio-button-white`, `.roomio-card`, `.roomio-blue-card`, `.roomio-window*`, `.roomio-tabs` / `.roomio-tab*`, `.segmented-control*`, `.roomio-grid-bg`, the pressed rule (1px sink, shadow removed), `.tap-sink`, `.tap-bounce` and `@keyframes tap-bounce`, the white circular hover wipe, small text animations, tap highlight suppression |
| `apps/web/src/routes/+layout.svelte` | The three page-wide handlers: touch sinks (`tap-sink`), 100ms later switches to bounce (`tap-bounce`), touch only; sets the hover wipe origin from the pointer entry point; removes the bounce class when it ends |
| `apps/web/src/lib/tap-target.ts` | Which elements get the sink and bounce |
| `apps/web/src/lib/roomio-button-classes.ts`, `RoomioButton.svelte` | Button variants (primary, secondary, danger, text, link) and the busy state |
| `packages/ui/src/button-feedback.core.ts`, `button-feedback.css` | Busy and done feedback on buttons |
| `apps/web/src/lib/showcase/`, `apps/web/src/routes/showcase/+page.svelte` | Reference specimens for type, color, buttons, cards, inputs, tabs, status, window chrome |
| `apps/web/static/fonts/GoogleSansOTF/` | Google Sans 400, 500, 700 |

How to apply (**proposed**, written in the agent prompt on 14/12):

- **Decided** (PO left it to Claude, 15/12): use `tailwindcss` and `@tailwindcss/vite` 4.3.3, exactly the versions roomio locks, so classes like `bg-blue-200`, `rounded-lg`, `shadow-secondary` resolve to the same values as in roomio. Tailwind 4 defines colors its own way; hand-copied color codes drift.
- Copy the CSS rules verbatim and keep the class names; port the three page-wide handlers into one React hook that behaves identically.
- Primary buttons use roomio's primary style, secondary buttons the secondary style. Package cards use `roomio-card` with one background color per package (see screen 2); the selected package sinks like roomio's pressed state and shows a "Đang chọn" (selected) label; VIP Đêm has the blue text label "Gợi ý của tiệm" (our pick). The step bar uses `roomio-tabs`. The group size picker uses `segmented-control`. Sample photos, the QR code, the queue number and the PIN sit inside `roomio-window`. The background uses `roomio-grid-bg`.
- **Decided** (PO, 15/12): the only difference from roomio is **size**: roomio is built for desktop (14px button text); this page stands at the door on an iPad, so buttons stay at least 64px tall and body text at 20px or larger. Colors, borders, shadows, radii, font weights and effect timings are identical.

### Screen 1. Idle

- Sample photos play one after another, about 6 seconds each, cross-fading. No real photos yet: use 4 temporary colored tiles labeled "Ảnh mẫu 1"... in `public/samples/`; the PO replaces them later. With reduced motion enabled, stay on the first photo.
- Shop name "Cumulus Corner".
- Queue line, from the server:
  - Groups waiting: "Đang chờ: {n} nhóm, khoảng {m} phút".
  - Nobody waiting: "Không phải chờ, vào chụp liền" (**proposed** copy).
  - Numbers unavailable: hide the line; never show stale numbers.
- **Proposed** way to merge "touch to start" with the language choice: two large buttons side by side, "Tiếng Việt · Chạm để bắt đầu" and "English · Touch to start". Either button goes to screen 2 in that language. One tap fewer.
- Every return to Idle: switch back to Vietnamese, clear all previous choices, reload the package list.

### Screen 2. Package

- Step bar at the top: "Chọn gói · Zalo · Thanh toán" (Package · Zalo · Payment), current step in bold. For packages without digital copies, the "Zalo" step is dropped. Text only, no icons; roomio tab style.
- A small language toggle in the corner (on every screen except Idle) switches in place without losing choices.
- 5 package cards ordered by tier, in one row. The PO found the cards too wordy (25/12), so they carry few words and a drawing. Each card shows:
  - A drawing of what the customer takes home: as many prints as the package has (strips or large prints), plus a phone when digital copies are included. The number and shape come from `prints` in the package data. The drawing is temporary, until there are real sample photos.
  - Package name and price ("99.000đ" / "99,000 VND").
  - How many prints ("2 photo strips", "5 large prints") and how many minutes.
- One line under the row gives the full details of the selected package: minutes in the booth, number of poses, prints and files. With nothing selected it says "Touch a package to see what you get."
- **One background color per package** (PO's idea, 15/12; Claude picked the colors). Use Tailwind's 100-level colors, as light as roomio's blue card (`blue-100`), keeping `roomio-card`'s 2px black border and hard shadow. The color is tied to the package tier, so adding or changing packages needs few edits:

  | Tier | Package | Background |
  |---|---|---|
  | 1 | Học Sinh Đà Lạt | `bg-yellow-100` |
  | 2 | Đà Lạt Cặp Đôi | `bg-pink-100` |
  | 3 | Nhóm Bạn Du Hí | `bg-green-100` |
  | 4 | Combo VIP Đêm | `bg-violet-100` |
  | 5 | Gói Thượng Lưu | `bg-orange-100` |
  | other | new package without a color | white, like `roomio-card` |

- **Selected package** (Claude's choice, 15/12): since every package has a color, the selected card no longer changes color; it stays in roomio's "pressed" pose (1px sink, shadow removed, exactly the pressed rule in `layout.css`) and shows the label "Đang chọn" (roomio label style: small, bold, blue `blue-600`).
- VIP Đêm is highlighted with the blue text label "Gợi ý của tiệm" (same label style). **Proposed**: the label wording.
- The group size question sits **on this screen**, below the cards. **Proposed**, reason: the Học Sinh package skips the Info screen, so a question placed there would never be asked to Học Sinh customers.
  - A row of number buttons 1, 2, 3... up to the maximum, in roomio's segmented control style (`segmented-control`). The maximum comes from the package's `maxPeople`; packages without it (currently all 5) use `defaultMaxPeople` from config, temporarily 8.
  - No number is preselected; the customer must tap one.
  - Switching to a package whose maximum is below the chosen number clears the group size.
- **Decided** (PO, 25/12): a customer who already had a session today gets **20% off** another round. Next to the group size there is a button "Có mã vé cũ? Giảm 20%" (have an old ticket code? 20% off). It opens a number pad for the 6-digit code of the old ticket; at the sixth digit the page asks the server. When the code is right, every package card shows the lower price with the old one crossed out.
  - The old ticket must be a full-price ticket used in a booth today, and each ticket gives the discount once. A discounted ticket earns no further discount.
  - The lower price is rounded down to whole thousands: 39,000đ becomes 31,000đ, 79,000đ becomes 63,000đ, 99,000đ becomes 79,000đ, 149,000đ becomes 119,000đ, 169,000đ becomes 135,000đ.
  - When the customer changes the package and creates a new order, the earlier unpaid order is cancelled, so one code never lowers two orders.
  - Tickets that staff sell by hand at the counter do not have this discount yet; a customer who wants it buys on the iPad, and can still pay cash.
- "Tiếp tục" (Continue) only works when a package and a group size are chosen. Pressing it too early shows the hint "Chọn số người để tiếp tục".
- "Quay lại" (Back) returns to Idle.

### Screen 3. Info (Zalo)

Only shown when the package has `digital = true`. Học Sinh goes straight from screen 2 to screen 4.

- Title "Nhận ảnh qua Zalo" (get your photos on Zalo) and one short explanatory sentence.
- A field showing the number being typed, formatted "0912 345 678".
- **A custom-drawn number pad** (0 to 9, "Xóa" delete, "Xóa hết" clear) with large keys. **Proposed**, reason: without the iPad keyboard the layout never shifts, customers cannot type random text, and there is no input field to escape the page.
- Number check: a Vietnamese mobile number has 10 digits, starts with 0, and the second digit is 3, 5, 7, 8 or 9. If not valid, show a message under the field without blocking typing. Send it to the server as `84xxxxxxxxx` (docx 9.4: Zalo needs numbers starting with 84).
- Consent checkbox: **unchecked by default**; the customer must tick it. **Proposed** copy: "Tôi đồng ý để Cumulus Corner gửi mã vé và ảnh của tôi qua Zalo tới số này." The PO should check this sentence against the personal data protection law (docx 7.1).
- "Tiếp tục" works when the number is valid and consent is ticked.
- "Bỏ qua, không dùng Zalo" (skip, I don't use Zalo): continue without a number. Under it: "Không nhập số thì bạn vẫn tải ảnh được bằng mã QR in trên ảnh." (you can still download your photos with the QR code printed on them). This button is required: foreign customers and people without Zalo must still be able to buy (docx 9.3: the QR on the print is their fallback).
- "Quay lại" returns to screen 2 keeping the package and group size.

### Screen 4. Payment

On entering this screen the page creates the order on the server (section 8). While waiting, show "Đang tạo mã thanh toán". On failure show "Chưa tạo được mã thanh toán." with "Thử lại" (try again) and "Trả tiền mặt ở quầy".

**State 4a: waiting for payment** (bank working normally)

- A large VietQR code (at least 320px), drawn on the iPad from the `bank.qrPayload` string returned by the server.
- Next to it: package name, group size, the amount in large type; the transfer note (`bank.transferNote`) in case the customer has to type it.
- Instruction: "Mở app ngân hàng, quét mã này. Số tiền và nội dung đã điền sẵn."
- Countdown "Mã còn dùng được 04:52", counting to `bank.expiresAt` using server time (section 8.6).
- The line "Đang chờ tiền về" (waiting for your payment). Text only, may pulse gently; no icons.
- "Trả tiền mặt ở quầy": switch this order to cash, then go to side screen A.
- "Đổi gói" (change package): tell the server the customer left (the order is kept until it expires, per docx 13.5), go back to screen 2 with the previous choices. Coming back to screen 4 creates a new order.
- **No** idle timer on this screen: the customer is busy with their phone. Only the QR expiry counts.
- Payment arrives and the order has a ticket: go to screen 5.

**State 4b: code expired**

- Replace the QR with the title "Mã thanh toán đã hết hạn" and "Nếu bạn đã chuyển khoản, chờ một chút, tiền về là trang tự đổi. Chưa chuyển thì tạo mã mới."
- Buttons "Tạo mã mới" (renew the same order), "Trả tiền mặt ở quầy", "Về màn đầu" (back to start).
- Still listening for payment: a late payment with a ticket goes to screen 5; without a ticket, to side screen B.
- No touch for 60 seconds (`qrExpiredReturnSec`) returns to Idle. **Proposed** number.

**State 4c: cash only**

- When the server reports `paymentOnline = false` on entering the screen: no QR is created. Show "Hiện chỉ nhận tiền mặt" with "Mạng ngân hàng đang gián đoạn. Mời bạn trả tiền mặt ở quầy." and the cash button. The cash order is created only when the button is pressed.
- Bank goes down while the QR is shown: hide the code, show "Mạng ngân hàng vừa gián đoạn. Nếu bạn đã chuyển khoản, báo nhân viên mã đơn {code}." with the cash button. The order is kept so late payments still match.
- Bank comes back while in 4c: **proposed**: do not bring back the old code automatically; the customer presses "Tạo mã mới" if they want.

**State 4d: lost contact with the server while waiting for payment**

- Keep the QR (money can still reach the bank), show the strip "Đang mất kết nối, chờ chút".
- Still lost after 60 seconds (`hubLostOnPaymentGraceSec`): go to side screen C with the order code. **Proposed** number.

### Screen 5. Done

- Title "Xong rồi, cảm ơn bạn".
- Two very large, clearly separated blocks:
  - "Số thứ tự" (queue number) and `ticket.queueNumber` (e.g. A023).
  - "Mã vào buồng" (booth code) and `ticket.pin`, split for readability: "482 913". Use tabular digits.
- Instructions:
  - "Chờ TV gọi số A023 rồi vào buồng."
  - "Nhập mã này trên iPad trong buồng. Mã dùng một lần, hết hạn lúc 15:40." The expiry comes from `ticket.expiresAt`.
  - "Chụp lại màn hình này để khỏi quên mã." (**proposed**)
  - With a Zalo number: "Mã vé cũng được gửi qua Zalo tới 0912 *** 678." (middle digits masked).
- "Xong" returns to Idle immediately. A small line "Tự về màn chờ sau 25 giây", counting down from 30 (`doneReturnSec`, docx: about 30 seconds).
- The page never stores the PIN in browser storage; it only lives in memory while running.

### Side screen A. Pay cash at the counter (proposed)

The docx only decides that cash orders appear on the staff board waiting for confirmation. It does not say what the iPad does meanwhile. Proposal:

- Title "Mời bạn ra quầy trả tiền mặt".
- The order code (`order.code`) in very large type, and the amount.
- "Đưa mã đơn này cho nhân viên và trả {amount}. Nhân viên sẽ đưa bạn số thứ tự và mã vào buồng."
- "Xong", returning to Idle after 30 seconds (`cashReturnSec`), so the iPad is free for the next group instead of waiting for staff.
- If staff press "Đã thu" (received) while this screen is still showing: the order has a ticket and the iPad goes to screen 5 as with QR payment.
- If the iPad is already back at Idle: the staff board must show the queue number and PIN for staff to hand over (section 12).

### Side screen B. See staff at the counter (proposed)

Used when money arrived but the server did not issue a ticket automatically: wrong amount (`wrong_amount`), late payment left to staff (`paid_late` without a ticket), or staff cancelled the order (`cancelled`).

- Title "Mời bạn ra quầy".
- One sentence by reason:
  - Wrong amount: "Số tiền chuyển chưa khớp với đơn. Nhân viên sẽ xử lý giúp bạn."
  - Late: "Tiền về sau khi mã đã hết hạn. Nhân viên sẽ xử lý giúp bạn."
  - Cancelled by staff: "Đơn đã được nhân viên hủy."
- The order code in very large type. "Xong", returning to Idle after 45 seconds (`counterReturnSec`).

### Side screen C. Tickets paused (proposed)

- Title "Tạm ngưng bán vé ở đây", text "Mời bạn ra quầy mua vé. Xin lỗi vì bất tiện."
- With an order awaiting payment, add "Nếu bạn đã chuyển khoản, báo nhân viên mã đơn {code}."
- Server says the iPad is not authorized (401): "iPad này chưa được cấp quyền. Nhân viên kiểm tra giúp."
- Retry every 5 seconds (`pausedRetrySec`). Once reconnected, run recovery (section 6.3) and return to the right screen.

### Reminder overlay "Are you still there?" (proposed)

- Only on screens 2 and 3.
- After 60 seconds without touch, show the overlay "Bạn còn đó không? Tự về màn chờ sau 15 giây." with the button "Tôi vẫn đang chọn" (I'm still here).
- 75 seconds without touch in total returns to Idle (`idleTimeoutSec` = 75, `idleWarnSec` = 15). The docx decided about 60 to 90 seconds; the exact number is open; 75 is the middle.
- Any touch restarts the count.

## 5. Temporary numbers (all in `src/config.ts`)

| Name | Temporary value | Source |
|---|---|---|
| `idleTimeoutSec` | 75 | Docx: 60 to 90 seconds, exact number not decided |
| `idleWarnSec` | 15 | Proposed |
| `doneReturnSec` | 30 | Docx: about 30 seconds |
| `cashReturnSec` | 30 | Proposed |
| `counterReturnSec` | 45 | Proposed |
| `qrExpiredReturnSec` | 60 | Proposed |
| `heartbeatSec` | 5 | Docx: e.g. every few seconds |
| `statusPollSec` | 20 | Proposed; only while the live channel is down |
| `orderPollSec` | 3 | Proposed; only while the live channel is down |
| `hubLostAfterFails` | 3 | Proposed: 3 consecutive network failures means the server is lost |
| `hubLostOnPaymentGraceSec` | 60 | Proposed |
| `pausedRetrySec` | 5 | Proposed |
| `streamSilenceSec` | 35 | Proposed: reconnect after 35 silent seconds (the server pings every 15 seconds) |
| `defaultMaxPeople` | 8 | Proposed; per-package maximum is open |
| `slideSec` | 6 | Proposed |
| `catalogRefreshMin` | 10 | Proposed |

QR lifetime and PIN expiry are decided by the **server**; the page only shows `expiresAt`. The mock uses 5 minutes for the QR and 45 minutes for the PIN.

## 6. Situations and handling

### 6.1 Situation table

| Situation | What the page does | Source |
|---|---|---|
| Customer abandons screens 2 or 3 | Reminder overlay, then Idle | Docx 13.2; the reminder is proposed |
| Customer walks away while the QR is shown | No idle timer. After the code expires, 60 seconds without touch returns to Idle and tells the server the customer left | Proposed |
| Correct payment | Screen 5 | Docx 13.2 |
| Late payment, server issues a ticket | Screen 5 (even from state 4b) | Docx 13.2 |
| Late payment, no ticket | Side screen B | Docx 13.2; the screen is proposed |
| Wrong amount | Side screen B | Docx 13.2 |
| Paid twice | Usually after the ticket exists: stay on screen 5; refunds are staff work | Docx 13.2 |
| Cash pressed | Side screen A | Docx 13.2; the screen is proposed |
| iPad reloads | Recover per section 6.3 | Docx 13.2 |
| Internet down (bank unavailable) | State 4c | Docx 13.2 |
| Hub server lost | State 4d or side screen C | Proposed |
| Staff press "send iPad to Idle" | Idle; an order awaiting payment is reported as left and kept | Docx 13.5 |
| Staff cancel the order | Side screen B with "Đơn đã được nhân viên hủy." | Proposed |
| Live channel drops | Reconnect; poll meanwhile (section 8.5) | Proposed |
| Server reports an unknown iPad (401) | Side screen C with its own sentence | Docx 4.8; the screen is proposed |
| Customers swipe, zoom, long-press | Blocked by page settings (section 10) and Guided Access | Docx 13.2 |

### 6.2 Reaction to order status

Order statuses are exactly the list the staff board must show (docx 13.5).

| `order.status` | Meaning | What the page does |
|---|---|---|
| `awaiting_payment` | Waiting for money | 4a (or 4b if `bank.expiresAt` has passed) |
| `awaiting_cash` | Waiting for cash | Side screen A |
| `paid` | Paid | Screen 5 if there is a `ticket` |
| `paid_late` | Paid after expiry | Screen 5 if there is a `ticket`, otherwise side screen B |
| `duplicate` | Paid twice | Screen 5 if there is a `ticket` (stay if already on screen 5) |
| `wrong_amount` | Wrong amount | Screen 5 if there is a `ticket`, otherwise side screen B |
| `expired` | Order expired | On screen 4: state 4b; elsewhere ignore |
| `cancelled` | Cancelled by staff | Side screen B (cancel sentence) |

General rule: **an order with a `ticket` goes to screen 5**, whatever the status. The server decides when to issue tickets; the page never guesses.

### 6.3 Recovery on page load or server reconnect

The page stores exactly one thing in browser storage: `pos.currentOrderId` (the current order id, never the PIN). When the page opens, or right after reconnecting:

1. Fetch the package list and general status. On failure go to side screen C and retry every 5 seconds.
2. No `pos.currentOrderId`: go to Idle.
3. Otherwise ask the server for that order:
   - `awaiting_payment` and the QR not expired: back to screen 4 (4a).
   - Has a `ticket` issued less than 30 seconds ago (`ticket.issuedAt`): back to screen 5 with the remaining seconds.
   - `awaiting_cash` created less than 30 seconds ago: back to side screen A.
   - Anything else (or the server does not know the order): clear `pos.currentOrderId`, go to Idle.

Clear `pos.currentOrderId` on every return to Idle.

## 7. iPad status reports

- Sent every 5 seconds (section 8.4): current screen, language, current order id, page build.
- Screen names: `idle`, `package`, `info`, `payment`, `done`, `cash`, `counter`, `paused`.
- A failed report does not change the screen by itself; it only counts toward consecutive failures for detecting a lost server.

## 8. API contract between the page and the server

This contract is **proposed**; the docx does not have one (13.2 lists it as open). Per docx 12.2, the contract lives in `shared-contracts` (agents create it in phase 1 of the implement file). Real calls go through api-gateway to payment; the page only knows one base address.

There is also a Swagger version of the same contract: `shared-contracts/api/pos.openapi.yaml` (the PO asked for it; kept). Data types have a single source, the JSON Schema files in `shared-contracts/schemas/`; **proposed**: the OpenAPI file references those schemas instead of copying them, and a test keeps the routes in `pos.md` and in the OpenAPI file in sync.

### 8.1 General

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

### 8.2 Data types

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
  outputs: Text;              // one line about prints and files shown on the card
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
  code: string;               // short order code customers read to staff, e.g. "D417"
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

### 8.3 Routes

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

### 8.4 Live channel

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

### 8.5 When the live channel drops

- Reconnect after 1, 2, 5, 10 seconds, then every 10 seconds.
- More than 35 seconds of silence (not even a ping) counts as dropped; reconnect.
- While dropped: `GET /status` every 20 seconds; with an order awaiting payment, `GET /orders/{id}` every 3 seconds. Payments still switch the screen, just a little later.

### 8.6 Server time

Each `PosStatus` gives the offset `serverTime - iPad clock`, used for every countdown. If the iPad clock is off by a few minutes, the QR countdown is still right.

### 8.7 The 5 packages data

Per docx 4.5, the price table is data in `shared-contracts` so prices change without code changes. It lives at `shared-contracts/data/packages.json`. The page's mock reads this file directly.

Numbers are exactly docx table 6.1. The output lines are temporary customer-facing copy; the PO has not named the packages in English, so the Vietnamese names are used in both languages for now.

| id | tier | Name | Price | Total / Shoot / Select (min) | Poses | Outputs (vi, temporary) | Outputs (en, temporary) | digital | highlight |
|---|---|---|---|---|---|---|---|---|---|
| `hoc-sinh` | 1 | Học Sinh Đà Lạt | 39000 | 12 / 5 / 7 | 6 | 2 dải ảnh dọc 2x6. Không kèm ảnh số | 2 photo strips (2x6). No digital copies | false | false |
| `cap-doi` | 2 | Đà Lạt Cặp Đôi | 79000 | 12 / 5 / 7 | 8 | 2 dải ảnh dọc 2x6. Quét QR tải ảnh gốc | 2 photo strips (2x6). Scan the QR code for the originals | true | false |
| `nhom-ban` | 3 | Nhóm Bạn Du Hí | 99000 | 15 / 6 / 9 | 10 | 2 tấm ảnh lớn 4x6. Ảnh gốc và GIF | 2 large 4x6 prints. Original photos and a GIF | true | false |
| `vip-dem` | 4 | Combo VIP Đêm | 149000 | 18 / 7 / 11 | unlimited (`null`) | 5 tấm ảnh lớn. Toàn bộ ảnh và video tua nhanh | 5 large prints. All photos and a time-lapse video | true | true |
| `thuong-luu` | 5 | Gói Thượng Lưu | 169000 | 22 / 8 / 14 | unlimited (`null`) | 6 tấm ảnh lớn. Toàn bộ ảnh và video tua nhanh | 6 large prints. All photos and a time-lapse video | true | false |

`maxPeople` is `null` for all 5 packages (open).

## 9. Mock data and test scenarios

Without `VITE_POS_API` the page runs on a mock server inside the page that follows the contract in section 8, including the live channel. Choose a scenario with `?demo=<name>` in the address (default `demo`). Add `&panel=1` to show a simulation panel at the side so the PO can press things.

To try the repeat discount, enter the old ticket code `246810`; every scenario accepts it.

The mock QR is **not a real VietQR string**: it is `MAU THU - KHONG CHUYEN TIEN`, with "MÃ THỬ, KHÔNG CHUYỂN TIỀN" (test code, do not pay) printed over the code. A banking app scanning it reports an invalid code.

| Scenario | What the mock server does |
|---|---|
| `demo` | Queue of 2 groups, about 15 minutes. QR lives 5 minutes. Payment arrives 8 seconds after the code is shown |
| `empty` | Queue of 0 groups |
| `busy` | Queue of 6 groups, about 45 minutes |
| `slow` | Payment arrives after 50 seconds |
| `cash` | Customer presses cash; 10 seconds later staff press "Đã thu" (the iPad is still on side screen A) |
| `cash-late` | Like `cash` but "Đã thu" comes after 60 seconds (the iPad is already back at Idle) |
| `expire` | No payment; the QR expires after 20 seconds |
| `late` | The code expires after 20 seconds; payment arrives 10 seconds later; the server still issues a ticket (`paid_late` with ticket) |
| `late-counter` | Like `late` but no ticket (`paid_late` without ticket) |
| `wrong` | A wrong amount arrives after 8 seconds (`wrong_amount`, no ticket) |
| `duplicate` | Payment arrives with a ticket; 5 seconds later a duplicate transfer (`duplicate`, ticket unchanged) |
| `bank-off` | Bank unavailable from the start (`paymentOnline = false`) |
| `bank-drop` | Bank goes down 5 seconds after the QR is shown |
| `hub-down` | The server does not answer from the start; back after 30 seconds |
| `hub-drop` | The server is lost 5 seconds after the QR is shown, back after 40 seconds; payment at 20 seconds |
| `stream-down` | The live channel never connects; payment after 8 seconds, the page still switches thanks to polling |
| `reset` | 15 seconds after leaving Idle, staff press "send iPad to Idle" |
| `staff-cancel` | 10 seconds after the QR is shown, staff cancel the order |
| `unauthorized` | Every call returns 401 `unauthorized_device` |

The simulation panel (`&panel=1`) has buttons: Correct payment; Wrong amount; Late payment (with / without ticket); Staff receive cash; Staff send iPad to Idle; Staff cancel order; Bank down / back; Server lost / back; Live channel down / back; Queue plus / minus one group. Plus a line with the latest status report the iPad sent.

## 10. Locking the iPad and running as a kiosk

On the page (agents build this):

- Block zoom, double-tap zoom, rubber-band scrolling, text selection, the long-press menu on images.
- No links leading to other pages.
- A manifest so the PO can "Add to Home Screen" on the iPad: opens full screen without an address bar. **Proposed**.
- The build uses relative paths, so the server can host the page under any path.

iPad setup (done by the PO or staff, written in the page README):

- Add the page to the Home Screen and open it from that icon.
- Turn on Guided Access (decided) and lock it to the page.
- Auto-Lock: Never. Brightness just enough.
- **Proposed**: if the iPad model supports the 80% charge limit, turn it on, since it is plugged in all day.

## 11. On-screen copy (temporary)

All copy lives in `src/i18n.ts`, like the upload page: two sets `vi` and `en` with exactly the same keys, placeholders written `{name}`. Everything is **temporary copy**; the PO edits that file directly.

| Key | Vietnamese | English |
|---|---|---|
| `shopName` | Cumulus Corner | Cumulus Corner |
| `idle.startVi` | Tiếng Việt · Chạm để bắt đầu | (stays Vietnamese) |
| `idle.startEn` | (stays English) | English · Touch to start |
| `idle.queue` | Đang chờ: {n} nhóm, khoảng {m} phút | Waiting: {n} groups, about {m} minutes |
| `idle.queueOne` | Đang chờ: 1 nhóm, khoảng {m} phút | Waiting: 1 group, about {m} minutes |
| `idle.queueEmpty` | Không phải chờ, vào chụp liền | No wait, you can go in right away |
| `lang.switch` | English | Tiếng Việt |
| `steps.package` | Chọn gói | Package |
| `steps.info` | Zalo | Zalo |
| `steps.pay` | Thanh toán | Payment |
| `common.back` | Quay lại | Back |
| `common.next` | Tiếp tục | Continue |
| `common.done` | Xong | Done |
| `common.autoReturn` | Tự về màn chờ sau {s} giây | Returning to the start in {s} seconds |
| `common.codeLabel` | Mã đơn | Order code |
| `money` | {n}đ | {n} VND |
| `pkg.title` | Chọn gói chụp | Choose a package |
| `pkg.minutes` | {t} phút trong buồng | {t} minutes in the booth |
| `pkg.poses` | {n} kiểu chụp | {n} poses |
| `pkg.posesUnlimited` | Chụp không giới hạn kiểu | Unlimited poses |
| `pkg.highlight` | Gợi ý của tiệm | Our pick |
| `pkg.selected` | Đang chọn | Selected |
| `pkg.people` | Nhóm bạn có mấy người? | How many people? |
| `pkg.needPeople` | Chọn số người để tiếp tục | Choose the number of people to continue |
| `repeat.open` | Có mã vé cũ? Giảm {n}% | Have an old ticket code? {n}% off |
| `repeat.applied` | Đã giảm {n}% nhờ mã vé cũ | {n}% off with your old ticket |
| `repeat.title` | Nhập mã vé cũ | Enter your old ticket code |
| `repeat.body` | Bạn vừa chụp hôm nay? Nhập mã 6 số của vé đó, lượt này giảm {n}%. Mỗi vé cũ được giảm một lần. | Took photos here today? Enter the 6-digit code of that ticket and get {n}% off this round. Each old ticket works once. |
| `repeat.checking` | Đang kiểm tra mã | Checking your code |
| `repeat.refused` | Mã này không được giảm. Mã phải của vé giá thường, đã chụp hôm nay và chưa dùng để giảm lần nào. | This code brings no discount. It must come from a full-price ticket used today, and it works only once. |
| `repeat.locked` | Nhập sai nhiều lần quá. Bạn chờ 5 phút rồi thử lại, hoặc quay lại mua giá thường. | Too many wrong codes. Please try again in 5 minutes, or go back and pay the regular price. |
| `repeat.network` | Chưa kiểm tra được mã. Bạn nhập lại giúp. | We couldn't check your code. Please enter it again. |
| `info.title` | Nhận ảnh qua Zalo | Get your photos on Zalo |
| `info.body` | Nhập số điện thoại có Zalo. Tiệm gửi mã vé và ảnh của bạn qua Zalo. | Enter a phone number that uses Zalo. We will send your ticket code and photos there. |
| `info.invalid` | Số chưa đúng. Số di động Việt Nam có 10 số, bắt đầu bằng 0. | This number doesn't look right. Vietnamese mobile numbers have 10 digits and start with 0. |
| `info.consent` | Tôi đồng ý để Cumulus Corner gửi mã vé và ảnh của tôi qua Zalo tới số này. | I agree that Cumulus Corner may send my ticket code and photos to this number on Zalo. |
| `info.skip` | Bỏ qua, không dùng Zalo | Skip, I don't use Zalo |
| `info.skipNote` | Không nhập số thì bạn vẫn tải ảnh được bằng mã QR in trên ảnh. | Without a number, you can still download your photos with the QR code printed on them. |
| `keypad.delete` | Xóa | Delete |
| `keypad.clear` | Xóa hết | Clear |
| `pay.title` | Quét mã để trả tiền | Scan to pay |
| `pay.creating` | Đang tạo mã thanh toán | Creating your payment code |
| `pay.createFailed` | Chưa tạo được mã thanh toán. | Couldn't create a payment code. |
| `pay.retry` | Thử lại | Try again |
| `pay.summary` | {package} · {people} người | {package} · {people} people |
| `pay.amount` | Số tiền | Amount |
| `pay.amountDiscounted` | Số tiền, đã giảm {amount} | Amount, {amount} off |
| `pay.note` | Nội dung chuyển khoản | Transfer note |
| `pay.howTo` | Mở app ngân hàng, quét mã này. Số tiền và nội dung đã điền sẵn. | Open your banking app and scan this code. The amount and note are filled in for you. |
| `pay.timeLeft` | Mã còn dùng được {t} | Code valid for {t} |
| `pay.waiting` | Đang chờ tiền về | Waiting for your payment |
| `pay.cash` | Trả tiền mặt ở quầy | Pay cash at the counter |
| `pay.changePackage` | Đổi gói | Change package |
| `pay.expiredTitle` | Mã thanh toán đã hết hạn | This payment code has expired |
| `pay.expiredBody` | Nếu bạn đã chuyển khoản, chờ một chút, tiền về là trang tự đổi. Chưa chuyển thì tạo mã mới. | If you already paid, please wait a moment. If not, create a new code. |
| `pay.renew` | Tạo mã mới | New code |
| `pay.toStart` | Về màn đầu | Back to start |
| `pay.bankOffTitle` | Hiện chỉ nhận tiền mặt | Cash only right now |
| `pay.bankOffBody` | Mạng ngân hàng đang gián đoạn. Mời bạn trả tiền mặt ở quầy. | Bank payments are unavailable right now. Please pay cash at the counter. |
| `pay.bankDropBody` | Mạng ngân hàng vừa gián đoạn. Nếu bạn đã chuyển khoản, báo nhân viên mã đơn {code}. | Bank payments just went down. If you already paid, show this order code to our staff: {code}. |
| `pay.hubLost` | Đang mất kết nối, chờ chút | Reconnecting, please wait |
| `pay.mockQr` | MÃ THỬ, KHÔNG CHUYỂN TIỀN | TEST CODE, DO NOT PAY |
| `done.title` | Xong rồi, cảm ơn bạn | All set, thank you |
| `done.queueLabel` | Số thứ tự | Your number |
| `done.pinLabel` | Mã vào buồng | Booth code |
| `done.queueHint` | Chờ TV gọi số {q} rồi vào buồng. | Wait for number {q} on the TV, then go to the booth. |
| `done.pinHint` | Nhập mã này trên iPad trong buồng. Mã dùng một lần, hết hạn lúc {time}. | Enter this code on the iPad in the booth. It works once and expires at {time}. |
| `done.photoHint` | Chụp lại màn hình này để khỏi quên mã. | Take a photo of this screen so you don't forget the code. |
| `done.zalo` | Mã vé cũng được gửi qua Zalo tới {phone}. | We also sent the code to {phone} on Zalo. |
| `cash.title` | Mời bạn ra quầy trả tiền mặt | Please pay cash at the counter |
| `cash.body` | Đưa mã đơn này cho nhân viên và trả {amount}. Nhân viên sẽ đưa bạn số thứ tự và mã vào buồng. | Show this order code to our staff and pay {amount}. They will give you your number and booth code. |
| `counter.title` | Mời bạn ra quầy | Please see our staff at the counter |
| `counter.wrongAmount` | Số tiền chuyển chưa khớp với đơn. Nhân viên sẽ xử lý giúp bạn. | The amount received doesn't match your order. Our staff will sort it out. |
| `counter.late` | Tiền về sau khi mã đã hết hạn. Nhân viên sẽ xử lý giúp bạn. | Your payment arrived after the code expired. Our staff will sort it out. |
| `counter.cancelled` | Đơn đã được nhân viên hủy. | Our staff cancelled this order. |
| `paused.title` | Tạm ngưng bán vé ở đây | Tickets are paused here |
| `paused.body` | Mời bạn ra quầy mua vé. Xin lỗi vì bất tiện. | Please buy your ticket at the counter. Sorry for the trouble. |
| `paused.order` | Nếu bạn đã chuyển khoản, báo nhân viên mã đơn {code}. | If you already paid, show this order code to our staff: {code}. |
| `paused.unauthorized` | iPad này chưa được cấp quyền. Nhân viên kiểm tra giúp. | This iPad is not authorized yet. Staff, please check. |
| `idleWarn.title` | Bạn còn đó không? | Are you still there? |
| `idleWarn.body` | Tự về màn chờ sau {s} giây. | Returning to the start in {s} seconds. |
| `idleWarn.stay` | Tôi vẫn đang chọn | I'm still here |
| `mock.banner` | Đang chạy thử bằng dữ liệu giả, kịch bản: {name}. Mã vé cũ để thử: {code} | Demo data, scenario: {name}. Old ticket code to try: {code} |

Number and time formats:

- Money: Vietnamese `99.000đ`, English `99,000 VND`.
- Time: 24-hour in both languages, e.g. `15:40`.
- Countdown: `04:52`.
- Phone: while typing `0912 345 678`; masked on Done as `0912 *** 678`.
- PIN: `482 913`.

## 12. What the back end and staff board must match

Written down so payment, api-gateway and the staff board get it right. The ticket page does not do these things.

- Follow the contract in section 8, including the live channel pinging every 15 seconds.
- Generate the VietQR string with the amount and transfer note prefilled. The payment gateway is not chosen yet (docx 8.2).
- Keep orders until `expiresAt` even after the customer left the screen (`leave`), so late payments still match.
- Decide ticket issuing: fill `ticket` for orders that get a ticket; leave it empty when staff must handle it.
- With a Zalo number and consent, send the ticket code via Zalo.
- Receive the iPad status reports; the staff board shows which screen the iPad is on and whether it is connected (docx 13.5).
- The "send iPad to Idle" button on the staff board sends a `reset` event to the iPad.
- Cash orders: when staff press "Đã thu" the server issues the ticket, and **the staff board shows the queue number and PIN** for staff to hand over, because the iPad may already be back at Idle (per the side screen A proposal).
- The short order code (`code`) must be searchable on the staff board.
- Everything carries a shop code (docx 4.1, provisionally decided 16/12, to be ready for a chain): short order codes and queue numbers must not be confused between shops; package prices may differ per shop, and the page only shows the prices the server returns.
- Block code guessing and button spamming at the gateway (docx 4.8).

## 13. Open, waiting for the PO

1. Which screen asks for the group size. The plan proposes the Package screen, because Học Sinh skips the Info screen.
2. Maximum people per package. The page uses 8 for every package for now.
3. Idle time before returning to Idle. The page uses 75 seconds with a 15-second warning for now.
4. What the iPad does after "pay cash". Proposal in side screen A: show the order code then return to Idle; when staff press "Đã thu", the staff board shows the queue number and PIN.
5. How long the QR lives and when the PIN expires (docx: 30 to 60 minutes). The server decides; the mock uses 5 and 45 minutes.
6. English package names and each package's output line.
7. Sample photos for the Idle screen.
8. All copy in section 11, especially the Zalo consent sentence.
9. Door iPad model. Landscape is decided (25/12); **proposed**: iPad Air 13-inch, because it can limit charging to 80%.
10. How the device key gets onto the iPad: decided when building api-gateway.
11. Live channel technology: Server-Sent Events proposed, decided when building api-gateway.
12. The PIN is shown large on the door iPad, so the next group may see it. Should it be partly hidden?
