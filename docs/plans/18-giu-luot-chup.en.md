# Plan: Keep a visit while the customers pay outside and come back

This file plans how a visit in the middle is put away so the customers can pay for more photos at the counter, come back into the booth and go on. The steps are in the file next to it: [`18-giu-luot-chup-implement.en.md`](18-giu-luot-chup-implement.en.md).

Vietnamese version: [`18-giu-luot-chup.md`](18-giu-luot-chup.md) and [`18-giu-luot-chup-implement.md`](18-giu-luot-chup-implement.md). The two versions match section by section; a change to one goes into the other in the same commit.

- Root of every decision: `docs/cumulus-plan-context-global.docx`, section 7.4; contract [`shared-contracts/api/booth.en.md`](../../shared-contracts/api/booth.en.md); booth app in [plan 08](08-app-buong-chup.en.md).
- Status: sections 3 to 6 (one booth) are being built since 27/12. Section 7 (two booths) is only a **design waiting for the PO**, nothing of it is built.

**How to read this file**

- **Decided**: the PO decided it, and it is in the docx. An agent must not change it.
- **Proposal**: suggested by Claude, not decided by the PO. All numbers are in one place, so they are easy to change.
- Where this file says nothing, an agent does not invent a feature. It becomes a question in the report.

---

## 1. Why this is needed

Shooting again costs extra money, and money is taken at the counter. Customers who wait for their payment inside the booth keep it from the next ones. So they go outside, the booth takes other customers, and the visit in the middle has to rest somewhere until they are back.

## 2. What is decided

- **Decided** (PO, 27/12): customers who want to shoot again go outside to pay, then come back into the booth at exactly that step.
- **Decided** (PO, 27/12): when others are in the booth, they wait until those are done.
- **Decided** (PO, 27/12): extras are chosen in the booth, with their prices, and paid at the counter. Only when staff confirm the money are they printed or the digital photos opened.
- **Decided** (PO, 25/12): 1 more shot for 15,000đ or 3 for 20,000đ, once per visit, before printing.
- **Direction named by the PO** (27/12): with two booths later, the customers may go on in either of them, which needs a system that keeps the state of customers who shoot again. How it could work is in section 7, waiting for the PO.

## 3. What the customers do (one booth)

1. At the choosing step they press "Shoot more", pick 1 or 3 shots, see the price and press "Confirm".
2. The order shows up on the staff board. The booth puts the visit away and asks them to pay at the counter and then enter their **old ticket code** again. This text stays for at most 30 seconds, or until somebody presses the button.
3. The booth is back at the ticket code, and others can come in at once.
4. They pay in cash or by QR code at the counter.
5. Once the booth is free they come in and enter the old code. The app opens the same visit and goes straight to the shooting step, for exactly the shots they bought. The frame, scene, smooth skin, character, photos and chosen photos are all still there.
6. After the last shot the app is back at the choosing step. They choose from old and new photos and print as usual.

The clock of the choosing step stands still all the time they are outside.

## 4. Hard cases

The rows below are **proposals**.

| Case | What happens |
|---|---|
| They enter the code before paying | The booth asks them to pay at the counter first. It does not count as a wrong code |
| They change their mind | Staff cancel the order. With the old code they are back at the choosing step, choose and print, and lose nothing |
| They do not come back | After 45 minutes the booth fills the sheet by itself and prints it, so the sheet they paid for is not lost. Others who are in the booth see nothing of it. A ticket code also lasts 45 minutes |
| They paid, but come back after more than 45 minutes | The booth asks them to call staff. Their sheet is printed already, so this is the question "late money for more shots" of plan 08: pay it back or turn it into something else, not decided by the PO |
| They come back while new customers wait | Whoever comes back goes first. Staff call them, the machine keeps no queue |
| The booth goes down while they are outside | The visit is a file next to its photos, so it is still there afterwards |
| The booth breaks for good while they are outside | Staff press "Mở lại mã vé" as before, and they shoot from the start in another booth |
| The network fails when they press "Confirm" | Without an order they stay at the choosing step and can press again |
| The shop has two booths and they go into the wrong one | The booth sends them to the one they were in, until section 7 is built |

## 5. The server

- A session keeps its ticket code until the end of the day and knows since when the customers are away. Placing an order for more shots starts it.
- The booth sends the code to `POST /tickets/redeem` as always. For a session whose customers are away the server gives back the same session, with `resume.reshootShots`: the number of shots they paid for, or 0 when the order was cancelled.
- Not paid yet: 409 `reshoot_not_paid`. Wrong booth: 409 `other_booth`. Neither counts as a wrong code.
- Once they are back the code is used up, except for 2 minutes in which it can be sent again after a dropped connection, like a new code.
- A code that is kept is not given to another ticket, so nobody opens somebody else's visit.
- When the ticket is opened again for another booth, the old session ends and its code with it.

## 6. The booth app

- The visit is put away as `away.json` in the folder of its photos. Only when this file is written does the screen go back to the start.
- When the customers are back the app reads the photos from disk and goes on the same way as after a visit that was cut off. `away.json` is deleted only once the running visit is on disk.
- Nobody waits for money inside the booth any more, so asking about the order and stopping the clock for the money are gone.
- The sheet of a visit nobody comes back to is made in the background and shown on no screen.

## 7. Two booths: going on in either of them (waiting for the PO)

All of this section is a **proposal**.

**The idea.** The visit lives on the shop server, and a booth only borrows it. When the customers go outside, the booth sends the visit to the server. Whichever booth gets the code fetches it and goes on.

**What is kept.** A small file with the choices (frame, scene, chosen photos, clock), the original photos, the photos with their scene, and the small pictures of the fast film. The shop's photo service takes these, because it already knows how to receive photos. The payment service keeps only one line: where this session is, and which booth has borrowed it.

**One booth at a time.** The booth that gets the code first borrows the visit. The old booth sees that and drops its copy.

**Both booths must be alike.** The same app version, the same frames and scenes. A booth that lacks something the visit needs, or has an older app, sends the customers to the one they were in.

**The server cannot be reached.** The visit is still in the old booth, and the customers go back there as in section 3. So the way for one booth is not thrown away, it becomes the fallback.

**Two stages.**

1. Send the visit to the server when the customers go out to pay. That is enough for shooting again.
2. Send it after every photo. Then a booth that breaks in the middle no longer means shooting from the start, as "Mở lại mã vé" does now: the customers go on in the other booth.

**When.** The shop opens with one booth, and section 3 is enough for it. This section is built before the second booth runs, and it needs two real machines to measure how many seconds the photos take to travel.

## 8. Numbers

| Number | Now | Where it is |
|---|---|---|
| Text that sends them to the counter | at most 30 seconds | `AwayNotice.seconds` |
| Waiting for them to come back | 45 minutes | `AwayVisit.longest` |
| Sending the code again after coming back | 2 minutes | `times.redeemResendSeconds` of the payment service |

## 9. Questions for the PO

1. When they do not come back: print after 45 minutes, or wait longer?
2. May customers who come back go in before new ones?
3. Section 7: is this the right direction, and only stage 1 or both?
