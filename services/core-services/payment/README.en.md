Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

# Payment

The service that keeps one shop's ticket orders, incoming money, tickets, shifts and add-on orders. Everything is in PostgreSQL, so it is still there after a restart. It answers the three contracts `pos`, `staff` and `booth` in `shared-contracts/api/`, exactly like the fake server `api-gateway/devtools/fakepay/`.

Node.js 22.18 or newer runs the TypeScript directly, there is no build step. Plan and reasons: `docs/plans/07-thanh-toan-that.en.md`; payOS and SePay: `docs/plans/11-noi-payos-sepay.en.md`; the two checklists: `docs/plans/16-checklist-mo-dong-cua.en.md`.

## Try the whole shop on one machine

Needs Go, Node 22.18 or newer, and Docker Desktop or OrbStack running. From the repo root:

```bash
(cd web/customer-portal/pos && npm ci)
(cd web/staff-portal && npm ci)
PAYMENT=real ./api-gateway/scripts/dev-up.sh
```

This starts PostgreSQL, the payment service and the API gateway, then prints the links of both pages and the commands to try: the fake bank reports money, the fake booth buys an add-on, the fake booth enters a ticket code. With a PostgreSQL of your own, set `DATABASE_URL` and Docker is not needed. Without `PAYMENT=real` it runs the fake server as before.

To wipe the test data: `docker compose -f services/core-services/payment/compose.yaml down -v`.

## The fake bank

```bash
FAKE_BANK_SECRET=dev-only npm run fake-bank -- --amount 39000 --note "DL1-001 Cumulus"
```

| To try | Add to the command |
|---|---|
| Wrong amount | change `--amount` |
| Paid twice | run the command again |
| One report sent 3 times | `--ref ABC --times 3` |
| A report that arrives late | `--minutes-ago 20` |
| Money without an order | `--note "tien chup hinh"` |

`FAKE_BANK_SECRET` is for development only. With it set and `NODE_ENV=production` the service refuses to start, because anyone who knows the secret can print free tickets.

## Settings

Environment variables are listed in [`.env.example`](.env.example). Shop settings are a JSON file whose path goes in `PAYMENT_SETTINGS`; see [`settings.example.json`](settings.example.json). A misspelled key stops the service with an error.

| Key | What it is for |
|---|---|
| `shop.orderCodePrefix` | Start of every order code, one per shop, all the same length, 3 characters at most with payOS: `DL1` gives `DL1-417` |
| `bank` | The account SePay watches and prints in its QR code; which provider is tried first (`order`); how long to wait for each. With `enabled: false` the shop takes cash only |
| `times` | QR code 10 minutes, order kept 30 minutes, ticket code 45 minutes, QR code of an add-on order 30 minutes |
| `codeGuard` | 5 wrong codes in a row lock the booth for 5 minutes. On a ticket iPad or the counter PC, 5 wrong old codes lock the discount box for 5 minutes |
| `boothDevices` | Which booth number a booth device id is |
| `deviceNames` | iPad names on the staff board. An iPad without a name leaves the board 10 minutes after it goes off |
| `checklists` | Opening time, closing time, how many minutes ahead to remind; the least free disk space in GB; how long one item may wait for an answer (`timeoutSeconds`). A new day begins at `newDayAt`, so closing after midnight still counts for the evening before |
| `services` | Where `print-worker` and `cloud-uploader` listen on the server itself, for the checklists to ask. `null` for a part this shop does not have |
| `backup.dir` | Where a copy goes after each shift closes, kept for `keepDays` days. `null` means no copies |

The account number in the example is not real. Change it before opening the shop.

## payOS and SePay

A provider works once its keys are in the environment and stays out without them. With no keys at all the shop takes cash only.

| Provider | Environment variables | Report address |
|---|---|---|
| payOS (main) | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | `POST /webhooks/payos` |
| SePay (fallback) | `SEPAY_WEBHOOK_SECRET`, `SEPAY_API_TOKEN` | `POST /webhooks/sepay`, with HMAC-SHA256 authentication |

When payOS cannot make a QR code, that order uses SePay's. When both report the same money it counts once. When no report comes for a while, the service asks them. With real keys `FAKE_BANK_SECRET` must not be set.

Tickets sold by hand on the staff board go the same way: `POST /tickets` with `"method": "bank"` makes an order with a QR code and needs no open shift, and the money rules issue its ticket. Without `method` it is a cash ticket, which needs an open shift.

This part has only run against fakes so far, not with real accounts.

## Two network ports

- `PAYMENT_LISTEN` (7001): only the API gateway calls it. The service trusts the `X-Device-Id`, `X-Device-Kind` and `X-Shop-Id` headers the gateway stamps, so this port must never be reachable from outside.
- `PAYMENT_WEBHOOK_LISTEN` (7002): has only `POST /webhooks/{provider}`. An internet tunnel may point at this port and nothing else.

## Where the code is

| File | What it does |
|---|---|
| `src/orders.ts` | Ticket orders and the staff buttons |
| `src/bank.ts` | Matches incoming money to orders; section 4 of plan 07 and section 6 of plan 11 live here |
| `src/qr.ts` | Gets a QR code, moving to the other provider when one fails |
| `src/ask.ts` | Asks the providers when no money report comes |
| `src/tickets.ts` | 6-digit codes, trading a code for a photo session, booth lock |
| `src/shifts.ts`, `src/addons.ts` | Shifts, the drawer, add-on orders |
| `src/checks.ts` | Opening and closing checklists: what the machine checks itself |
| `src/checklists.ts` | Opening and closing checklists: tick, skip, finish, start again |
| `src/alerts.ts` | Reports to the area manager: cash differences, skipped checklist items |
| `src/providers/` | One file per payment provider: makes the QR code, checks the signature, reads the report, can be asked |
| `src/http/` | Routes, request checks, live channels |
| `migrations/` | Table structure, numbered. Never edit a file that has run, add a new one |

To connect another provider: add a file in `src/providers/` that follows `provider.ts` and register it in `src/providers/from-env.ts`. Matching money to orders does not change.

## Checks

```bash
TEST_DATABASE_URL=postgres://postgres:cumulus-dev@127.0.0.1:5433/postgres npm run check
```

Each test makes its own scratch database and drops it. `pg_dump` 16 or newer is needed (put its path in `PG_DUMP` if it is not found). `npm run test:fake` runs the same contract test against the fake server so the two cannot drift apart. The whole flow through the gateway: `npm run e2e:real` in `api-gateway/e2e`, which needs `DATABASE_URL`.
