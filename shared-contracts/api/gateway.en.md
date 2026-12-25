Vietnamese version: [`gateway.md`](gateway.md). The two versions match section by section; whenever one changes, change the other in the same commit.

Proposed version, to be decided when deploying the shop gateway.

# API contract: cumulus-gateway (browser and services)

The ticket page and the staff board call the shop server at one address. The gateway program checks the device key, routes to the right service, limits call rates, adds trusted headers for upstream services, and returns errors in the same JSON shape as the page contracts.

Real payment and other services sit behind the gateway; pages only know their API base paths (for example `/api/payment/pos` and `/api/payment/staff`).

## Device keys (proposed)

- **Format**: `ccd_` followed by 32 random bytes encoded as base64url without padding (43 characters after the prefix). Pattern: `^ccd_[A-Za-z0-9_-]{43}$`.
- **Storage on the machine**: the gateway stores only a SHA-256 hash of the key in `devices.json` (outside the repo). The browser stores the plaintext key in `pos.deviceKey` or `staff.deviceKey`.
- **Onboarding**: run `cumulus-gateway keys add` on the server; open the printed link once on that machine (`/pos/?key=...` or `/staff/?key=...`). The page saves the key and removes it from the address bar immediately.
- **HTTP header**: `Authorization: Device <key>` on every API call when a key is present.
- **Kinds and allowed API prefixes**:

| Kind | May call paths starting with |
|---|---|
| `pos-ipad` | `/api/payment/pos/` |
| `staff-pc` | `/api/payment/staff/`, `/api/print/staff/` |
| `booth` | `/api/payment/booth/`, `/api/print/booth/`, `/api/media/booth/` |

The gateway cuts off `/api/payment`, `/api/print` or `/api/media` and sends the rest to that service. The contracts behind them: [`booth.en.md`](booth.en.md), [`print.en.md`](print.en.md), [`media.en.md`](media.en.md).

Unknown device, missing key, or revoked key → gateway error `unauthorized_device`. Known device on a disallowed prefix → `forbidden_route`.

## Headers the gateway sets (proposed)

The gateway **removes** from the incoming request before forwarding: `Authorization` (after validating it), and any caller-supplied `X-Device-Id`, `X-Device-Kind`, `X-Shop-Id`, `X-Request-Id`.

The gateway **adds** for the upstream service:

| Header | Value |
|---|---|
| `X-Device-Id` | device id from the device file |
| `X-Device-Kind` | device kind |
| `X-Shop-Id` | shop code for the device |
| `X-Request-Id` | new random id for this request |
| `X-Forwarded-For` | client address from the incoming connection |

Every gateway response includes `X-Request-Id` (the id for that request) so logs can be correlated.

Upstream services must not trust device identity from the browser; only these gateway headers.

## Rate limits (proposed; numeric values live in the gateway config file)

| Scope | Default intent |
|---|---|
| Per known device | cap steady API traffic per machine |
| Per client address without a valid key | slow down key guessing |
| Per device on `POST .../reveal-pin` | stricter cap against PIN fishing |
| Request body size | reject bodies over the configured maximum: 1 MB, but 20 MB under `/api/print/` and 200 MB under `/api/media/` |

When a rate limit is passed: HTTP 429, error code `rate_limited`, and `Retry-After` seconds. A body that is too big: HTTP 413, `request_too_large`.

A route may have its own body limit and its own time to wait for the answer (`/api/media/`: 120 seconds, all others: 10 seconds). The gateway passes a body on piece by piece and never keeps a whole picture or video in memory. The wait for the answer starts when the whole body has gone to the service, so a slow upload is not a slow service.

## Gateway-generated errors

Shape matches the page contracts:

```json
{ "error": { "code": "<code>", "message": "<english message>" } }
```

| HTTP | `code` | When |
|---|---|---|
| 401 | `unauthorized_device` | no key, unknown key, or revoked key |
| 403 | `forbidden_route` | known device, route not allowed for its kind |
| 404 | `route_not_found` | no route matches |
| 413 | `request_too_large` | body over the configured limit |
| 429 | `rate_limited` | over a configured limit |
| 502 | `upstream_unavailable` | upstream cannot be reached |
| 504 | `upstream_timeout` | upstream did not answer in time (not applied to live SSE) |

Page contracts describe how each front end treats `unauthorized_device`; other gateway codes count as network failures there.

## Health (proposed)

`GET /healthz` requires no device key. Response HTTP 200 always (even when an upstream is down). JSON includes the gateway version and each configured upstream as `up` or `down` (checked with a short timeout, default 1 second).

## CORS (proposed)

When the gateway also serves the built pages, those pages need no CORS. Additional allowed origins are listed in the config file (empty in production; local dev servers may be listed). Preflight `OPTIONS` is answered by the gateway without calling upstream services. Allowed request headers include `Authorization` and `Content-Type`.

## Live channel (SSE)

`GET .../events` under any route (payment and print have one) is proxied without a response timeout; writes are flushed immediately. The gateway does not inject pings; the service behind it does (see the pos, staff and print contracts).

## What the gateway writes in its log (proposed)

One line per call: method, path, status, time, device id, request id. Never the device key. Under `/api/media/` the path holds the visit code, which opens a customer's photos, so only its first 4 characters are written.
