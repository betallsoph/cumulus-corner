# Steps: Real payment, part 1

This file records the steps for building the `payment` service. Claude wrote the code on 22/12, so the boxes below are ticked; they stay here so whoever continues knows what was done, in which order, and how it is checked.

- Plan (what and why): [`07-thanh-toan-that.en.md`](07-thanh-toan-that.en.md). If the two files disagree, follow the plan.
- Vietnamese version: [`07-thanh-toan-that-implement.md`](07-thanh-toan-that-implement.md) and [`07-thanh-toan-that.md`](07-thanh-toan-that.md). The two versions match section by section; whenever one changes, change the other in the same commit.
- How to run it, settings, where the code is: `services/core-services/payment/README.en.md`.

---

## Rules for an agent who continues

1. Only build what the plan says. Where the plan says nothing, pick the simplest option and write it down as a question.
2. Every number lives in settings (`src/settings.ts`) and prices live in `shared-contracts/data/`. Nothing is hard-coded.
3. Money is whole VND integers. A change to money, order status and ticket is one write (`tx` in `src/db.ts`).
4. The 6-digit ticket code and the full Zalo number never go into logs or to the staff board.
5. A SQL file in `migrations/` that is on `main` is never edited, only followed by a new one. The service refuses to start if an old file changed.
6. Tests use the fake clock and never wait for real time. Do not skip, retry or loosen a test to make it pass.
7. When the answer of a route changes, change the contract (vi, en, OpenAPI), the fake server and the real service on the same branch. `contract.test.ts` runs against both to catch a difference.

## Phase 1. Contract

- [x] `booth`: trade a ticket code for a photo session, errors 404 `ticket_not_usable` and 429 `too_many_attempts` with `Retry-After`.
- [x] `staff`: list of payments without an order, closing one, locked booths, tickets already used.
- [x] The example order code in `pos` is now `DL1-417`.

## Phase 2. Service skeleton

- [x] Node.js 22.18 running TypeScript directly, Fastify, `pg`, PostgreSQL 16.
- [x] Numbered SQL files that run at start, with a checksum that notices an edited old file.
- [x] Settings from JSON; a misspelled key stops the service.
- [x] Two network ports: 7001 for the API gateway, 7002 for bank reports.

## Phase 3. Orders, incoming money, tickets

- [x] Ticket orders with the same statuses as the fake server; the price is copied into the order.
- [x] Money matched as in the table in section 4 of the plan; one transaction id is stored once.
- [x] A fake bank that signs reports like a real one, with the command `npm run fake-bank`.
- [x] 6-digit codes, used once, resend within 2 minutes, booth lock after 5 wrong codes, codes erased when done.

## Phase 4. Shifts, add-ons, backup

- [x] Shifts, drawer, difference reports and add-on orders as in staff board part 2.
- [x] Live channels for the iPad and the staff board.
- [x] A backup copy after each shift closes, kept for 14 days.

## Phase 5. Staff board and fake server

- [x] Cards for payments without an order and for locked booths, a "Vào chụp" row in the order details.
- [x] The fake server and the fake booth can redeem ticket codes (`fake-booth -redeem`).
- [x] Four older bugs that showed up in the real run are fixed: dialogs at the bottom of the page, the order table squeezed away when an order is open, waiting minutes that never moved, and a card lost when an event arrived while the board was reloading.

## Phase 6. Run the whole shop, checks on GitHub

- [x] `PAYMENT=real ./api-gateway/scripts/dev-up.sh` starts the whole shop with the real service.
- [x] The end-to-end test through the gateway runs against both servers; the real one also gets a power cut in the middle of a shift.
- [x] GitHub runs the suite on a real PostgreSQL and the contract test against the fake server.

## Checks

```bash
cd services/core-services/payment && TEST_DATABASE_URL=... npm run check
cd api-gateway && go vet ./... && go test -race -count=1 ./...
cd web/staff-portal && npm run check && npm run e2e
cd api-gateway/e2e && npm run e2e && DATABASE_URL=... npm run e2e:real
```

## Left to do before it runs in the shop

- [ ] Try it on a Mac with Docker Desktop or OrbStack (while writing it only ran on Linux with an installed PostgreSQL; `compose.yaml` only had its syntax checked).
- [x] Write the payOS and SePay connection and try it against fakes: [`11-noi-payos-sepay-implement.en.md`](11-noi-payos-sepay-implement.en.md).
- [ ] Try payOS and SePay with real accounts. payOS lets a person sign up with an ID card, no business license needed yet (docx 8.2). The PO decides on the receiving account.
- [x] Package it for the shop server: start again by itself after a power cut, backups on another disk: [`15-cai-tiem-len-mot-may.en.md`](15-cai-tiem-len-mot-may.en.md). Not installed on the real Mac yet.
- [ ] First week with customers: compare the bank statement with the board at the end of every day.
