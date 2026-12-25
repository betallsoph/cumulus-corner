# Steps: Connecting payOS and SePay

This file records the steps for connecting the two payment providers to the `payment` service. Claude wrote the code on 25/12, so the boxes below are ticked; they stay here so whoever continues knows what was done, in which order, and how it is checked.

- Plan (what and why): [`11-noi-payos-sepay.en.md`](11-noi-payos-sepay.en.md). If the two files disagree, follow the plan.
- Vietnamese version: [`11-noi-payos-sepay-implement.md`](11-noi-payos-sepay-implement.md) and [`11-noi-payos-sepay.md`](11-noi-payos-sepay.md). The two versions match section by section; whenever one changes, change the other in the same commit.
- How to run it, settings, where the code is: `services/core-services/payment/README.en.md`.

---

## Rules for an agent who continues

The seven rules in [`07-thanh-toan-that-implement.en.md`](07-thanh-toan-that-implement.en.md) still apply, plus:

1. Read the latest payOS and SePay documents before changing their part, and write the date in the file under `src/providers/`.
2. Never call the outside world while a database write is open.
3. Never log the providers' answers, the keys or the raw reports.
4. Tests never call the real payOS or SePay.

## Stage 1. Data

- [x] `migrations/0002_providers.sql`: the table `payment_requests` (which QR code belongs to which order); new columns on `bank_transfers` for the channel, the account number, the bank's number and "same money as which report".
- [x] Tried on data left by the previous version.

## Stage 2. Each provider

- [x] `src/providers/provider.ts`: each provider can make a code, read a report, answer it, and be asked.
- [x] `src/providers/payos.ts`, `src/providers/sepay.ts`, shared pieces in `read.ts`.
- [x] `src/providers/from-env.ts`: reads the keys from the environment and stops when some are missing.

## Stage 3. Into the orders

- [x] `src/qr.ts`: tries the providers in turn, lets a failed one rest, remembers which code belongs to which order.
- [x] `src/orders.ts`, `src/addons.ts`: get the code first, then write the order.
- [x] `src/bank.ts`: finds the order by its number, recognizes two reports of the same money.
- [x] `src/ask.ts`: asks the providers.

## Stage 4. Tests

- [x] `test/fake-providers.ts`: a fake payOS and a fake SePay. `test/providers.test.ts`: the tests in section 10 of the plan.
- [x] README, `.env.example`, `settings.example.json`.

## Checks

```bash
cd services/core-services/payment && TEST_DATABASE_URL=... npm run check
cd api-gateway/e2e && DATABASE_URL=... npm run e2e:real
```

## Left before taking real money

- [ ] The PO opens the payOS and SePay accounts and puts the keys on the server.
- [ ] The cloud gateway: takes reports, stores them, answers each provider with the text it wants, then pushes them to the shop's port 7002. It must keep the raw report and the `X-SePay-Signature` and `X-SePay-Timestamp` headers, because the shop checks the signature again.
- [ ] Register the report address with both providers.
- [ ] Try SePay in its test mode, then both providers with real money in small amounts. Go through the list in section 11 of the plan.
