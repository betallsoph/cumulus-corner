# POS ticket page

Customers choose a photo package, enter Zalo when the package includes digital copies, pay via VietQR or cash at the counter, then receive a queue number and a 6-digit booth PIN on the store iPad. The app runs on the in-store network; without a real API URL it uses a mock server that follows the shared contract.

On-screen copy for guests is in `src/i18n.ts` (Vietnamese and English). This README is English only.

## Try it locally

Requires Node 22.12 or newer.

```bash
npm install
npm run dev          # http://localhost:5173/?demo=demo&panel=1
npm run check        # typecheck, lint, test, build, size
npm run e2e          # Playwright (production build + preview)
```

If `VITE_POS_API` is unset (see `.env.example`), the page uses mock data. Add `?demo=<name>` for a scenario; `&panel=1` shows the simulation panel on the right.

### Try on a real iPad

With Mac and iPad on the same Wi-Fi, run `npm run dev` on the Mac and open `http://<Mac IP>:5173/?demo=demo&panel=1` on the iPad.

## Mock scenarios (`?demo=`)

| Scenario | Mock behaviour |
|---|---|
| `demo` | Queue 2 groups, ~15 min. QR valid 5 min. Payment after 8 s |
| `empty` | Queue 0 groups |
| `busy` | Queue 6 groups, ~45 min |
| `slow` | Payment after 50 s |
| `cash` | Cash flow; staff confirms after 10 s (iPad still on cash screen) |
| `cash-late` | Like `cash` but confirm after 60 s (iPad already on idle) |
| `expire` | No payment; QR expires after 20 s |
| `late` | Expire at 20 s; pay at +10 s; server issues ticket |
| `late-counter` | Like `late` but no ticket |
| `wrong` | Wrong amount after 8 s |
| `duplicate` | Paid with ticket; duplicate after 5 s |
| `bank-off` | Bank offline from the start |
| `bank-drop` | Bank offline 5 s after QR appears |
| `hub-down` | Hub silent first 30 s, then online |
| `hub-drop` | Hub drops 5 s after QR, back after 40 s; pay at 20 s |
| `stream-down` | SSE fails; payment still updates via polling |
| `reset` | Staff reset to idle 15 s after leaving idle |
| `staff-cancel` | Staff cancel 10 s after QR |
| `unauthorized` | Every call returns 401 |

Simulation panel (`&panel=1`): pay OK / wrong amount / late with or without ticket / cash confirm / reset / cancel / bank / hub / stream / queue +/- one group; last heartbeat line.

## API contract

- Narrative: [`shared-contracts/api/pos.md`](../../../shared-contracts/api/pos.md)
- OpenAPI (do not mount Swagger UI on the iPad): [`shared-contracts/api/pos.openapi.yaml`](../../../shared-contracts/api/pos.openapi.yaml)
- JSON Schema: `shared-contracts/schemas/`
- Five packages: [`shared-contracts/data/packages.json`](../../../shared-contracts/data/packages.json)

Summary at the top of `src/api/client.ts`. api-gateway and payment must implement the contract.

## iPad at the door

1. Open the production URL, **Add to Home Screen**, launch from the icon (full screen).
2. Enable **Guided Access** and lock to this page.
3. Auto-Lock: **Never**. Set brightness appropriately.
4. Prefer 80% charge limit if the iPad is plugged in all day.

The page blocks zoom, rubber-banding, text selection, and long-press menus; no external links; `manifest.webmanifest` supports Add to Home Screen.

## Config and copy

Tunable numbers: `src/config.ts`. Guest-visible strings: `src/i18n.ts` (`vi` / `en`). Pending product decisions: section 13 in [`docs/plans/02-trang-mua-ve.md`](../../../docs/plans/02-trang-mua-ve.md).

## Backend and staff console

payment, api-gateway, and the staff console must match plan section 12 (contract section 8, SSE ping every 15 s, real VietQR, orders kept until `expiresAt`, `ticket`, Zalo, heartbeat, staff “return iPad to idle” sends `reset`, cash flow shows queue number and PIN on the staff console, etc.).

## Tooling

| Package | Version (`package-lock.json` at handover) |
|-----|-----|
| React | 19.3.1 |
| Vite | 8.4.2 |
| TypeScript | 5.9.3 |
| Playwright | 1.66.0 |
| Lint | ESLint (Vite template), not oxlint |

`manifest.webmanifest` has no `icons` yet (no logo). Idle slideshow samples are SVG in `public/samples/`.

E2E defaults to **Chromium** with **iPad Pro 11** landscape and portrait viewports; set `PW_USE_WEBKIT=1` for WebKit when available.

## Production bundle size

`npm run size` (or after `npm run check`) builds with `VITE_POS_API=/api/payment/pos`, gzip of JS/CSS loaded initially from `index.html`. Limits: JS ≤ 100 KB, CSS ≤ 15 KB; production must not contain the mock string `MAU THU`. Handover measurement: **JS 86.2 KB**, **CSS 2.7 KB** (gzip). Details: `docs/ban-giao-trang-mua-ve.md`.