Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

# Cumulus API gateway

Single entry on the shop Mac for the door iPad ticket page, the counter staff board, and booths (add-on orders on `/api/payment/booth/`). The gateway checks device keys by kind (`pos-ipad`, `staff-pc`, `booth`), routes to payment, printing (`/api/print/`) and digital files (`/api/media/`), serves the built pages, rate-limits callers, proxies the live SSE channel, and exposes `/healthz`.

## Try it locally

Requirements: Go **1.27** (latest patch), Node **22.12+**.

```bash
./scripts/dev-up.sh
```

The script builds both pages with `VITE_POS_API=/api/payment/pos` and `VITE_STAFF_API=/api/payment/staff`, builds the gateway, **fake payment**, and **fake-booth** (dev only), creates `pos-ipad`, `staff-pc`, and `booth` (“Booth 1”) keys, writes `payment-settings.json` (difference threshold, report recipients, booth map), starts services on **127.0.0.1:8080**, prints page links and a **ready-to-run fake booth command** (key only in an environment variable, not in other logs).

Part 2 walk-through: open the staff board link → **Open shift** → cash purchase on the ticket page and **Collected** → run the fake booth line → **Collected** on the add-on card → **Close shift** (try a count ≥ 10,000 VND off expected to see the red banner).

Press Ctrl+C to stop fake payment and the gateway.

To run with the real payment service (orders survive a restart, a fake bank to test with): `PAYMENT=real ./scripts/dev-up.sh`, see [`services/core-services/payment/README.en.md`](../services/core-services/payment/README.en.md).

To also run the print service with a fake printer: `PRINT=fake ./scripts/dev-up.sh`, on its own or together with `PAYMENT=real`. It needs PostgreSQL, the same one as `PAYMENT=real` (`DATABASE_URL`, or Docker when that is not set). The script prints one line that sends a sample picture and one line that jams the printer; printed sheets appear as PNG files in `dist/printed/`. See [`services/core-services/print-worker/README.en.md`](../services/core-services/print-worker/README.en.md).

To also run the photo uploader with a fake cloud: `MEDIA=fake ./scripts/dev-up.sh`, which needs PostgreSQL in the same way. To try the two checklists of the staff board, run all three: `PAYMENT=real PRINT=fake MEDIA=fake ./scripts/dev-up.sh`. The script prints the PID of each service; stop one with `kill <PID>` and its item on the checklist turns red within seconds. A part that does not run is shown as not connected.

## Commands

```bash
cumulus-gateway serve -config <file>
cumulus-gateway keys add --config <file> --kind pos-ipad --name "Door iPad"
cumulus-gateway keys add --config <file> --kind staff-pc --name "Staff counter"
cumulus-gateway keys add --config <file> --kind booth --name "Booth 1"
cumulus-gateway keys list --config <file>
cumulus-gateway keys revoke --config <file> <device-id>
cumulus-gateway --version

fake-payment -listen 127.0.0.1:7001 -settings <file.json>
fake-booth -gateway http://127.0.0.1:8080 -prints 1 -pay cash   # requires CUMULUS_BOOTH_DEVICE_KEY
```

Device keys look like `ccd_…` (see [`shared-contracts/api/gateway.en.md`](../shared-contracts/api/gateway.en.md)). The `booth` kind may only call `/api/payment/booth/`, `/api/print/booth/` and `/api/media/booth/`; staff or POS routes return 403.

## Fake booth (`fake-booth`)

Stand-in until the real booth app exists: creates add-on orders through the gateway with a booth key.

| Flag / env | Meaning |
|---|---|
| `CUMULUS_GATEWAY_URL` or `-gateway` | Gateway base URL (no trailing slash) |
| `CUMULUS_BOOTH_DEVICE_KEY` or `-key` | Booth device key (never put a real key in a README) |
| `-prints N` | Extra print count (omit or 0 for none) |
| `-digital` | Include digital files and video upgrade |
| `-reshoot N` | 1 or 3 more shots; ordered alone and needs `-session` |
| `-session ID` | `sessionId` returned by `-redeem`, the session the order belongs to |
| `-pay cash` or `qr` | Pay at counter or QR at the booth |
| `-redeem 123456` | Trade a 6-digit ticket code for a photo session; not combined with the add-on flags |

Prints the order or photo session JSON to stdout; errors to stderr.

## Gateway configuration

Copy [`config.example.json`](config.example.json). Important fields:

| Field | Role |
|---|---|
| `listen` | Gateway bind address (plan default `0.0.0.0:8080`) |
| `shopId` | Shop code on gateway headers |
| `deviceFile` | Path to `devices.json` (mount outside the image in Docker) |
| `services.payment` / `print` / `media` | Upstream base URLs (default ports 7001, 7004 and 7003; 7002 belongs to the payment service, which takes the bank's calls there) |
| `routes` | Prefix → upstream, optional `stripPrefix`; `maxBodyBytes` and `responseSec` replace the common value for that route |
| `static.posDir` / `staffDir` | Built page folders for `/pos/` and `/staff/` |
| `deviceKinds.*.allowedPrefixes` | What each kind may call; a booth only the `booth` part of payment, print and media |
| `limits.*` | Rate limits and max body size (plan section 8) |
| `timeouts.*` | Connect, response, and health probe seconds |
| `corsAllowedOrigins` | Extra browser origins (empty in the shop) |

## Fake payment settings (dev)

Sample file: [`devtools/fakepay/settings.json`](devtools/fakepay/settings.json). Pass a copy via `-settings` when running `fake-payment` (as `dev-up.sh` does).

| Field | Role |
|---|---|
| `discrepancyThresholdVnd` | \|Difference\| threshold in VND to report to the area manager and shop owner (default **10,000**) |
| `reportRecipients` | Report recipient labels (sample names) |
| `addonAutoPaySeconds` | Seconds before QR add-on orders are treated as paid |
| `boothDevices` | Map device id → booth number (booth number comes from the key, not the request body) |
| `deviceNames` | Map device id → iPad name, the opening checklist waits for these iPads |
| `checklists.opensAt`, `closesAt`, `closingMinutesBefore`, `newDayAt` | Opening time, closing time, how many minutes before to remind, when a new working day begins |
| `checklists.printers` | Names of the printers in both checklists |
| `checklists.silent` | Checks that get no answer, to try red items, for example `["internet", "bank"]` |

Shifts, add-ons, discrepancy alerts, and the fake outbox are implemented in fake payment on the staff/booth upstream paths.

Add-on prices: [`shared-contracts/data/addons.json`](../shared-contracts/data/addons.json).

## Limits (defaults in `config.example.json`)

Per device 20/s (burst 40); per IP without a valid key 5/s (burst 10); `reveal-pin` 10/min; body 1 MiB (print 20 MiB, media 200 MiB); upstream connect 2s; response 10s (media 120s, not SSE). Bodies are passed on piece by piece, never held in memory.

## Errors

Gateway JSON errors are documented in [`shared-contracts/api/gateway.en.md`](../shared-contracts/api/gateway.en.md).

## Plan

Gateway: `docs/plans/04-cong-api.en.md`. Staff board part 2 (shifts, add-ons, fake booth): `docs/plans/06-bang-nhan-vien-phan-2.en.md`.

## Versions

- Go 1.27 module `github.com/betallsoph/cumulus-corner/api-gateway`
- Fake payment listens on `127.0.0.1:7001` for local runs only (not in the Docker image)
- The log never holds a device key, and only the first 4 characters of a visit code under `/api/media/`
- `fake-booth` is built by `build-dist.sh` into `dist/fake-booth`

## End-to-end test

```bash
cd e2e && npm install && npm run e2e
DATABASE_URL=postgres://... npm run e2e:real   # with the real payment service
```

Playwright starts fake payment (with settings), the gateway, and device keys; runs part 1 flows (cash and bank purchase, reset, revoked key) and part 2 (open shift, fake booth cash add-on, collect at counter, close shift with a reported difference, red banner and both recipients; booth key blocked from staff routes).