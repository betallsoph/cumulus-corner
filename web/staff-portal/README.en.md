# Staff board at the shop counter

Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

**Part 1** — ticket orders from the door iPad: live order board, needs-action column, cash confirm and ticket handover, manual tickets, door iPad status, and order search.

**Part 2** — shifts and cash reconciliation; add-on orders from booths (extra prints, digital files and video upgrade): open and close shift, cash tied to the open shift, add-on cards in needs-action, red banner when the difference hits the report threshold.

**Printing**: the printers in the shop, a card for every stuck print job, and today's print jobs to reprint one.

**Opening and closing checklists**: two lists in the bar right under the shift bar. The machine checks what it can see, staff only tick the rest.

Runs on mock data until `VITE_STAFF_API` points at api-gateway. `VITE_PRINT_API` is the address of the print service, for example `/api/print/staff`. With both empty the printers are mock ones too; with only `VITE_STAFF_API` set the board shows no printing.

Staff-facing copy is in `src/copy.ts` (Vietnamese). Temporary numbers are in `src/config.ts` (including `addonWaitingWarnMin`: minutes before an awaiting-collection add-on card changes reminder color).

## Try it

Requires Node 22.17 or newer (`@sveltejs/kit` 3.5.x requirement).

```bash
npm install
npm run dev          # open http://localhost:5174/?demo=demo&panel=1
npm run check        # typecheck, lint, test, build, size budget
npm run e2e          # Playwright (build + preview on port 4174)
```

Without `VITE_STAFF_API` (see `.env.example`), the board uses the in-page mock server. Change `?demo=` to switch scenarios; add `&panel=1` for the simulation panel.

Through the gateway: run `api-gateway/scripts/dev-up.sh`, open the staff board link, **Open shift**, collect cash orders; create add-ons with the fake booth command (see the api-gateway README).

## Shifts and cash reconciliation

- One open shift per shop at a time. **Open shift**: shift person's name and counted drawer amount; if the previous shift has a closing count, the system compares it with the opening amount (handover difference).
- During the shift: every cash **Collected** tap (ticket order, manual ticket, add-on paid in cash) counts toward the open shift at tap time. With no open shift the server returns 409 `no_open_shift`; the board asks you to open a shift before collecting cash.
- **Close shift**: shows expected cash = opening amount + cash collected in the shift, with every line item; staff enter the counted amount and an optional note.
  - Matched; or a small difference below the threshold (recorded only); or |difference| ≥ threshold → report to the area manager and shop owner (sample names in fake payment settings), red banner on the board.

The difference report threshold (default 10,000 VND) and recipient list live in fake payment settings (`discrepancyThresholdVnd`, `reportRecipients`); they are not hard-coded in the board.

## Tickets sold by hand

- **Create manual ticket** asks for the package, the number of people and how the customer pays. Cash needs an open shift; transfer does not.
- Transfer: a large QR code for the customer, with amount, account and transfer note. When the money is in, the ticket code shows by itself. Closing the window keeps the order: select it in the list and tap **Show QR code**, or **Cancel**.
- An old ticket code of the same day lowers the price by 20 percent, once for each old ticket. In the mock the old code is `246810`.
- Mock: the customer pays after 10 seconds. The mock QR code has a wrong checksum on purpose, so no bank app takes it.

## Printing

- The right column shows each printer: state, sheets left, low paper, inks if known, waiting jobs. **Paper loaded** asks how many sheets are in the tray.
- A stuck job is a card at the top of the needs-action column: what is wrong, what to do, and **Try again**, **Reprint** (reason, 1 to 12 copies), **Cancel print** (reason). Once the printer is fixed the job goes on by itself.
- **Today's prints** opens the list of the day.
- If the print service does not answer, a red line says so, what was known stays on screen, and the rest of the board keeps working.

## Opening and closing checklists

- The bar under the shift bar reminds staff when today's opening list has not been done, and when it is time for the closing list. The times come from the server (the shop's settings); the board keeps no number of its own.
- Each list has two parts: **what the machine checks** and **what staff do and tick**. While a list is open the board asks again every 5 seconds (`checklistCheckSec`). A red item has one sentence that says what to do, with an **Open shift**, **Close shift** or **Paper loaded** button when a dialog for that work already exists.
- An item that may be skipped has its own button, for example **Leave it for the morning**. Whoever taps it types their name; the name stays in the list and is reported to the area manager and the shop owner, shown as a red banner like a drawer difference.
- When everything is done, staff type their name and tap **Done, open the shop** or **Done, close the shop**. The lists remind and record; they do not lock ticket sales yet.
- The server sends codes only. The words are in `src/copy.ts`, and how they are chosen is in `src/checklists.ts`.

## Add-on orders from booths

- The booth creates orders (extra print 15,000 VND each, digital files and video upgrade 10,000 VND, 1 more shot 15,000 VND or 3 more shots 20,000 VND — from `shared-contracts/data/addons.json` on the server).
- Customers choose and see the price in the booth, then pay at the counter. The order becomes a needs-action card, e.g. `[Booth 1] 1 extra print, awaiting collection 15,000 VND` (same shape as the Vietnamese board line `[Buồng 1] In thêm 1 tấm, đợi thu 15.000đ`).
- Cash: **Cash collected**, needs an open shift and counts toward the drawer.
- QR: **Show QR code** opens a window with a large code to scan. It needs no open shift and does not count toward the drawer. When the money arrives the order becomes paid by itself. Closing the window keeps the order, and pressing again shows the same code. When the code gets too old the order waits again, and pressing makes a new one. Cash can still be collected while a code is shown.
- **Cancel** requires a reason.
- After collection or payment: if the order includes extra prints → print state “waiting to print” (fake implementation); if it includes the digital upgrade → digital-unlocked flag (fake implementation).

## Mock scenarios (`?demo=`)

| Code | Situation |
|---|---|
| `demo` | Normal mid-day mix; auto orders on a timer |
| `quiet` | Empty board, iPad on idle |
| `rush` | Busy needs-action column |
| `ipad-offline` | iPad drops and reconnects |
| `two-ipads` | Two door iPads |
| `bank-off` | Bank unavailable |
| `stream-down` | Live channel off; polling only |
| `hub-down` | Server silent then recovery |
| `conflict` | Confirm cash returns 409 |
| `zalo-fail` | Zalo send failures on some rows |
| `unauthorized` | Device not authorized (401) |

## Mock printers (`?print=`, together with `?demo=`)

| Code | Situation |
|---|---|
| `ok` | Printer ready, 14 of 20 sheets (default) |
| `low` | 2 sheets left |
| `busy` | One job printing, one waiting |
| `paper-empty`, `paper-jam`, `cover-open`, `ink-empty`, `printer-offline`, `too-slow`, `unknown` | One job stuck for this reason |
| `all-stuck` | A stuck job for every reason, to read all the cards |
| `down` | The print service does not answer |
| `none` | A shop without printers |

## Mock checklists (`?checklist=`, together with `?demo=` and `?print=`)

| Code | Situation |
|---|---|
| `ok` | A shop with one booth and one printer, the opening list not done yet (default) |
| `opened` | Today's opening list is done |
| `offline` | No internet, photos of 3 visits from yesterday left |
| `services-down` | The photo uploader does not answer. Add `&print=down` for the print service |
| `low-disk` | The disk is nearly full, the shop has no bank connection |
| `big-shop` | Three booths |
| `closing` | Just in time for the closing list |
| `closing-busy` | The same, with customers in booth 2 and photos on their way |

## Simulation panel (`&panel=1`)

Same part 1 buttons (orders, iPad, bank, stream, …). Additional buttons:

| Button | Effect |
|---|---|
| Customer buys an extra print | One extra-print order from the booth, to be paid at the counter. After Show QR code the mock pays by itself after a few seconds |
| Customer buys digital files | One digital-upgrade order from the booth, to be paid at the counter |
| Vé tay: tiền về đủ, Vé tay: tiền về thiếu | The newest hand-sold transfer gets the right amount, or too little |
| Máy in: (9 buttons), Phần in bật/tắt | Add a print job, stop the printer for one reason, make it work again, print service off or on |
| Checklist: (4 buttons) | Internet and photo uploader off or on, photos waiting, customers in the booth |

You must **open a shift** on the board (or via API) before collecting cash or creating manual tickets for cash.

## API contract

Staff: [`shared-contracts/api/staff.en.md`](../../shared-contracts/api/staff.en.md), OpenAPI [`staff.openapi.yaml`](../../shared-contracts/api/staff.openapi.yaml), schemas in [`shared-contracts/schemas/staff.schema.json`](../../shared-contracts/schemas/staff.schema.json) — adds `shift`, `addons`, `alerts`, and live events `shift`, `addon`, `alert`. Checklists: section 8.5 of that contract, live event `checklists`.

Printing: [`shared-contracts/api/print.en.md`](../../shared-contracts/api/print.en.md), section 4.

Booth (create add-ons through the gateway): [`shared-contracts/api/booth.en.md`](../../shared-contracts/api/booth.en.md), [`booth.openapi.yaml`](../../shared-contracts/api/booth.openapi.yaml).

Add-on prices: [`shared-contracts/data/addons.json`](../../shared-contracts/data/addons.json).

## Keyboard shortcuts

| Key | Action |
|---|---|
| `/` | Focus order search |
| `N` | Open manual ticket |
| `↑` `↓` | Move between needs-action cards |
| `Enter` | Main action on selected card (via confirm dialog) |
| `Esc` | Close dialogs |

## Size budget (production build)

`npm run size` builds with `VITE_STAFF_API=/api/payment/staff` and `VITE_PRINT_API=/api/print/staff`, and also checks that no mock data is in the build. Caps: 120 KB JS, 20 KB CSS gzip. Today: 74.2 KB JS and 7.7 KB CSS.

## Library versions (`package.json`)

| Package | Version |
|---|---|
| svelte | 5.61.1 |
| qrcode-generator | ^2.0.4 |
| @sveltejs/kit | ^3.5.3 |
| vite | ^8.4.0 |
| typescript | ~6.0.3 |
| tailwindcss / @tailwindcss/vite | 4.3.3 |
| vitest | ^4.0.8 |
| @playwright/test | ^1.57.0 |

## Plan reference

Part 1: [`docs/plans/03-bang-nhan-vien.en.md`](../../docs/plans/03-bang-nhan-vien.en.md) sections 12–13; ticket page alignment in [`docs/plans/02-trang-mua-ve.en.md`](../../docs/plans/02-trang-mua-ve.en.md) section 12.

Part 2: [`docs/plans/06-bang-nhan-vien-phan-2.en.md`](../../docs/plans/06-bang-nhan-vien-phan-2.en.md).

Opening and closing checklists: [`docs/plans/16-checklist-mo-dong-cua.en.md`](../../docs/plans/16-checklist-mo-dong-cua.en.md).