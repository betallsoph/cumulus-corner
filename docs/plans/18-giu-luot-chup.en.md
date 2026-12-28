# Plan: More photos paid at the counter, and visits kept on the shop's server

This file covers two things. First: customers who want more photos take them at once, and the machine prints once they paid at the counter. Second: visits are kept on the shop's server, so that later any booth can go on with them. The steps are in the file next to it: [`18-giu-luot-chup-implement.en.md`](18-giu-luot-chup-implement.en.md).

Vietnamese version: [`18-giu-luot-chup.md`](18-giu-luot-chup.md) and [`18-giu-luot-chup-implement.md`](18-giu-luot-chup-implement.md). The two versions match section by section; a change to one goes into the other in the same commit.

- Root of every decision: `docs/cumulus-plan-context-global.docx`, section 7.4; contract [`shared-contracts/api/booth.en.md`](../../shared-contracts/api/booth.en.md); booth app in [plan 08](08-app-buong-chup.en.md).
- Status: sections 3 to 6 were built on 28/12. Section 7 (two booths) is not built; that visits are kept on the shop's server is decided, how it works is still a proposal.
- The way of 27/12 (pay at the counter first, then enter the old ticket code again to go on) is dropped, and its code is gone.

**How to read this file**

- **Decided**: the PO decided it, and it is in the docx. An agent must not change it.
- **Proposal**: suggested by Claude, not decided by the PO. All numbers are in one place, so they are easy to change.
- Where this file says nothing, an agent does not invent a feature. It becomes a question in the report.

---

## 1. Why this is needed

More photos cost extra money, and money is taken at the counter. Customers who wait for their payment inside the booth keep it from the next ones, and leaving and coming back is a bother. So they shoot at once and go to the counter when the visit is over. What waits is the sheet: it is not printed before it is paid.

## 2. What is decided

- **Decided** (PO, 28/12): pressing for more photos shoots at once in the booth, but to get them printed the customers pay at the counter. This replaces the way of 27/12.
- **Decided** (PO, 28/12): customers' visits are kept on the shop's server (the M6), not sent to the cloud.
- **Decided** (PO, 27/12): extras are chosen in the booth, with their prices, and paid at the counter. Only when staff confirm the money are they printed or the digital photos opened.
- **Decided** (PO, 25/12): 1 more shot for 15,000đ or 3 for 20,000đ, once per visit, before printing.
- **Decided** (PO, 25/12): shooting everything again means a new ticket with 20% off. It does not go this way.
- **Asked for by the PO** (28/12): customers who took more photos and then decide not to pay must not get a sheet with photos missing.
- **Direction named by the PO** (27/12): with two booths later, the customers may go on in either of them.

## 3. What the customers do

1. At the choosing step they press "Shoot more", pick 1 or 3 shots and see the price. The panel says that they pay at the counter afterwards, and that the machine prints once it is paid.
2. They press "Shoot now". The machine counts down and takes exactly that many shots, with the same frame and scene, and returns to the choosing step by itself.
3. They choose from old and new photos and press print. The machine makes **two sheets**, both without an empty place: one as they chose it, and one with only the photos of the first round.
4. The extras step reminds them of the extra photos. Whatever else they buy is on **one bill** with them.
5. The last screen shows what to pay at the counter and says that the machine prints once it is paid. The booth takes the next customers at once.
6. At the counter staff take cash or show a QR code. When the money is in, the sheet the customers chose is printed. When they change their mind staff press "Cancel", and the sheet with only the old photos is printed, because that package is paid.

## 4. Hard cases

The first row is what the PO asked for; the others are **proposals**.

| Case | What happens |
|---|---|
| They change their mind and do not pay | The sheet with only the photos of the first round is printed. It has no empty place |
| They do not pay, and nobody presses "Cancel" | After 12 hours the machine takes it as cancelled and prints the old photos |
| What happens to the extra photos when nobody pays | They are set aside on the booth's Mac and are not among the digital files. Once paid, all are there |
| They buy extras while the bill for the photos waits | A new order has both, and the old one is cancelled by itself. They pay once |
| They drop the extra photos but still want extra prints | Not possible yet: an order is paid or cancelled as a whole. Question 2 in section 9 |
| They leave before any extra photo was taken | They owe nothing, and the sheet is printed as usual |
| The booth goes down, and they leave before pressing print | The machine prints the photos of the first round by itself and charges nothing for more |
| The booth goes down while the sheet waits for money | Both sheets and the order are on disk, and the machine keeps asking after the restart |
| The network fails while the order is placed | The machine places it again until it works. When the server says it is paid already, the sheet is printed |

## 5. The server

- An order from the booth (`POST {API}/addons`) can hold one item for more shots together with extra prints and digital files.
- A new order of the same session replaces every unpaid order of that session. So there is only one card at the counter.
- When the session has paid for more shots already, another order gets 409 `invalid_state`. The booth takes this as "the money is in".
- The card on the staff board says that this order holds photos that are not printed yet. "Cancel" asks again and says that the sheet will be printed without the extra photos.

## 6. The booth app

- When the customers press print, the app makes the main sheet and the spare sheet, writes both to disk, and only then writes down the job that waits for money. Nothing is sent to the printer yet.
- With the money in, the main sheet is printed. When the order is cancelled the spare sheet takes the place of the main one, the extra photos move to the folder `aside`, and it is printed.
- The print job has its id from the start, so an app that goes down in the middle and does this again does not print twice.
- The digital files of the visit wait together with the sheet, because only the money decides which photos the customers get.
- The clock of the choosing step stands still while the extra photos are taken, for at most 2 minutes.

## 7. Two booths: going on in either of them

**Decided**: visits are kept on the shop's server, not on the cloud. It works without internet. The rest of this section is a **proposal**.

**When it helps.** A booth breaks or goes down in the middle of a visit and does not come back: the customers go to the other booth, enter the ticket code and go on after the last photo. Today staff have to press "Mở lại mã vé", and the customers shoot from the start. More photos do not need this section any more, because nobody has to leave and come back.

**The idea.** The visit lives on the shop's server, and a booth only borrows it. After every photo and every choice the booth sends it there, in the background, and the customers do not wait for it.

**What is kept.** A small file with the choices (frame, scene, chosen photos, clock), the original photos, the photos with their scene, and the small pictures of the fast film. The shop's photo service takes these, because it already knows how to receive photos. The payment service keeps only one line: which booth has borrowed this session.

**One booth at a time.** The booth that gets the code last borrows the visit. When the old booth is back it asks the server, sees that, and drops its copy, so nothing is printed twice.

**Both booths must be alike.** The same app version, the same frames and scenes. A booth that lacks something the visit needs, or has an older app, tells the staff.

**The server cannot be reached.** The booth goes on as usual with its own copy, and sends what is missing once the connection is back. If the booth breaks meanwhile, only "Mở lại mã vé" is left, as today.

**When.** Before the second booth runs. It needs two real machines to measure how many seconds sending and fetching take.

## 8. Numbers

| Number | Now | Where it is |
|---|---|---|
| An order nobody pays counts as cancelled | 12 hours | `Sender.longestOrder` |
| The clock stands still while extra photos are taken | at most 2 minutes | `StepClock` |
| Prices and shots | 1 shot 15,000đ, 3 shots 20,000đ | `shared-contracts/data/addons.json` |

## 9. Questions for the PO

1. When the customers do not pay, may the extra photos be among the digital files? Now they are not.
2. They drop the extra photos but still want extra prints: should staff be able to remove single items? Now the whole order has to be cancelled.
3. Section 7: is sending to the server after every photo the right way?
