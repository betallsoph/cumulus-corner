# Staff board at the shop counter

Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

**Part 1** — ticket orders from the door iPad: live order board, needs-action column, cash confirm and ticket handover, manual tickets, door iPad status, and order search.

**Part 2** — shifts and cash reconciliation; add-on orders from booths (extra prints, digital files and video upgrade): open and close shift, cash tied to the open shift, add-on cards in needs-action, red banner when the difference hits the report threshold.

Runs on mock data until `VITE_STAFF_API` points at api-gateway.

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
- During the shift: every cash **Collected** tap (ticket order, manual ticket, cash add-on) counts toward the open shift at tap time. With no open shift the server returns 409 `no_open_shift`; the board asks you to open a shift before collecting cash.
- **Close shift**: shows expected cash = opening amount + cash collected in the shift, with every line item; staff enter the counted amount and an optional note.
  - Matched; or a small difference below the threshold (recorded only); or |difference| ≥ threshold → report to the area manager and shop owner (sample names in fake payment settings), red banner on the board.

The difference report threshold (default 10,000 VND) and recipient list live in fake payment settings (`discrepancyThresholdVnd`, `reportRecipients`); they are not hard-coded in the board.

## Add-on orders from booths

- The booth creates orders (extra print 15,000 VND each, digital files and video upgrade 10,000 VND, 1 more shot 15,000 VND or 3 more shots 20,000 VND — from `shared-contracts/data/addons.json` on the server).
- Cash at the counter: a needs-action card, e.g. `[Booth 1] 1 extra print, awaiting collection 15,000 VND` (same shape as the Vietnamese board line `[Buồng 1] In thêm 1 tấm, đợi thu 15.000đ`), with **Collected** / **Cancel** (cancel requires a reason).
- QR at the booth: no counter action; does not count toward the drawer.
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

## Simulation panel (`&panel=1`)

Same part 1 buttons (orders, iPad, bank, stream, …). Additional buttons:

| Button | Effect |
|---|---|
| Add cash add-on order | One booth order awaiting cash collection |
| Add QR add-on order | Order awaiting QR payment (mock auto-pays after a few seconds) |

You must **open a shift** on the board (or via API) before collecting cash or creating manual tickets.

## API contract

Staff: [`shared-contracts/api/staff.en.md`](../../../shared-contracts/api/staff.en.md), OpenAPI [`staff.openapi.yaml`](../../../shared-contracts/api/staff.openapi.yaml), schemas in [`shared-contracts/schemas/staff.schema.json`](../../../shared-contracts/schemas/staff.schema.json) — adds `shift`, `addons`, `alerts`, and live events `shift`, `addon`, `alert`.

Booth (create add-ons through the gateway): [`shared-contracts/api/booth.en.md`](../../../shared-contracts/api/booth.en.md), [`booth.openapi.yaml`](../../../shared-contracts/api/booth.openapi.yaml).

Add-on prices: [`shared-contracts/data/addons.json`](../../../shared-contracts/data/addons.json).

## Keyboard shortcuts

| Key | Action |
|---|---|
| `/` | Focus order search |
| `N` | Open manual ticket |
| `↑` `↓` | Move between needs-action cards |
| `Enter` | Main action on selected card (via confirm dialog) |
| `Esc` | Close dialogs |

## Size budget (production build)

Run `npm run size` with `VITE_STAFF_API=/api/payment/staff`. Caps: 120 KB JS, 20 KB CSS gzip. Re-run on your branch after part 2 for current numbers.

## Library versions (`package.json`)

| Package | Version |
|---|---|
| svelte | 5.61.1 |
| @sveltejs/kit | ^3.5.3 |
| vite | ^8.4.0 |
| typescript | ~6.0.3 |
| tailwindcss / @tailwindcss/vite | 4.3.3 |
| vitest | ^4.0.8 |
| @playwright/test | ^1.57.0 |

## Plan reference

Part 1: [`docs/plans/03-bang-nhan-vien.en.md`](../../../docs/plans/03-bang-nhan-vien.en.md) sections 12–13; ticket page alignment in [`docs/plans/02-trang-mua-ve.en.md`](../../../docs/plans/02-trang-mua-ve.en.md) section 12.

Part 2: [`docs/plans/06-bang-nhan-vien-phan-2.en.md`](../../../docs/plans/06-bang-nhan-vien-phan-2.en.md).