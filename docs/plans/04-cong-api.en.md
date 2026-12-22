# Plan: API gateway, part 1 (one door for the ticket page and the staff board)

This file is the plan for the API gateway (`api-gateway/`), part 1. The step-by-step instructions for agents are in the companion file: [`04-cong-api-implement.en.md`](04-cong-api-implement.en.md).

Vietnamese version: [`04-cong-api.md`](04-cong-api.md) and [`04-cong-api-implement.md`](04-cong-api-implement.md). The two versions match section by section; whenever one changes, change the other in the same commit. If they ever disagree, the Vietnamese version wins (proposed).

- Source of every decision: `docs/cumulus-plan-context-global.docx` (Vietnamese), sections 2.1, 2.2, 2.3, 3.6, 3.7, 4.1, 4.2, 4.8, 4.9, 13.5, 13.6; the ticket page contract [`shared-contracts/api/pos.en.md`](../../shared-contracts/api/pos.en.md) and the staff board contract [`shared-contracts/api/staff.en.md`](../../shared-contracts/api/staff.en.md).
- Status: **proposal**. Claude wrote it on 18/12 so an agent can build it ahead while spare usage is left. The PO chose Go the same night. Anything not marked "Decided" is proposed. Part 1 is built and was merged into main on the afternoon of 19/12, together with the SvelteKit pages.

**How to read this file**

- **Decided**: the PO decided it and it is recorded in the docx. Agents must not change it.
- **Proposed**: Claude suggested it and the PO has not decided yet. Agents implement the proposal, but every temporary number lives in the config file, so the PO can change it in one place.
- Anything this file does not mention: agents do not invent new features. Write it down as a question in the handover report.

---

## 1. What part 1 does

Every call from the ticket page on the door iPad and from the staff board on the counter PC goes through one program on the shop server: the gateway. The gateway checks which machine is calling, sends the call to the right service, limits how often a machine can call, passes the live channel through, and answers clearly when a service behind it is down.

Part 1 also brings a fake payment service for trying things locally. With it, the PO runs the gateway, the fake payment service and the two pages on the Mac, buys a ticket on the ticket page, and sees the order appear on the staff board. This is the first time the two pages talk to each other.

## 2. What has been decided (from the docx)

- **Decided** (4.8): the gateway is written in-house, in the `api-gateway/` folder at the repo root.
- **Decided** (4.8): its jobs are routing, device checks, call limits, CORS for the shop's pages only, access logs, the live channel, data gathering and a health check.
- **Decided** (4.8): every machine (door iPad, each booth machine, the staff PC) has its own key; the gateway refuses unknown machines; a leaked key is revoked on its own.
- **Decided** (4.1): everything carries the shop code (orders, tickets, queue numbers, booths, iPads, device keys).
- **Decided** (4.9): guest Wi-Fi is separate from the machine network; guests cannot reach the server.
- **Decided** (2.2, 3.6): the shop server is a Mac mini M6; services run in Docker on it.
- **Decided** (4.2): payment is written in Node.js; print-worker and watchdog-daemon in Go.
- Already in the contracts: pages send `Authorization: Device <key>`, read from browser storage (`pos.deviceKey`, `staff.deviceKey`); base addresses `/api/payment/pos` and `/api/payment/staff`; the live channel is Server-Sent Events read with `fetch`; errors look like `{ "error": { "code": "...", "message": "..." } }`.
- **Decided** (PO, 18/12): the gateway is written in Go (fast, one binary file to run, same language as print-worker and watchdog-daemon). Part 1 uses Go 1.27, the current release line.
- **Open** (4.8): keep Traefik in front of the gateway for HTTPS, or drop it. Part 1 does not need the answer (section 3).

## 3. Not in part 1, and why

| Item | Why not now |
|---|---|
| The real payment service | It needs a database and the bank decisions (docx 8.2). Part 1 uses the fake one. |
| Routes for print-worker, booth machines and other services | Those services do not exist yet. The routing table already allows adding them in the config file. |
| Data gathering across services | The staff board part 1 only needs payment. Comes with print jobs. |
| Sending logs to log-aggregator | log-aggregator does not exist yet. Logs go to standard output as JSON lines, which Docker keeps. |
| HTTPS, Traefik | Inside the shop the machine network is closed (4.9). Whether to put Traefik or a certificate in front is decided with the network gear. The gateway does not care. |
| A screen for managing device keys | Part 1 has a command for the PO (section 6). A screen comes with the manager pages. |
| The cloud side (upload page, download page) | Those run in the cloud, not through the shop gateway. |

## 4. Where it runs and how a call flows

```
door iPad (ticket page) ─┐
                         ├─ machine network ─► gateway :8080 on the Mac mini ─► payment :7001 (Docker)
counter PC (staff board) ┘                         │
                                                   └─ also serves the built pages at /pos/ and /staff/
```

- **Proposed**: the gateway listens on port 8080 of the server, on the machine network only.
- **Proposed**: the gateway also serves the built pages: `/pos/` (ticket page) and `/staff/` (staff board). Pages and API then share one address, so the browser needs no CORS for them, and the PO opens one address per machine. Both pages already build with relative paths, so they work under a sub-folder.
- The gateway itself keeps no data except the device file (section 6). Restarting it loses nothing.

## 5. Routing (proposed)

| Path starts with | Goes to | Path sent on |
|---|---|---|
| `/api/payment/` | payment | the rest after `/api/payment` (for example `/pos/orders`) |
| `/healthz` | the gateway itself | section 12 |
| `/pos/`, `/staff/` | built page folders | static files |
| anything else | | 404 `route_not_found` |

Routes live in the config file as a list of `{ prefix, upstream, stripPrefix }`, so print-worker and others are one line each later.

## 6. Device keys (proposed)

- **Key**: `ccd_` followed by 32 random bytes in base64url. The gateway stores only its SHA-256 hash, never the key itself.
- **Device file** (`devices.json`, outside the repo): per device `id`, `shopId`, `kind`, `name`, `keyHash`, `createdAt`, `revokedAt`.
- **Kinds and what each may call**:

| Kind | May call |
|---|---|
| `pos-ipad` | `/api/payment/pos/*` |
| `staff-pc` | `/api/payment/staff/*` |
| `booth` | nothing yet (booth routes come later) |

  A known device calling outside its list gets 403 `forbidden_route`.
- **Commands** (same binary): `cumulus-gateway keys add --kind pos-ipad --name "iPad cửa 1"` prints the new key once, plus the link to open on that machine; `keys list` shows devices without keys; `keys revoke <id>` revokes one device. The gateway rereads the device file when it changes, so a revoke works within 5 seconds without a restart.
- **Getting the key onto a machine**: open the printed link once on that machine, for example `http://<server>:8080/pos/?key=ccd_...`. The page saves the key in browser storage, removes it from the address bar right away, and never shows it again. This needs a small change in both pages (implement file, phase 7).
- The gateway checks the key in constant time and never logs it.

## 7. Headers

- The gateway removes from every incoming call: `Authorization` (after checking it), and any `X-Device-Id`, `X-Device-Kind`, `X-Shop-Id`, `X-Request-Id` the caller sent, so a page cannot pretend to be another machine.
- The gateway adds for the service: `X-Device-Id`, `X-Device-Kind`, `X-Shop-Id`, `X-Request-Id` (new random id), `X-Forwarded-For`.
- The gateway returns `X-Request-Id` on every answer so a problem can be found in the logs.

## 8. Limits (proposed, all in the config file)

| What | Limit |
|---|---|
| Calls per device | 20 per second, bursts up to 100 (opening the staff board once is 19 calls, so with the first value of 40 a few quick reloads were blocked) |
| Calls without a valid key, per address | 5 per second, bursts up to 10 (slows down key guessing) |
| `POST .../reveal-pin` per device | 10 per minute (slows down PIN fishing) |
| Request body | 1 MB |
| Connecting to a service | 2 seconds |
| Waiting for a service's answer | 10 seconds, except the live channel |
| Live channel | no time limit; closed when either side closes |

Over a limit: 429 `rate_limited` with `Retry-After` in seconds.

## 9. CORS (proposed)

Pages served by the gateway need none. The config file has an allow-list of other origins (empty in the shop; `http://localhost:5173` and `http://localhost:5174` when the PO runs the pages with `npm run dev`). Calls from other origins get no CORS headers, so the browser blocks them. Preflight `OPTIONS` is answered by the gateway without calling the service.

## 10. Live channel

`GET .../events` is passed through as it arrives: no buffering, no answer time limit. The service sends the pings; the gateway adds nothing. If the service drops, the page's own reconnect rules apply (contracts, section 8.5).

## 11. Errors the gateway itself returns

Same shape as the contracts: `{ "error": { "code": "...", "message": "..." } }`. These go into a new contract file `shared-contracts/api/gateway.md` (and `.en.md`).

| HTTP | `code` | When |
|---|---|---|
| 401 | `unauthorized_device` | no key, unknown key or revoked key |
| 403 | `forbidden_route` | known device, route not allowed for its kind |
| 404 | `route_not_found` | no route matches |
| 413 | `request_too_large` | body over the limit |
| 429 | `rate_limited` | over a call limit |
| 502 | `upstream_unavailable` | the service cannot be reached |
| 504 | `upstream_timeout` | the service did not answer in time |

The pages already handle 401 the way the contracts say; every other code counts as a network failure there, which is what we want.

## 12. Health

`GET /healthz` needs no key. It answers 200 with the gateway version and, for each service, `up` or `down` (checked with a 1 second limit). The gateway answers 200 even when a service is down, so watchdog-daemon restarts the gateway only when the gateway itself is broken; the body says which service is down.

## 13. Logs

One JSON line per call on standard output: time, request id, device id, kind, shop, method, path without the query, status, duration, bytes. Never: the `Authorization` header, keys, the `key` query value, request or response bodies (they contain PINs and phone numbers).

## 14. Config file (proposed)

One JSON file, passed with `-config`. Example in the repo: `api-gateway/config.example.json`. It holds the listen address, shop code, services and their addresses, routes, page folders, device file path, kinds and their routes, limits, timeouts and CORS origins. Missing or wrong values stop the gateway at start with a clear message.

## 15. Fake payment service (for trying locally)

A small program (`api-gateway/cmd/fake-payment/`, logic in `api-gateway/devtools/fakepay/`), only for development, never deployed. It answers the ticket page contract and the staff board contract from one shared memory, so both pages see the same orders:

- packages from `shared-contracts/data/packages.json`;
- a bank order pays itself after 8 seconds (setting), a cash order waits for staff to press "Đã thu";
- staff actions follow the staff contract (confirm cash, issue ticket, resolve, cancel, reveal PIN, manual ticket, devices, send iPad to idle);
- iPad heartbeats feed the devices list; "send iPad to idle" reaches that iPad's live channel;
- it trusts the `X-Device-Id` and `X-Shop-Id` headers from the gateway;
- every answer matches the JSON Schemas in `shared-contracts/schemas/` (checked by tests).

## 16. What the PO will see

One command starts everything (fake payment, gateway, both pages built for the gateway) and prints two links with keys. Open the ticket page link, buy a package with cash, and the order shows up on the staff board in the "Cần xử lý" column; press "Đã thu" there and the iPad moves to the ticket screen. Pay by bank and the iPad moves to the ticket screen after 8 seconds by itself.

## 17. Open questions for the PO

1. Traefik in front for HTTPS, or drop it.
2. Port 8080 and serving the pages from the gateway: fine?
3. Getting the key onto a machine by opening a link once: fine, or something else (a QR code on the PO's phone)?
4. The limits in section 8.
