# Steps: Staff board, part 2 (cash reconciliation by shift, add-on orders from booths)

This file is for the coding agent. Work through the phases in order; tick every box of a phase before moving to the next.

- Plan (what and why): [`06-bang-nhan-vien-phan-2.en.md`](06-bang-nhan-vien-phan-2.en.md). This file only says how. If the two files disagree, follow the plan and note the difference in the report.
- Vietnamese version: [`06-bang-nhan-vien-phan-2-implement.md`](06-bang-nhan-vien-phan-2-implement.md) and [`06-bang-nhan-vien-phan-2.md`](06-bang-nhan-vien-phan-2.md). The two versions match section by section; whenever one changes, change the other in the same commit.
- Source of every decision: `docs/cumulus-plan-context-global.docx`.
- Code to build on: staff board part 1 `web/staff-portal/`, the fake payment server `api-gateway/devtools/fakepay/`, the gateway `api-gateway/`, the contracts `shared-contracts/api/staff.en.md` and `shared-contracts/schemas/staff.schema.json`.

---

## Rules for the agent

1. **Do not invent features.** Only build what the plan says. Where the plan says nothing, pick the simplest option and write it down as a question in the report.
2. **Do not change anything marked "Decided".** The 10,000 VND threshold, the opening count, both recipients and the add-on prices are decided; they live in settings or `addons.json`, never hard-coded in logic.
3. **Do not edit** anything in `docs/` or any `.docx` file. Folders you may edit: `shared-contracts/`, `api-gateway/`, `web/staff-portal/`.
4. **Git**: work on branch `staff-board-part2`, created from `origin/main`. Do not push to `main`. Work only inside the repo folder; do not create repos, worktrees or copies anywhere else.
5. **Every phase must pass its checks**: in `api-gateway/`: `gofmt -l .` prints nothing, `go vet ./...`, `go test -race -count=1 ./...`; in `web/staff-portal/`: `npm run check`, and from phase 4 `npm run e2e`; from phase 5 also `npm run e2e` in `api-gateway/e2e`.
6. **Do not skip, retry or loosen tests** to make them pass. Part 1 tests keep passing; change a part 1 test only when part 2 changes that behavior on purpose (for example cash confirm now needs an open shift), and say which ones in the report.
7. **Language**: code, comments, names, test names, commit messages and the report are in English. Contract docs and READMEs have two versions: the base name is Vietnamese, the `.en.md` file is English, matching section by section.
8. **Pages**: no emoji, no icons; keep the look and text sizes of staff board part 1.
9. **Money**: whole VND integers only, never floats.

## Tools

- Go from `api-gateway/go.mod` (1.27.0). Node 22.17 or newer. Install them first if the machine lacks them.
- `npm ci` in `web/staff-portal`, `web/customer-portal/pos` and `api-gateway/e2e`.
- Test browsers: `npx playwright install --with-deps chromium webkit`.

## Folder tree when done

```text
shared-contracts/
  data/addons.json                      add-on price list (new)
  schemas/addon.schema.json             price list schema (new)
  schemas/staff.schema.json             + Shift, CashEntry, ShiftCloseResult, DiscrepancyAlert, AddonOrder
  schemas/booth.schema.json             booth requests and replies (new)
  api/staff.md, staff.en.md, staff.openapi.yaml       + shift, alert, add-on routes
  api/booth.md, booth.en.md, booth.openapi.yaml       (new)
  api/gateway.md, gateway.en.md         booth kind may call /api/payment/booth/
api-gateway/
  config.example.json                   booth allowedPrefixes
  devtools/fakepay/                     shifts, alerts, add-ons, booth routes, Go tests
  cmd/fake-booth/                       fake booth command (new)
  scripts/dev-up.sh                     also creates a booth key and prints how to run the fake booth
  e2e/                                  part 2 flow
web/staff-portal/
  src/ shift bar, open and close shift dialogs, add-on cards, red banner, today's shifts
  src/api/mock/                         in-browser mock gets shifts and add-ons
  tests/, e2e/                          part 2 tests
```

## Phase 0. Read first

- [ ] Read the plan `06-bang-nhan-vien-phan-2.en.md`.
- [ ] Read `staff.en.md`, `gateway.en.md`, the fake payment server (`store.go`, `store_ops.go`, `server.go`, `sse.go`) and the staff board's `src/api/` to follow the same patterns.

## Phase 1. Contract

- [ ] `addons.json` with items `extra_print` (15000 VND each, max 10 per order) and `digital_upgrade` (10000 VND), and `addon.schema.json`.
- [ ] Add to `staff.schema.json`: `Shift` (id, shop, staff name, opened at, opening amount, closed at, counted amount, note, status), `CashEntry` (time, amount, source: ticket order, manual ticket or add-on, reference id), `ShiftCloseResult` (expected, counted, difference, level `match` | `small` | `alert`, entries, alert), `DiscrepancyAlert` (id, shift, shop, type `close` | `handover`, expected, counted, difference, note, recipients, created at), `AddonOrder` (id, booth number, items, total, payment way `cash` | `qr`, status `awaiting_cash` | `awaiting_payment` | `paid` | `cancelled`, cancel reason, print state, digital unlocked, created at, paid at).
- [ ] Write the new staff routes in section 6 of the plan into `staff.md`, `staff.en.md`, `staff.openapi.yaml`, with error codes `shift_already_open`, `no_open_shift`, and 409 for orders no longer awaiting collection. State that `confirm-cash` and `POST tickets` now return 409 `no_open_shift`. Add `shift`, `addon`, `alert` to the live channel events.
- [ ] Write `booth.schema.json`, `booth.md`, `booth.en.md`, `booth.openapi.yaml` with the three routes in the plan. The booth number comes from the device key, never from the body; an unknown booth device gets 403 `unknown_booth`.
- [ ] `gateway.md`, `gateway.en.md`: the booth kind may call `/api/payment/booth/`.

## Phase 2. Fake payment server

- [ ] Settings with the threshold (10000), recipients (area manager and shop owner, sample names), code-paid add-on delay, booth device map; read `addons.json` for prices.
- [ ] Shifts as in section 4 of the plan: one open shift per shop; open with name and opening amount; compare with the previous closing count (difference between shifts); cash entries counted when the cash is confirmed (ticket order, manual ticket, cash add-on); 409 `no_open_shift`; close with expected, difference and level; a closed shift cannot be edited.
- [ ] Reports: level `alert` when |difference| ≥ threshold; write to a fake outbox (stored, logged, readable via `GET alerts?day`), with both recipients.
- [ ] Add-ons as in section 5 of the plan: booth routes; prices from the server; cash goes to awaiting collection; code is paid after the delay using the store's clock; confirm-cash and cancel (reason required); once paid set print state "waiting to print" and digital unlocked; a booth only sees its own orders.
- [ ] Live channel sends `shift`, `addon`, `alert`.
- [ ] Go tests as in section 9 of the plan, driven by the injected clock (`SetNowFunc`), no real-time waits: edges 9,999 VND small, 10,000 and −10,000 VND alert, 0 match.

## Phase 3. Gateway and fake booth

- [ ] `config.example.json`: `booth` gets `allowedPrefixes: ["/api/payment/booth/"]`.
- [ ] The gateway already forwards `X-Device-Id` and `X-Device-Kind`. The fake server turns a booth's device id into a booth number with a map in its settings; an unknown booth device gets 403 `unknown_booth`. `dev-up.sh` writes that map for the booth key it creates.
- [ ] Gateway Go tests: a booth key calling staff or iPad routes gets 403, a staff or iPad key calling booth routes gets 403.
- [ ] `cmd/fake-booth`: a command that reads the gateway address and a booth key from flags or environment variables and creates an add-on order, for example `fake-booth -prints 1 -pay cash`, then prints the order. Never print the key.
- [ ] `dev-up.sh` also creates a booth key named "Booth 1" and prints the ready-to-run fake booth command, with the key only in an environment variable line, not in the logs.

## Phase 4. Staff board

- [ ] Screens in section 7 of the plan: shift bar, open shift dialog, close shift dialog with the list of cash entries, add-on cards in "Needs action", add-on section in the orders table, red banner for reports, "Today's shifts" section.
- [ ] With no shift open, the cash buttons show "Open a shift before collecting cash" instead of calling the server.
- [ ] Money input with number keypad and Vietnamese format; reminder color for add-on cards after the minutes in `config.ts`.
- [ ] In-browser mock: shifts, add-ons, reports, with mock panel buttons to create a cash add-on and a code add-on.
- [ ] Unit tests for the math and formatting; browser tests for opening a shift, collecting cash, add-on orders, closing matched, small difference, reported difference with the red banner.

## Phase 5. End-to-end flow

- [ ] Extend the gateway e2e: open a shift on the board, the fake booth with a booth key creates a cash add-on through the gateway, the card shows, tap "Collected", buy a cash ticket on the ticket page and tap "Collected", close the shift with a count 20,000 VND off, the red banner shows and the report lists both recipients.
- [ ] Waiting checks only (`await expect(...)`), no checks right after navigation.

## Phase 6. README and report

- [ ] Update the READMEs (vi and en) of `web/staff-portal` and `api-gateway`: shifts, add-ons, fake booth command, settings for the threshold and recipients.
- [ ] Delete branches `gateway-e2e-url` and `gateway-e2e-url-gw` on GitHub, each only if `git merge-base --is-ancestor origin/<branch> origin/main` passes.
- [ ] Push branch `staff-board-part2` and wait until the GitHub Actions run for the last code commit is green.
- [ ] Write the report file by **running** the block below (do not type the report by hand), add the short "## What I changed" section, and push it as the last commit, containing only that file.

## Phase 7. Hand-sold tickets by transfer, and print cards (added on 26/12)

Section 12 of the plan says what and why. Done on branch `staff-print`:

- [x] Contract: `method` and `repeatCode` in `POST /tickets`, the answer `{ order, handover }`, bank details in `StaffOrder.bank`, `POST /repeat-offers`, in `staff.md`, `staff.en.md`, the OpenAPI file and the schema.
- [x] Payment service and fake payment server in Go, checked by the same contract test. Money rules on real PostgreSQL: right and wrong amount, late, twice, two providers reporting the same money, cancel and then money.
- [x] Staff board: cash or transfer, the QR window, the ticket code by itself, open again or cancel, the old ticket code.
- [x] Print cards from section 4 of `print.en.md`, with `VITE_PRINT_API`, mock printers for every state (`?print=`), unit and browser tests.
- [ ] Build the board with the print address and allow it in the gateway, once `print-worker` is merged.
- [ ] Try both on the shop's computer: a real transfer with payOS and SePay, a real printer.

## Definition of done

- Go checks, the staff board's `npm run check` and `npm run e2e`, and the gateway e2e pass, on your machine and on GitHub Actions.
- The ticket page's, upload page's and download page's checks still pass on GitHub Actions.
- Nothing in `docs/` touched, nothing pushed to `main`.

## Handover report template

Run the block below from the repo root. It writes the raw output of the checks and the tested commit hash into the report file. Add a short "## What I changed" section at the end of the file, commit that file alone, and push branch `staff-board-part2`. In chat write only the tested commit hash and the report commit hash.

```bash
R=agent-reports/2026-12-20-staff-board-part2.md
mkdir -p agent-reports
run() { echo; echo "\$ $1"; (bash -c "$1") 2>&1; echo "[exit code $?]"; }
{
  echo "# Staff board part 2"; echo; echo "Tested commit: $(git rev-parse HEAD)"; echo; echo '~~~text'
  run 'go version; node --version'
  run 'cd api-gateway && gofmt -l . && go vet ./... && go test -race -count=1 ./...'
  run 'cd web/staff-portal && npm ci && npm run check'
  run 'cd web/staff-portal && npm run e2e'
  run 'cd web/customer-portal/pos && npm ci'
  run 'cd api-gateway/e2e && npm ci && npm run e2e'
  run 'git ls-remote --heads origin'
  run 'gh run list --branch staff-board-part2 --limit 3'
  run 'git status --short'
  echo '~~~'
} > "$R"
```
