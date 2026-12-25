# Ticket page on the door iPad

Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

The customer picks a shoot package, enters Zalo when the package includes digital copies, pays by VietQR or cash at the counter, then gets a queue number and six-digit PIN on the shop iPad. The page runs on the shop's local network; without a real API configured it uses a mock server that follows the shared contract.

Customer-facing copy lives in `src/i18n.ts` (Vietnamese and English).

## Try it

Requires Node 22.17 or newer.

```bash
npm install
npm run dev          # open http://localhost:5173/?demo=demo&panel=1
npm run check        # typecheck, lint, test, build, size budget
npm run e2e          # Playwright (build + preview)
```

Without `VITE_POS_API` configured (see `.env.example`), the page runs on mock data. Change the code after `?demo=` to try each scenario; add `&panel=1` to show the mock control panel on the right.

### Try it on a real iPad

Mac and iPad on the same Wi-Fi: run `npm run dev` on the Mac, on the iPad open `http://<Mac IP address>:5173/?demo=demo&panel=1`.

## Mock scenarios (`?demo=`)

| Code | Situation |
|---|---|
| `demo` | Queue 2 groups, ~15 minutes. QR expires after 5 minutes. Payment after 8 seconds |
| `empty` | Queue 0 groups |
| `busy` | Queue 6 groups, ~45 minutes |
| `slow` | Payment after 50 seconds |
| `cash` | Cash flow; staff confirms after 10 seconds |
| `cash-late` | Like `cash` but confirm after 60 seconds (iPad already back on Idle) |
| `expire` | No auto-pay; QR expires after 20 seconds |
| `late` | Expires in 20 seconds; payment 10 seconds later; server issues ticket |
| `late-counter` | Like `late` but no ticket |
| `wrong` | Wrong amount after 8 seconds |
| `duplicate` | Already paid with ticket; duplicate transfer after 5 seconds |
| `bank-off` | Bank error from the start |
| `bank-drop` | Bank error 5 seconds after the QR appears |
| `hub-down` | Server silent for the first 30 seconds, then online |
| `hub-drop` | Server drops 5 seconds after QR, back after 40 seconds; payment at 20 seconds |
| `stream-down` | Live channel fails; payment still updates via polling |
| `reset` | Staff sends back to Idle 15 seconds after leaving Idle |
| `staff-cancel` | Staff cancels order 10 seconds after QR |
| `unauthorized` | Every call returns 401 |

The mock panel (`&panel=1`): pay correct / wrong amount / late with or without ticket / confirm cash / reset / cancel / bank / server / channel / queue ±1 group; the latest status heartbeat line.

## What the page does

- Five main screens (Idle, package pick, Info, payment, done) and three side screens (cash, counter, paused).
- Vietnamese and English; language switch on screens after Idle.
- No icons or emoji. Colors and typography at the top of `src/styles/global.css`.
- Blocks zoom, overscroll, text selection and long-press; no external links; Add to Home Screen via `manifest.webmanifest`.

## API contract

Docs: [`shared-contracts/api/pos.md`](../../../shared-contracts/api/pos.md) and [`pos.en.md`](../../../shared-contracts/api/pos.en.md). OpenAPI: [`shared-contracts/api/pos.openapi.yaml`](../../../shared-contracts/api/pos.openapi.yaml). Summary at the top of `src/api/client.ts`. api-gateway and payment must return what the contract says.

## Door iPad setup

1. Open the production URL, **Add to Home Screen**, launch from the icon (full screen).
2. Turn on **Guided Access** and lock to this page.
3. Auto-lock: **Never**. Set brightness appropriately.
4. Prefer an 80% charge limit if the iPad stays plugged in all day.

## Configuration and copy

Temporary numbers: `src/config.ts`. Customer copy: `src/i18n.ts`. Open PO items: section 13 in [`docs/plans/02-trang-mua-ve.md`](../../../docs/plans/02-trang-mua-ve.md).

## Back end and staff board

payment, api-gateway and the staff board must match plan section 12 (15-second channel ping, real VietQR, hold orders until `expiresAt`, tickets, Zalo, status heartbeats, staff command to send the iPad to Idle, cash flow shows queue number and PIN on the staff board, etc.).

## Automated tests

`npm run e2e` runs **four** Playwright projects, all in landscape: **`ipad-13`** (1366×1024, the iPad at the door) and **`ipad-11`** (the stand-in) use **Chromium**; **`ipad-13-webkit`** and **`ipad-11-webkit`** use the same two sizes with **`browserName: webkit`**. The old **`PW_USE_WEBKIT`** switch is removed and has no effect.

`npm run size` (or after `npm run check`) measures gzip size of JS/CSS loaded initially from `index.html`: JS ≤ 100 KB, CSS ≤ 15 KB; the production build must not contain the mock string `MAU THU`.

### roomio layout match (e2e test 29)

Test 29 reads **`layout.css`** from the roomio repo (**`ROOMIO_DIR`**, default `~/Desktop/xxx/roomio`; `~` expands with `os.homedir()`), compiles with **`@tailwindcss/cli` 4.3.3** (in `devDependencies`, invoked via `process.execPath`, not `npm exec`, no network at test time), then compares `getComputedStyle` with the POS page (except font sizes and heights). If `ROOMIO_DIR/apps/web/src/routes/layout.css` is missing, test 29 **skips** with a Vietnamese reason — it does not fail the suite.

Before/after roomio screenshots (outside the default suite): `playwright test -c playwright.roomio-capture.config.ts` while POS preview is running.