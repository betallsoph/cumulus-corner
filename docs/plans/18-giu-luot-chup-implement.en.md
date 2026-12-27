# Steps: Keep a visit while the customers pay outside and come back

This file has the steps for [`18-giu-luot-chup.en.md`](18-giu-luot-chup.en.md). Vietnamese version: [`18-giu-luot-chup-implement.md`](18-giu-luot-chup-implement.md).

## Stage 1: contract and server

- [x] `RedeemedTicket` has `resume`, and there are two new errors, `reshoot_not_paid` and `other_booth`.
- [x] Payment service: a session keeps its ticket code, when its customers left and when they were back; a code that is kept is not given out twice.
- [x] The fake server does the same. The shared test runs on both.

## Stage 2: booth app

- [x] "Confirm" puts the visit away, shows how to pay at the counter, and goes back to the ticket code.
- [x] The old ticket code opens the visit again, for exactly the shots that were bought.
- [x] Not paid, wrong booth, no visit to open: each has its own text at the ticket code.
- [x] After 45 minutes the sheet is made and printed in the background.
- [x] A visit that was put away is still there after the Mac went down.

## Stage 3: counter

- [x] The card of an order for more shots on the staff board reminds staff to send the customers back into their booth with the old ticket code.

## Stage 4: checks

- [x] The tests of the payment service, the fake server, the staff board and the app are all green on GitHub.
- [ ] A try on a real Mac: customers A go outside, customers B do a whole visit, customers A come back.

## Stage 5: two booths

- [ ] Waits for the PO to look at section 7 of the plan.
