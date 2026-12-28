# Plan: Staff board, part 2 (cash reconciliation by shift, add-on orders from booths)

This file is the plan for part 2 of the staff board (`web/staff-portal/`), with the matching work in the fake payment server and the API gateway. The concrete steps for the agent are in the companion file: [`06-bang-nhan-vien-phan-2-implement.en.md`](06-bang-nhan-vien-phan-2-implement.en.md). Part 1 is in [`03-bang-nhan-vien.en.md`](03-bang-nhan-vien.en.md).

Vietnamese version: [`06-bang-nhan-vien-phan-2.md`](06-bang-nhan-vien-phan-2.md) and [`06-bang-nhan-vien-phan-2-implement.md`](06-bang-nhan-vien-phan-2-implement.md). The two versions match section by section; whenever one changes, change the other in the same commit.

- Source of every decision: `docs/cumulus-plan-context-global.docx`, sections 4.8, 6.2, 7.4, 8.4, 8.5, 13.5; the existing contracts [`shared-contracts/api/staff.en.md`](../../shared-contracts/api/staff.en.md) and [`shared-contracts/api/gateway.en.md`](../../shared-contracts/api/gateway.en.md).
- Status: **proposal**, written by Claude on 20/12 right after the PO decided three questions about reconciliation. Part 2 runs on the fake payment server like part 1. Anything not marked "Decided" is a proposal waiting for the PO. The agent built the first version on the afternoon of 20/12; Claude reviewed it and merged it into main the same day; the PO has not tried it on a machine yet.

**How to read this file**

- **Decided**: the PO decided it and it is in the docx. The agent must not change it.
- **Proposal**: Claude suggests it, the PO has not decided. The agent follows the proposal, but every provisional number must live in a config file so the PO can change it in one place.
- Where this file says nothing, the agent does not invent new features. Write it down as a question in the report.

---

## 1. What part 2 does

Two things. First, **shifts and cash reconciliation**: at the start of a shift the staff member counts the cash drawer and enters the amount; during the shift, every cash amount the staff marks "Collected" counts toward the open shift; at the end of the shift the system works out how much cash should be in the drawer, the staff member counts and enters what is there, and a large difference is reported to the area manager and the shop owner. Second, **add-on orders from booths**: when a customer buys extra prints or the digital copy at a booth, the staff board shows a card "[Booth 1] 1 extra print, collect 15,000 VND", and the staff member collects the money and taps "Collected" or "Cancel".

The booth app does not exist yet, so part 2 adds a **fake booth** (a command run on the computer) that calls through the API gateway with a booth key, to create add-on orders the way a real booth would.

## 2. What is decided (from the docx)

- **Decided** (8.5, the PO wants this done carefully): at the end of a shift, from the confirmed cash orders, the system works out how much cash should be in the drawer; the staff member counts and enters the counted amount; a difference is reported.
- **Decided** (PO, 20/12): a difference of 10,000 VND or more is reported; a difference under 10,000 VND is only recorded, for the monthly review. The 10,000 VND figure lives in settings.
- **Decided** (PO, 20/12): at the start of a shift the staff member counts the drawer and enters the opening amount. Expected cash at the end equals the opening amount plus the cash collected during the shift.
- **Decided** (PO, 20/12): a drawer difference is reported to both the area manager and the shop owner; the area manager handles it, the owner is informed.
- **Decided** (7.4): the staff board shows a card for each add-on order, for example "[Booth 1] 1 extra print, collect 15k"; the customer pays cash or scans a code; the staff member taps "Collected" or "Cancel".
- **Decided** (8.4): the package photos print right away; only add-ons wait for staff confirmation. A digital copy add-on unlocks downloads after the staff member taps "Collected", or when the payment gateway confirms the money if the customer paid by code at the booth.
- **Decided** (6.2): extra prints are 15k each; the digital files and video upgrade is 10k.
- **Decided** (13.5): the staff board shows add-on order states: awaiting collection, collected, cancelled.
- **Decided** (4.8): every device (door iPad, each booth machine, staff computer) has its own key; the gateway rejects unknown devices and only lets each kind of device call its own part.

## 3. Not in part 2, and why

| Item | Why not yet |
|---|---|
| Comparing booth session counts with tickets sold (8.5) | Needs the booth app to record sessions; the booth app does not exist yet |
| Real print jobs for extra prints | print-worker not discussed yet (12.7). This version only records a "waiting to print" state |
| Sending real difference reports to the manager's and owner's phones | No area manager app yet, delivery channel not decided. This version writes to a fake outbox and shows it on the board |
| Really unlocking the digital copy on the download page | The cloud backend is not built (13.6). This version only records a "digital unlocked" flag |
| Staff login with personal codes | Not discussed. This version uses a field for the shift person's name (proposal, section 4) |

## 4. Shifts and cash reconciliation (detailed proposal)

- **Proposal**: each shop has one cash drawer, so each shop has **one open shift** at a time.
- **Open shift**: the staff member enters the shift person's name and the counted drawer amount. If the previous shift has a counted closing amount, the system compares it with this opening amount: a difference at or above the threshold is reported as a "difference between shifts", a smaller one is recorded. That is how you know which shift the money went missing in.
- **During the shift**: collected cash counts toward the open shift **at the moment of the tap**, covering: cash ticket orders the staff marks "Collected", manual tickets paid in cash (since 26/12 a manual ticket can also be paid by transfer, section 12), cash add-on orders the staff marks "Collected". Each amount records time, amount and shift id.
- **Proposal**: with no open shift, the staff cannot mark cash as collected and cannot create manual tickets for cash; the server returns 409 `no_open_shift` and the board shows "Open a shift before collecting cash". That way no cash amount falls outside a shift.
- **Close shift**: the board shows expected cash = opening amount + cash collected in the shift, with the list of every amount so the staff can recount. The staff member enters the counted amount and an optional note. Difference = counted − expected.
  - Difference 0: matched.
  - Non-zero but under the threshold: recorded as a "small difference", not reported.
  - At or above the threshold, short or over alike: reported to the area manager and the shop owner.
- **Proposal**: a closed shift cannot be edited; corrections go in a note on the next shift. Difference reports cannot be deleted either.
- **Difference report**: the server creates a report (which shift, which shop, expected, counted, difference, note, recipients) and sends it to the two recipients in settings (area manager, shop owner). This version "sends" through a fake outbox: it stores the report, logs it, and the staff board shows a red banner until the end of the day.

## 5. Add-on orders from booths (detailed proposal)

> Decided by the PO on 27/12: customers choose and see the prices **in the booth**, confirm, and then pay at the **counter**, in cash or by QR code. Extra prints and digital files come only once staff confirm or the money arrives. The booth no longer shows a QR code.

- The booth creates an order: items (N extra prints, digital files and video, or shooting again). Every order starts out awaiting collection at the counter. The booth number comes from the booth's key, not from the request body. Prices come from the server's price list, not from the booth.
- **Proposal**: the add-on price list lives in `shared-contracts/data/addons.json` (extra print 15,000 VND each, digital files and video 10,000 VND), and the server reads it from there.
- Cash: the order is **awaiting collection** and shows a card in the "Needs action" column: "[Booth 1] 1 extra print, collect 15,000 VND", with "Collected" and "Cancel" buttons. "Collected" moves it to **collected** and counts it toward the shift; "Cancel" moves it to **cancelled** and requires a reason.
- Code: staff press "Show QR code" on the card, and the customer scans it from the counter's screen. The order is then awaiting payment, and the fake server treats it as paid after a few seconds (like ticket orders). After 30 minutes the code expires and the order is awaiting collection again. This does not count toward the drawer.
- Once collected or paid: the print part is marked "waiting to print"; the digital part is marked "digital unlocked". An order with more shots holds the photos of that visit: they are printed once it is paid, and "Cancel" prints only the photos of the first round ([plan 18](18-giu-luot-chup.en.md)). The booth can read the state of its own orders.
- Orders awaiting collection too long: **proposal** after 30 minutes the card changes color as a reminder, with no automatic cancel (the minutes live in settings).

## 6. API contract (summary, the agent writes the full version)

Added to the staff board contract (`staff.md`, `staff.en.md`, `staff.openapi.yaml`, JSON Schema), base path `/api/payment/staff`:

| Call | Returns |
|---|---|
| `GET {API}/shift` | 200 the open shift (or `null`) and a summary of the last closed shift |
| `POST {API}/shift/open` | Sends shift person's name, opening amount. 201 new shift; 409 `shift_already_open` |
| `POST {API}/shift/close` | Sends counted amount, note. 200 closed shift with expected, difference, difference level, report if any; 409 `no_open_shift` |
| `GET {API}/shifts?day=YYYY-MM-DD` | 200 shifts of the day |
| `GET {API}/alerts?day=YYYY-MM-DD` | 200 difference reports of the day |
| `GET {API}/addons?day=YYYY-MM-DD` | 200 add-on orders of the day |
| `POST {API}/addons/{id}/confirm-cash` | 200 order; 409 if no longer awaiting collection, or `no_open_shift` |
| `POST {API}/addons/{id}/cancel` | Sends reason. 200 order; 409 if no longer awaiting collection |

Changes to existing routes: `POST {API}/orders/{id}/confirm-cash` and `POST {API}/tickets` return 409 `no_open_shift` when no shift is open. The live channel adds `shift`, `addon` and `alert` events.

New contract for booths (`booth.md`, `booth.en.md`, `booth.openapi.yaml`), base path `/api/payment/booth`:

| Call | Returns |
|---|---|
| `GET {API}/catalog` | 200 add-on price list |
| `POST {API}/addons` | Sends items and payment way. 201 order; 400 for unknown items or invalid print counts |
| `GET {API}/addons/{id}` | 200 order; 404 if it is not this booth's order |

API gateway: the `booth` device kind may call `/api/payment/booth/`; booth machines cannot call staff or iPad routes, and the other way round.

## 7. Screens (proposal)

- The top bar shows the shift: "Lan's shift, opened 08:00, opening 500,000 VND, cash collected 1,250,000 VND" and a "Close shift" button. With no shift, a large "Open shift" button.
- Open shift dialog: name field, opening amount field (number keypad, Vietnamese money format).
- Close shift dialog: opening amount, list of every cash amount in the shift, total expected; counted amount field; note; on confirm it shows matched, small difference, or reported difference.
- The "Needs action" column gets cards for add-on orders awaiting collection. The orders table gets an add-on section.
- When a difference is reported, a red banner at the top of the board: "Lan's shift is 20,000 VND short, reported to the area manager and the shop owner".
- A "Today's shifts" section: list of shifts, each with opening, cash collected, expected, counted, difference.
- Keep the look and text sizes of staff board part 1. No emoji, no icons.

## 8. Provisional numbers (all in settings)

| Number | Value | Where |
|---|---|---|
| Difference threshold to report | 10,000 VND (Decided) | fake payment server settings |
| Report recipients | area manager, shop owner (Decided), sample names | fake payment server settings |
| Extra print, digital files and video prices | 15,000 VND each, 10,000 VND (Decided) | `shared-contracts/data/addons.json` |
| Max extra prints per order | 10 (proposal) | `addons.json` |
| Awaiting-collection card reminder color | 30 minutes (proposal) | `web/staff-portal/src/config.ts` |
| Code-paid add-ons treated as paid after | a few seconds, like ticket orders | fake payment server settings |

## 9. Tests

- Fake payment server (Go): open and close shift, one open shift per shop, 409 with no open shift, correct expected cash, difference levels at the edges (9,999 VND is small, 10,000 and −10,000 VND are reported), difference between shifts, report goes to both recipients, closed shift cannot be edited, cash and code add-on orders, cancel, prices from the server, booth number from the key, live channel events.
- Staff board: unit tests for the math and formatting; browser tests for opening a shift, collecting cash, add-on orders, closing matched, small difference, reported difference (red banner shown).
- Gateway end-to-end: the fake booth with a booth key creates an add-on order through the gateway, the card shows on the board, "Collected" is tapped, closing the shift shows that amount in expected; a booth key calling staff routes is blocked, a staff key calling booth routes is blocked.
- Do not skip, retry or loosen tests to make them pass.

## 10. What the PO will see

Run `api-gateway/scripts/dev-up.sh`, open the staff board, tap "Open shift" and enter 500,000 VND. Buy a cash ticket on the ticket page and tap "Collected". Run the fake booth command to create a "1 extra print" order, see the card appear, tap "Collected". Tap "Close shift": see the expected amount, enter a count 20,000 VND off to see the red banner.

## 11. Questions waiting for the PO

1. Shift person: a typed name as in this version, or later a personal login code for each staff member?
2. Where do real difference reports go: Zalo of the manager and owner, or the area manager app once it exists?
3. Should a difference between shifts (previous closing count differs from next opening count) be reported as this version proposes?
4. Customers paying add-ons by QR code (at the counter since 27/12): same payment gateway as tickets (8.2)?

## 12. Added on 26/12: hand-sold tickets by transfer, and print cards

The first shop has no iPad at the door. Staff sell every ticket on this board, and customers pay cash or scan a transfer code at the counter. The board also shows the printers, following [`print.en.md`](../../shared-contracts/api/print.en.md).

### Hand-sold tickets by transfer

- "Create manual ticket" asks how the customer pays. **Cash** works as before and needs an open shift. **Transfer** needs no shift, because no cash moves: the server makes an order that waits for money, through the same payment providers and money rules as an iPad order (payOS first, SePay as the fallback).
- The window shows a large QR code with the amount, the account and the transfer note. When the money is in, the ticket code appears by itself.
- Closing the window loses nothing. The order stays in the list; "Show QR code" opens it again while it is unpaid, and "Cancel" ends it.
- The 20 percent discount for another round the same day also works here: staff type the old ticket code. The server already had the rule for the iPad, so this was a small field and one new staff route, `POST /repeat-offers`.

**Proposal**, for the PO to confirm:

- Cash is chosen when the window opens.
- To change a transfer to cash, staff cancel the order and sell again.
- The QR code stays usable as long as the order is kept, 30 minutes, as on the iPad.
- Five wrong old codes in a row close the discount box for 5 minutes, the same rule as on the iPad. Tickets at the normal price can still be sold.

### Print cards

- The right column shows each printer: its state, what is wrong, sheets left of the tray, low paper, the inks whose level the printer tells, and how many jobs wait. "Paper loaded" asks how many sheets are in the tray now, with a full tray filled in.
- Every stuck job is a card in "Needs action" with what to do in plain words, for each reason in the contract: no paper, paper jam, open cover, no ink, printer not connected, too slow, unknown error. Buttons: try again, reprint (reason and 1 to 12 copies) and cancel (reason). The card also shows the note that the print service may send, for example when nobody can know whether a sheet came out.
- "Today's prints" lists the jobs of the day, to reprint a finished one.
- Printing has its own address, `VITE_PRINT_API`. If the print service does not answer, one red line says so and the rest of the board keeps working. A board with a real payment address and no print address shows no printing at all, never mock printers.

**Proposal**, for the PO to confirm:

- Stuck jobs stand above the orders in "Needs action", because a stopped printer keeps every booth waiting.
- A reprint starts at 1 copy, not at the number of the first job.
- Reprinting a stuck job does not cancel it: the window says that the old one will still print unless it is cancelled.

The gateway lets the staff computer call `/api/print/staff/`, and `api-gateway/scripts/build-dist.sh` builds the board with that address. A reprint request has no id of its own, so sending it again after a broken line may print twice; the board tells staff to look at today's list first. The contract could give a reprint an id, like a job from a booth.
