# Steps: More photos paid at the counter, and visits kept on the shop's server

This file has the steps for [`18-giu-luot-chup.en.md`](18-giu-luot-chup.en.md). Vietnamese version: [`18-giu-luot-chup-implement.md`](18-giu-luot-chup-implement.md).

## Stage 1: contract and server

- [x] Take the way "pay outside, then enter the ticket code again" out of the contract, the payment service and the fake server.
- [x] One order can hold more shots together with extra prints and digital files; a new order replaces every unpaid order of the session.
- [x] The fake server does the same. The shared test runs on both.

## Stage 2: booth app

- [x] "Shoot now" shoots at once and returns to the choosing step by itself.
- [x] Two sheets are made and kept until the money is settled; paid prints the main sheet, cancelled the spare one.
- [x] The extras step and the last screen remind the customers of what they owe; extras go on the same bill.
- [x] Going down, a lost connection, a lost answer: nothing is printed twice, and no sheet is lost.

## Stage 3: counter

- [x] The card says that this order holds photos that are not printed yet; "Cancel" says which sheet will be printed.

## Stage 4: checks

- [x] The tests of the payment service, the fake server, the staff board and the app are all green on GitHub.
- [ ] A try on a real Mac, from the ticket to the print: one visit that is paid, one that is cancelled.

## Stage 5: two booths

- [ ] The PO looks at section 7 of the plan and answers question 3 in section 9.
- [ ] Built before the second booth runs, and measured on two real machines.
