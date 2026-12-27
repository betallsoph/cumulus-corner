# Plan: Real payment, part 1 (store orders, tickets and shifts; receive bank reports)

This file is the plan for the `payment` service (`services/core-services/payment/`), which replaces the fake payment server `api-gateway/devtools/fakepay/` in real use. The steps are in [`07-thanh-toan-that-implement.en.md`](07-thanh-toan-that-implement.en.md).

Vietnamese version: [`07-thanh-toan-that.md`](07-thanh-toan-that.md). The two versions match section by section; whenever one changes, change the other in the same commit.

- Source of every decision: `docs/cumulus-plan-context-global.docx`, sections 4.1, 4.2, 4.5, 7.1, 7.6, 8.1 to 8.5, 10.4, 12.7, 13.2; the existing contracts in `shared-contracts/api/`: `pos.en.md`, `staff.en.md`, `booth.en.md`, `gateway.en.md`.
- Status: Claude wrote the plan on 22/12. The same day the PO decided to **build it now, in Node.js**, and Claude wrote the code from this plan. Anything still marked as a proposal can change.

**How to read this file**

- **Decided**: the PO decided it and it is in the docx. The agent must not change it.
- **Proposal**: Claude suggests it, the PO has not decided. Every provisional number lives in settings so it changes in one place.

---

## 1. What this part does

The fake server keeps everything in memory: stop it and the orders, ticket codes and shifts are gone. Bank orders simply count as paid after a few seconds. This part builds the real service, answering the contracts that already exist, so the ticket page, the staff board and the API gateway need almost no change.

The real service does four things the fake one does not:

1. Store orders, money, tickets, shifts and add-on orders in a database. Everything is still there after a restart.
2. Match bank reports to orders, including late, duplicate and wrong-amount transfers.
3. Single-use 6-digit ticket codes: a booth exchanges the code for a photo session, and the code stops working.
4. Stop code guessing: too many wrong codes lock that booth for a while.

## 2. What is decided (from the docx)

- **Decided** (4.1): many small services; during a session data lives on the shop server, and goes to the cloud when the session ends. Orders are copied to the cloud as soon as they are paid (PO, 23/12); this push is not built yet.
- **Decided for now** (4.1): everything carries a shop code; the order code customers read out is unique across shops; one price list, but each shop can set its own prices; one server per shop, which keeps selling when the internet is down.
- **Decided** (8.2): step by step; the business license and the payment provider come after the app works.
- **Decided** (8.5): reconciliation by shift, differences of 10,000 VND or more are reported to both the area manager and the shop owner, the drawer is counted at shift start.
- **Decided** (8.4): package prints come out right away; only add-ons wait for payment.
- Per the docx (7.1, 8.3): 6-digit ticket code, single use, expires after 30 to 60 minutes; the queue number and the ticket code are two different codes.
- Per the docx (7.6): never swallow customer money; late, duplicate or wrong-amount transfers get a ticket or go to staff.
- Per the docx (4.2): the database is PostgreSQL running in Docker.
- **Decided** (PO, 22/12): written in Node.js.

## 3. Not in this part, and why

| Item | Why not yet |
|---|---|
| Connecting payOS (main) and SePay (fallback), decided by the PO on 23/12 | Needs the PO's accounts at both providers and a decision on which bank account receives the money (8.2). This part builds the slot for several providers and a fake bank to test with. Continued in [plan 11](11-noi-payos-sepay.en.md) |
| Sending ticket codes via Zalo | zalo-zns is not built yet (section 9) |
| Real print jobs | print-worker is not discussed yet (12.7). Add-on orders only record "waiting to print", as now |
| Pushing data to the cloud | Comes with the cloud part: Cloudflare and Supabase (PO, 23/12) |
| Staff login with personal codes | Not decided by the PO; keep the typed name from staff board part 2 |
| Automatic refunds | Staff refund by hand and add a note to the order; the system only reminds and records |

## 4. Orders and incoming money (detailed proposal)

Each bank order has two times, as the existing contract says: when the QR code expires, and until when the order is kept. Incoming money is matched by the order code in the transfer note. The QR code fills in the note `DL1-417 Cumulus`.

| How the money arrives | What the server does |
|---|---|
| Right amount, order still kept (even if the QR has expired) | Mark paid, issue the ticket at once |
| Right amount, order no longer kept | The system issues the ticket itself (**decided**, PO 25/12). The order still says "paid late" so staff know. When the customer has left the iPad, staff tap "Show PIN" |
| Wrong amount | Mark "wrong amount", staff handle it |
| Order already paid and money arrives again | Mark "duplicate", the existing ticket still works, staff refund by hand |
| Customer switched to cash but the transfer still arrives before staff tap collected | Treat as paid by bank, issue the ticket, do not count it in the drawer |
| Order was cancelled but the money still arrives, or it arrives on another day | Mark "paid late", show it in "Needs action"; staff issue the ticket or refund by hand. On another day the customer is usually gone, and an automatic ticket would run out without anybody knowing |
| No matching order, or two different order codes in the note | Store it in a "payments without an order" list for staff to look up, never drop it |

- A provider may send the same report several times. Each report has its own transaction id; if the id is already stored, answer "received" and do not add the money again.
- Recording the money, changing the order status and issuing the ticket are one write: either all of it happens or nothing changes. A power cut in the middle leaves no half-done order.
- If two people tap "Collected" on the same order, only the first succeeds and the second is told the order just changed. The drawer counts it once.
- Late or not depends on **when the customer paid**, not on when the report arrives. If the bank reports 20 minutes late, the customer still gets the ticket.
- Banks often drop the dash and add words to the note, so `CT DEN DL1417 CUMULUS` still matches `DL1-417`.
- Cash orders also stop being kept. Switching from bank to cash starts a new 30 minutes.
- Add-on orders from the booth are paid at the counter (the PO decided on 27/12). For customers who want to scan, staff show a QR code and the money uses the same path, with codes like `DL1-M001`. After 30 minutes the code stops working and the order waits at the counter again.
- Today's staff board still shows earlier orders and payments that are not dealt with. Each iPad only sees its own orders.

## 5. Tickets and 6-digit codes (detailed proposal)

- Issuing a ticket creates a random 6-digit code that differs from every code still usable at that shop. A code may start with 0.
- The booth sends the code; the server returns the package, group size and photo session id, and marks the ticket used. If two booths send the same code at the same moment, only one succeeds.
- If a booth loses the network right while redeeming, it can send again: the same booth sending the same code within 2 minutes gets the same session back.
- Wrong, expired and used codes all get the same answer, so someone guessing cannot tell how close they are. Staff who open the order see whether the ticket was used, when, and at which booth.
- Five wrong codes in a row lock that booth for 5 minutes and show one card on the staff board.
- Ticket codes never go into logs. Once a ticket is expired, or was used more than 2 minutes ago (no resend possible any more), its code is erased from the database and only the history stays. The code of a full-price ticket that was used is copied to another column until the end of the day, so the customer can buy another round cheaper with it; a code in that column opens no booth.
- **20% off another round the same day** (PO decided 25/12): the server computes the price and never trusts one from the iPad. Each old ticket remembers the order that has its discount; a new order with the same code cancels the earlier unpaid one. Once that order is paid the code stops working. Money for a cancelled order goes to staff like any other. The percentage is `repeatPercentOff` in the package list; 0 turns it off.
- Five wrong old codes in a row on an iPad lock the discount box of that iPad for 5 minutes; tickets at the regular price still sell.
- Queue numbers restart from A001 every day.

## 6. API contract

Every existing route in `pos.en.md`, `staff.en.md` and `booth.en.md` stays as is. Added:

| Caller | Route | Returns |
|---|---|---|
| Booth | `POST /api/payment/booth/tickets/redeem` | Sends the 6-digit code. 200 package, group size, session id; 404 `ticket_not_usable`; 429 `too_many_attempts` with the seconds to wait |
| Staff board | `GET /api/payment/staff/unmatched-payments?day=YYYY-MM-DD` | 200 list of payments without an order |
| Staff board | `POST /api/payment/staff/unmatched-payments/{id}/resolve` | Sends a note, optionally an order code to attach it to. 200 |
| Payment provider | `POST /webhooks/{provider}` | 200 once stored; 401 for a wrong signature |

The provider route listens on a **separate network port**, away from everything else. The Cloudflare tunnel points only at that port, so the staff and booth routes cannot be reached from the internet. Every report needs a valid signature, and the signature check is written separately for each provider.

## 7. What is stored

| Table | Holds |
|---|---|
| Ticket orders | Code, shop, iPad, package, group size, price at purchase, payment way, status, times, Zalo number and when the customer agreed |
| Incoming money | Provider, transaction id (unique), amount, note, time, attached order |
| Tickets | Order, queue number, 6-digit code while usable, expiry, time used, which booth used it |
| Photo sessions | Random session id, ticket, booth, start time |
| Shifts and cash entries | As in staff board part 2 |
| Add-on orders | As in staff board part 2 |
| Difference reports and history | Append only, never edited or deleted |

- The price is copied into the order at purchase, so changing the price list never changes old orders.
- Every table has the shop code. Order codes carry a shop part so they stay unique across a chain, for example shop DL01 has order `DL1-417`. The number keeps growing and does not restart each day. The shop part must have the same length in every shop.
- The Zalo number on the board is partly hidden, and it is not stored when the customer does not agree.
- Table structure changes are numbered plain SQL files (proposed in docx 12.7).
- After each shift closes, a backup copy goes to another disk of the server and is kept for 14 days.

## 8. Provisional numbers (all in settings)

| Number | Value | Source |
|---|---|---|
| QR code lifetime | 10 minutes | Same as the fake server today |
| Order kept for matching | 30 minutes | Same as the fake server today |
| Ticket code lifetime | 45 minutes | Within the 30 to 60 minutes of docx 8.3 |
| Wrong codes before a lock | 5 in a row, 5-minute lock | Proposal |
| Booth resends the same code | within 2 minutes | Proposal |
| Backups kept | 14 days | Proposal |
| How long an unnamed iPad stays on the board after it goes off | 10 minutes | Proposal |

## 9. Tests

- The existing contract tests of the fake server must pass against both the fake and the real service.
- Every row of the table in section 4, plus: the same report sent 3 times is stored once; a wrong signature is rejected; two reports arriving at the same moment.
- Tickets: two booths redeeming the same code at once, only one succeeds; resend within 2 minutes; expiry; lock after 5 wrong codes.
- Stop the service in the middle of a shift and start it again: orders, tickets, the shift and the expected drawer amount are still right.
- The end-to-end test through the gateway runs against the real service: buy a ticket, fake money arrives, redeem at the fake booth, buy an add-on, close the shift.
- GitHub runs the tests against a real PostgreSQL, not a mocked database.

## 10. What the PO will see

From the outside the two pages look the same. The difference: buy a ticket, stop everything, start it again, and the order is still on the board. A "fake bank" command sends right, late, duplicate and wrong-amount transfers, and the staff board shows each case correctly. The fake booth can enter a ticket code, and a second try is refused. The PO's machine needs Docker Desktop or OrbStack for the database; running with the fake server stays available and needs no Docker.

## 11. Questions waiting for the PO

1. ~~Go or Node.js?~~ Decided on 22/12: Node.js.
2. ~~Money that arrives after the order is no longer kept: staff issue the ticket, or the system does?~~ Decided on 25/12: the system does.
3. Is an order code like `DL1-417` easy for staff to read, or is another style better?
4. With a chain, does money go to one shared account or one account per shop (docx 8.2)? Not needed for this part, only before connecting a real payment provider.
