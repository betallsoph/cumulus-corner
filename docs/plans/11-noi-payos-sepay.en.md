# Plan: Connecting payOS and SePay to the payment service

This file is the plan for connecting the two real payment providers to the `payment` service (`services/core-services/payment/`). It continues plan 07. The steps are in [`11-noi-payos-sepay-implement.en.md`](11-noi-payos-sepay-implement.en.md).

Vietnamese version: [`11-noi-payos-sepay.md`](11-noi-payos-sepay.md). The two versions match section by section; whenever one changes, change the other in the same commit.

- Source of every decision: `docs/cumulus-plan-context-global.docx`, sections 8.1 to 8.5.
- Status: written on 25/12, the code passes every test against a fake payOS and a fake SePay. **Not tried with real accounts yet**, because the PO has not opened them.

**How to read this file**

- **Decided**: the PO decided it and it is in the docx. An agent must not change it.
- **Proposed**: Claude suggests it, the PO has not decided. Every number lives in settings so it changes in one place.

---

## 1. What this part does

Before this part, the service only knew a fake bank. Now it does four more things:

1. Asks payOS for a QR code for each order. When payOS cannot make one, it switches to SePay's QR code by itself, and the customer does nothing.
2. Takes money reports from both providers and checks each one's signature.
3. When both report the same money, it counts once.
4. When no report comes for a while, it asks the providers itself, in case a report got lost.

## 2. What is decided (from the docx)

- **Decided** (PO, 23/12): payOS is the main provider, SePay the fallback.
- **Decided** (PO, 23/12): money reports reach the cloud gateway first; the cloud stores them and pushes them down to the shop. The cloud part is not built yet.
- **Decided** (PO, 22/12): the service is written in Node.js.

## 3. Not in this part, and why

| Not done | Why |
|---|---|
| Trying real accounts | The PO has to open the payOS and SePay accounts and put the keys on the server. payOS has no test environment, so the trial uses real money in small amounts |
| The cloud gateway that takes reports and pushes them to the shop | A part of its own, not planned yet |
| Registering the report address with both providers | Needs the cloud address first |
| Refunds | Whether the providers can help has not been looked into; staff still do it by hand as in plan 07 |

## 4. Making the QR code (proposed details)

- Providers are tried in the order of the `bank.order` setting, by default payOS and then SePay. Only the ones with keys in the environment take part.
- payOS has 4 seconds to answer. When it takes longer, returns an error, or returns another amount, the same tap moves on to SePay. The iPad waits 8 seconds at most, so this fits.
- A provider that just failed rests for 60 seconds, so the next customers do not wait. When all of them are resting, they are tried again anyway, which beats turning a customer away.
- When none of them works, the iPad shows the existing "bank transfer is not working" screen (`payment_offline`) and the customer pays cash.
- SePay has no call for making a code. It only watches the account, so we draw the QR code ourselves with the VietQR standard and the shop's account number. This step therefore cannot fail.
- An order waits for money at the provider whose code it showed. When the customer asks for a new code, money sent to the old one still counts.

Transfer note:

| Provider | Note | Why |
|---|---|---|
| payOS | `DL1417`, add-ons `DL1M012` | payOS allows 9 characters when the account is not linked through them. So `shop.orderCodePrefix` can have 3 characters at most |
| SePay | `DL1-417 Cumulus` | As in plan 07 |

payOS also wants a number of its own for each code, never used twice. It is made from the time in milliseconds and a counter, so it stays unique even after the data is wiped.

## 5. Taking reports and matching money to orders (proposed details)

- payOS: check the HMAC-SHA256 signature over the `data` part. The order is found by the number from section 4, without reading the transfer note. The example report that payOS sends when an address is registered is ignored.
- SePay: check the HMAC-SHA256 signature over the sending time and the raw report. The order is found by the code in the transfer note. Outgoing money is ignored. Old reports are not refused, because they may have waited in the cloud while the shop was offline.
- `{"success": true}` is answered only after the report is stored. SePay wants exactly this text and sends the report again otherwise.
- A report sent again with the same transaction id does not count twice.
- After matching, the old rules apply unchanged: section 4 of plan 07 (right amount, late, duplicate, wrong amount).

## 6. Both providers report the same money (proposed details)

payOS and SePay may watch the same account, and when we ask SePay ourselves, the ids in its list differ from the ids in its reports. Two reports are **the same money** when:

- the receiving account and the amount are the same and they came through different channels, **and**
- the bank's own number is the same, or the order is the same and the payment times are at most 10 minutes apart.

Each report pairs with one report of the other channel. So when a customer really pays twice, the staff board still shows "paid twice".

When the first report does not say which order and the second one does, the order gets the money and the "payment without an order" card on the board closes by itself, with a note.

## 7. Asking the providers (proposed details)

- While an order waits for money, ask every 30 seconds, and one last time 5 minutes after the order is no longer kept.
- payOS: ask about each code. SePay: ask for the list of incoming money since the order was made, one call for all waiting orders.
- SePay's list also holds money that has nothing to do with the photo shop. Anything without an order code in the note is skipped and makes no card on the staff board.
- Money that is found takes the same way as a report, so a report that comes later does not count again.

## 8. Keys and safety

- Keys live only in the server's environment: `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `SEPAY_WEBHOOK_SECRET`, `SEPAY_API_TOKEN`. Never in the repo, the settings file or the log.
- When one key of a set is missing the service refuses to start, so nobody finds out after opening the shop.
- With real keys the fake bank cannot be on.
- With SePay keys and the sample account number the service refuses to start, so customers' money cannot go astray.

## 9. Temporary numbers (all in settings)

| Key | For now |
|---|---|
| `bank.timeoutSeconds` | 4 seconds |
| `bank.restSeconds` | 60 seconds |
| `bank.askSeconds` | 30 seconds |

Two numbers are in the code because no shop has a reason to change them: the 10 minutes in section 6 and the 5 minutes in section 7.

## 10. Tests

A fake payOS and a fake SePay run inside the tests, built from the documents of 25/12. Checked: the sample signature printed in payOS's document; payOS failing in four ways; no provider working; new code, old code; add-on orders; both providers reporting in either order and at the same moment; a customer who really pays twice; a lost report; forged signatures; keys never reaching the log.

The tests of plan 07 are unchanged and still pass.

## 11. To check again with real accounts

The documents do not say these clearly and a fake cannot answer them:

1. Whether payOS and SePay can watch the same bank account. If they can, section 6 is really used; if not, each gets its own account.
2. Whether both write the bank's number and the account number the same way. If not, section 6 relies on the order and the time.
3. How often payOS sends a report again when we do not answer. The documents do not say, so section 7 covers it.
4. Whether each kind of account keeps the transfer note as it was.

## 12. Questions waiting for the PO

1. One bank account for the whole chain, or one per shop? With one shop this can wait; it must be decided before the second one opens.
2. ~~Money that comes after the order is no longer kept: do staff issue the ticket, or is it automatic?~~ Decided on 25/12: automatic.
