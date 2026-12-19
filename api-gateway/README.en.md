Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

# Cumulus API gateway (part 1)

Single entry on the shop Mac for the door iPad ticket page and the counter staff board. The gateway checks device keys, routes to payment, serves the built pages, rate-limits callers, proxies the live SSE channel, and exposes `/healthz`.

## Try it locally

Requirements: Go **1.27** (latest patch), Node **22.12+**.

```bash
./scripts/dev-up.sh
```

The script builds both pages with `VITE_POS_API=/api/payment/pos` and `VITE_STAFF_API=/api/payment/staff`, builds the gateway and **fake payment** (dev only), creates one `pos-ipad` and one `staff-pc` key, starts services on **127.0.0.1:8080**, and prints two links. Open the ticket page link, buy with cash, confirm on the staff board.

Press Ctrl+C to stop fake payment and the gateway.

## Commands

```bash
cumulus-gateway serve -config <file>
cumulus-gateway keys add --config <file> --kind pos-ipad --name "Door iPad"
cumulus-gateway keys list --config <file>
cumulus-gateway keys revoke --config <file> <device-id>
cumulus-gateway --version
```

Device keys look like `ccd_…` (see [`shared-contracts/api/gateway.en.md`](../shared-contracts/api/gateway.en.md)).

## Configuration

Copy [`config.example.json`](config.example.json). Important fields:

| Field | Role |
|---|---|
| `listen` | Gateway bind address (plan default `0.0.0.0:8080`) |
| `shopId` | Shop code on gateway headers |
| `deviceFile` | Path to `devices.json` (mount outside the image in Docker) |
| `services.payment` | Payment upstream base URL |
| `routes` | Prefix → upstream, optional `stripPrefix` |
| `static.posDir` / `staffDir` | Built page folders for `/pos/` and `/staff/` |
| `limits.*` | Rate limits and max body size (plan section 8) |
| `timeouts.*` | Connect, response, and health probe seconds |
| `corsAllowedOrigins` | Extra browser origins (empty in the shop) |

## Limits (defaults in `config.example.json`)

Per device 20/s (burst 40); per IP without a valid key 5/s (burst 10); `reveal-pin` 10/min; body 1 MiB; upstream connect 2s; response 10s (not SSE).

## Errors

Gateway JSON errors are documented in [`shared-contracts/api/gateway.en.md`](../shared-contracts/api/gateway.en.md).

## Plan

Product context: `docs/plans/04-cong-api.en.md` (on `main`; not shipped on all branches).

## Versions

- Go 1.27 module `github.com/betallsoph/cumulus-corner/api-gateway`
- Fake payment listens on `127.0.0.1:7001` for local runs only (not in the Docker image)

## End-to-end test

```bash
cd e2e && npm install && npm run e2e
```

Playwright starts fake payment and the gateway, runs a cash and bank purchase through both pages, reset, and a revoked key.