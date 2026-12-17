# Implementation steps: API gateway, part 1

This file is for the agent writing the code. Follow the phases in order; tick every box of a phase before moving to the next one.

- Plan (what and why): [`04-cong-api.en.md`](04-cong-api.en.md). This file only says how. If the two files disagree, follow the plan and note the difference in the report.
- Vietnamese version: [`04-cong-api-implement.md`](04-cong-api-implement.md) and [`04-cong-api.md`](04-cong-api.md). The two versions match section by section; whenever one changes, change the other in the same commit. If they ever disagree, the Vietnamese version wins (proposed).
- Source of every decision: `docs/cumulus-plan-context-global.docx` (Vietnamese).
- Contracts the gateway and the fake payment service must follow: `shared-contracts/api/pos.en.md`, `shared-contracts/api/staff.en.md`, and the JSON Schemas in `shared-contracts/schemas/`.

---

## Rules for the agent

1. **Do not invent features.** Build only what the plan says. Where the plan is silent, pick the simplest option and list it as a question in the handover report.
2. **Do not change anything marked "Decided".** Every number from the plan goes in the config file, with the plan's value as the example.
3. **Do not edit** anything under `docs/` or any `.docx`. Folders you may change: `api-gateway/`, `shared-contracts/` (only the new gateway contract files and the README lists), and in phase 7 only, the files named there in `web/customer-portal/pos/` and `web/staff-portal/`. The roomio repo is read-only.
4. **Libraries**: Go standard library, plus `golang.org/x/time/rate` (call limits) and, in tests only, `github.com/santhosh-tekuri/jsonschema/v6` (schema checks). Node side: only what the pages already use, plus `@playwright/test` in `api-gateway/e2e/`. If you need anything else, stop and write the reason in the report.
5. **Git**: work on branch `api-gateway`, created from `origin/staff-board` (it needs the staff board for phase 7). One commit per phase, English messages. Push after every phase (normal push, never force). Do not merge into any branch, do not delete branches. Work only inside the repo folder `~/Desktop/xxx/cumulus-corner`: no worktrees, clones or copies of the repo anywhere else.
6. **After every phase from phase 2 on, all checks pass**: `gofmt -l .` prints nothing, `go vet ./...`, `go test -race ./...`. From phase 7 on, `npm run check` in both page folders too. Fix failures; never skip, loosen or delete tests.
7. **Language**: code, comments, names, test titles, commit messages and the report in English. The README and the contract documents have two versions: the base file name is Vietnamese, the `.en.md` file is English, matching section by section, each starting with a link to the other.
8. **Secrets**: never write a real key, a key hash of a real device, or a PIN into the repo, logs or test snapshots. Tests generate their own keys. `devices.json` is in `.gitignore`.

## Tools

- Go 1.27 (the current release line, latest patch). `go.mod` says `go 1.27`.
- Node 22.12 or newer for building the pages and for the end-to-end test.
- Docker is optional for phase 8 (`docker build` must work if Docker is installed; skip the build check otherwise and say so).

## Folder tree when done

```
api-gateway/
├── README.md, README.en.md
├── go.mod, go.sum
├── config.example.json
├── Dockerfile
├── .gitignore                 devices.json, dist/, test-results/, e2e/node_modules
├── cmd/
│   ├── cumulus-gateway/       main: "serve" and "keys add|list|revoke"
│   └── fake-payment/          main of the fake payment service
├── internal/
│   ├── config/                load and check the config file
│   ├── devices/               device file, key hashing, reload on change
│   ├── gateway/               routing, auth, headers, errors, live channel, static pages
│   ├── limit/                 call limits
│   ├── health/                /healthz
│   └── accesslog/             JSON line logs
├── devtools/
│   └── fakepay/               the fake payment logic (shared memory, both contracts)
├── scripts/
│   └── dev-up.sh              build the pages, start fake payment and gateway, print links
└── e2e/
    ├── package.json, playwright.config.ts
    └── flow.spec.ts           buy on the ticket page, see it on the staff board

shared-contracts/api/
├── gateway.md                 (new) errors and headers the gateway adds, Vietnamese
└── gateway.en.md              (new) English version
```

---

## Phase 0. Read first

- [ ] Read the plan, then docx section 4.8, then both contracts and `shared-contracts/schemas/pos.schema.json` and `staff.schema.json`.
- [ ] Look at how the ticket page and staff board read `Authorization` keys from storage (`src/storage.ts` in both) and their mock servers (`src/api/mock/server.ts`): the fake payment service must behave like them.
- [ ] Create branch `api-gateway` (rule 5).

## Phase 1. Gateway contract

- [ ] `shared-contracts/api/gateway.md` and `gateway.en.md`: plan sections 6 (how a key looks and how it reaches a machine), 7 (headers), 8 (limits, with "values live in the config file"), 11 (error table), 12 (health). Mark it "proposed" at the top like the other contracts.
- [ ] Add both files to the lists in `shared-contracts/README.md` and `README.en.md`.

**Commit:** "Add the API gateway contract to shared-contracts".

## Phase 2. Scaffold

- [ ] `go mod init github.com/betallsoph/cumulus-corner/api-gateway`, `go 1.27`.
- [ ] `cmd/cumulus-gateway/main.go` with subcommands `serve -config <file>` and `keys ...` (empty bodies that print usage for now). `--version` prints the version set at build time.
- [ ] `config.example.json` with every field from plan section 14 and the plan's numbers. `internal/config`: load, fill defaults, check (unknown service in a route, bad URL, duplicate prefix, missing device file path, limits not positive → clear error naming the field). Tests for each failure.
- [ ] `.gitignore` as in the tree.

**Check:** `gofmt -l .`, `go vet ./...`, `go test -race ./...`.

**Commit:** "Scaffold the API gateway (Go module, config, commands)".

## Phase 3. Device keys

- [ ] `internal/devices`: device file read and write (atomic: write a temp file, then rename), SHA-256 of the key, constant-time compare (`crypto/subtle`), lookup by key returns the device or "unknown" or "revoked".
- [ ] Reload when the file's modification time changes (check every 2 seconds, setting); a broken file keeps the last good copy and logs an error.
- [ ] `keys add --kind <kind> --name <name> [--shop <code>]`: makes a key (`ccd_` + 32 random bytes from `crypto/rand`, base64url, no padding), stores the hash, prints the key once and the link `http://<host>:<port>/pos/?key=...` or `/staff/?key=...` depending on the kind. `keys list`: id, kind, name, shop, created, revoked; never keys or hashes. `keys revoke <id>`.
- [ ] Tests: add, list, revoke; unknown kind refused; reload picks up a revoke; a broken file keeps the old copy; keys never appear in `list` output.

**Commit:** "Device keys: file, hashing, reload and commands".

## Phase 4. Routing, checks and the live channel

- [ ] `internal/gateway`: route table from config (longest prefix wins), strip prefix, forward with `httputil.ReverseProxy` (`Rewrite`, not `Director`).
- [ ] Device check on every `/api/` route: parse `Authorization: Device <key>`; 401 `unauthorized_device` when missing, unknown or revoked; 403 `forbidden_route` when the kind may not call that path.
- [ ] Headers exactly as plan section 7: strip the caller's `Authorization`, `X-Device-*`, `X-Shop-Id`, `X-Request-Id`; add the gateway's; return `X-Request-Id`.
- [ ] Errors from plan section 11 in the contract shape, from one helper. Service unreachable → 502 `upstream_unavailable`; no answer within the time limit → 504 `upstream_timeout`; body over 1 MB → 413 `request_too_large`.
- [ ] Live channel: for `GET .../events`, no answer time limit, flush every write at once (`FlushInterval: -1`), and the gateway closes its side when the page leaves.
- [ ] Static pages: serve `/pos/` and `/staff/` from the folders in the config; `index.html` for the folder root; no directory listings; `Cache-Control: no-cache` on `index.html`.
- [ ] Tests with `httptest` fake services: routing and prefix strip; 404 for no route; each 401 case; 403 for the wrong kind; a caller cannot fake `X-Device-Id` or `X-Shop-Id`; 502 when the service is down; 504 when it is slow (short limit in the test); 413; the live channel delivers the first event before the service closes the stream; static files and no listing.

**Commit:** "Gateway routing, device checks, errors and live channel".

## Phase 5. Limits, CORS, health and logs

- [ ] `internal/limit`: per device and per address (for calls without a valid key), with `golang.org/x/time/rate`; the stricter per-route limit for `reveal-pin`; idle limiters are dropped after 10 minutes. 429 `rate_limited` with `Retry-After`.
- [ ] CORS from the config allow-list only; answer `OPTIONS` preflight without calling the service; allow the `Authorization` and `Content-Type` headers.
- [ ] `/healthz` as plan section 12.
- [ ] `internal/accesslog`: one JSON line per call as plan section 13, with `log/slog`.
- [ ] Tests: limits trigger and recover (use a fake clock or tiny limits); per-route limit; CORS allowed and refused, preflight; health with one service down still answers 200 and names it; the log line has the fields and does not contain the key, the `Authorization` value, the `key` query value or any body.

**Commit:** "Call limits, CORS, health check and access logs".

## Phase 6. Fake payment service

- [ ] `devtools/fakepay` and `cmd/fake-payment`: one shared memory for both contracts, as plan section 15. Listens on `127.0.0.1:7001` by default. Reads `X-Device-Id`, `X-Shop-Id` from the gateway; refuses calls without them (it must only be reached through the gateway).
- [ ] Ticket page routes (`/pos/...`): catalog, status (with the server time offset), create order (bank or cash), get order, switch to cash, renew, leave, heartbeat, live channel (`order` for that iPad's orders, `status`, `reset`, a ping every 15 seconds).
- [ ] Staff routes (`/staff/...`): status, catalog, orders of the day, get order, confirm cash, issue ticket, resolve, cancel, reveal PIN, manual ticket, devices, reset device, live channel (`order`, `status`, `device`, ping).
- [ ] Order codes and queue numbers follow the mock servers of the pages (codes `D` + number, queue `A` + number, unique). PINs: 6 random digits from `crypto/rand`, only inside a handover answer, never in logs, lists or the live channel.
- [ ] Bank orders pay themselves after `autoPaySeconds` (default 8). Cash orders wait for "Đã thu".
- [ ] Tests: every answer of every route validates against the schemas in `shared-contracts/schemas/` (load the files from the repo); a full cash flow (iPad creates, staff confirms, iPad gets the `order` event with the ticket); a bank flow (pays itself); reset reaches only the chosen iPad; PINs never appear outside handovers.

**Commit:** "Fake payment service for local end-to-end runs".

## Phase 7. Pages take their key from a link, and the end-to-end test

- [ ] Ticket page (`web/customer-portal/pos/src/storage.ts` and its startup in `src/main.tsx`): at start, if the address has `key=` matching `^ccd_[A-Za-z0-9_-]{43}$`, save it to `pos.deviceKey`, then remove `key` from the address with `history.replaceState` before anything else runs. An invalid value is removed and ignored. Never log it. Unit tests.
- [ ] Staff board: the same in `web/staff-portal/`, storage key `staff.deviceKey`. Unit tests.
- [ ] Both pages still pass `npm run check` and their own browser tests (`npm run e2e`).
- [ ] `scripts/dev-up.sh`: build both pages with `VITE_POS_API=/api/payment/pos` and `VITE_STAFF_API=/api/payment/staff` into `api-gateway/dist/pos` and `api-gateway/dist/staff`; build both Go programs; make a throw-away device file under `api-gateway/dist/` with one `pos-ipad` and one `staff-pc` key; start fake payment and the gateway (port 8080, CORS allow-list empty); print the two links; stop both on Ctrl+C.
- [ ] `e2e/flow.spec.ts` (Playwright, Chromium; ticket page at iPad landscape size, staff board at 2560×1440, two pages in one test): starts the same setup as the script (a `globalSetup` that reuses the script's steps), then:
  1. opening a link with `key=` removes the key from the address bar;
  2. cash flow: buy a package on the ticket page with cash; the order appears in "Cần xử lý" on the staff board; press "Đã thu" and confirm; the ticket page moves to the ticket screen;
  3. bank flow: buy with bank; the ticket page moves to the ticket screen by itself; the staff board shows the order as "Đã trả";
  4. "Đưa iPad về màn chờ" on the staff board sends the ticket page back to the idle screen;
  5. a revoked key: the ticket page shows its not-authorized screen.
- [ ] `api-gateway/e2e` has `npm run e2e`.

**Check:** Go checks, `npm run check` in both page folders, both pages' `npm run e2e`, and `npm run e2e` in `api-gateway/e2e`.

**Commit:** "Pages take their device key from a link; end-to-end flow through the gateway".

## Phase 8. Docker, README, handover

- [ ] `Dockerfile`: multi-stage, build with the Go 1.27 image, run on a minimal image as a non-root user; only the gateway binary (not fake payment); config and device file mounted from outside.
- [ ] `README.md` (Vietnamese) and `README.en.md` (English), matching: what the gateway does, try it (`scripts/dev-up.sh`, the two links), commands for keys, config fields, limits, errors, link to the contract and to the plan, versions used.
- [ ] Handover report in English in your final message, using the template below.

**Final check:** every check from phase 7 passes on a clean clone.

**Commit:** "Gateway Dockerfile, README and handover".

---

## Definition of done

- [ ] Every box in phases 0 to 8 is ticked.
- [ ] All Go checks, both pages' checks and browser tests, and the end-to-end test pass.
- [ ] No key, key hash or PIN in the repo, logs or test snapshots.
- [ ] The gateway contract is in `shared-contracts`, both languages.
- [ ] No folder touched outside rule 3.

## Handover report template

```
Branch: api-gateway, last commit <hash>
Phases done: 0–8 (or which phase you stopped after)

Checks
- gofmt / go vet / go test -race: <result, number of tests>
- ticket page: npm run check <result>, npm run e2e <passed/failed/skipped per project>
- staff board: npm run check <result>, npm run e2e <passed/failed/skipped per project>
- api-gateway/e2e: <passed/failed>
- docker build: <result or "Docker not installed">

What differs from the plan, and why
- ...

Questions for the PO
- ...
```
