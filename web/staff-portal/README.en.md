# Staff board at the shop counter

Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

Part 1 covers ticket orders from the door iPad: live order board, needs-action column, cash confirm and ticket handover, manual tickets, door iPad status, and order search. Runs on mock data until `VITE_STAFF_API` points at api-gateway.

Staff-facing copy is in `src/copy.ts` (Vietnamese). Temporary numbers are in `src/config.ts`.

## Try it

Requires Node 22.17 or newer (`@sveltejs/kit` 3.5.x requirement).

```bash
npm install
npm run dev          # open http://localhost:5174/?demo=demo&panel=1
npm run check        # typecheck, lint, test, build, size budget
npm run e2e          # Playwright (build + preview on port 4174)
```

Without `VITE_STAFF_API` (see `.env.example`), the board uses the in-page mock server. Change `?demo=` to switch scenarios; add `&panel=1` for the simulation panel.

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

## API contract

[`shared-contracts/api/staff.en.md`](../../../shared-contracts/api/staff.en.md), OpenAPI [`staff.openapi.yaml`](../../../shared-contracts/api/staff.openapi.yaml), schemas in `shared-contracts/schemas/staff.schema.json`.

## Keyboard shortcuts

| Key | Action |
|---|---|
| `/` | Focus order search |
| `N` | Open manual ticket |
| `↑` `↓` | Move between needs-action cards |
| `Enter` | Main action on selected card (via confirm dialog) |
| `Esc` | Close dialogs |

## Size budget (production build)

Measured with `npm run size` after `VITE_STAFF_API=/api/payment/staff` (last run on this branch: **47.3 KB** JS gzip, **6.9 KB** CSS gzip). Caps: 120 KB JS, 20 KB CSS.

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

Behaviour and server rules: [`docs/plans/03-bang-nhan-vien.en.md`](../../../docs/plans/03-bang-nhan-vien.en.md) sections 12–13; ticket page alignment in [`02-trang-mua-ve.en.md`](../../../docs/plans/02-trang-mua-ve.en.md) section 12.