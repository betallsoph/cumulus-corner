# Plan: Opening and closing checklists on the staff board

This file is the plan for the two checklists on the staff board (`web/staff-portal/`), with the matching work in the payment service, the photo uploader and the fake payment server. The concrete steps are in the companion file: [`16-checklist-mo-dong-cua-implement.en.md`](16-checklist-mo-dong-cua-implement.en.md).

Vietnamese version: [`16-checklist-mo-dong-cua.md`](16-checklist-mo-dong-cua.md) and [`16-checklist-mo-dong-cua-implement.md`](16-checklist-mo-dong-cua-implement.md). The two versions match section by section; whenever one changes, change the other in the same commit.

- Source of every decision: `docs/cumulus-plan-context-global.docx`, sections 11.6 and 13.5; the contracts [`shared-contracts/api/staff.en.md`](../../shared-contracts/api/staff.en.md) section 8.5 and [`shared-contracts/api/media.en.md`](../../shared-contracts/api/media.en.md). Shifts and counting the drawer are in [`06-bang-nhan-vien-phan-2.en.md`](06-bang-nhan-vien-phan-2.en.md), printing in [`13-in-anh.en.md`](13-in-anh.en.md), sending photos in [`14-dua-anh-len-cloud.en.md`](14-dua-anh-len-cloud.en.md).
- Status: the PO decided on the evening of 23/12 that there are two checklists; what is on them is a **proposal** in the docx, and Claude built it that way on 25/12. One whole trial day was run with the fake printer and the fake cloud. It has not run with a real printer, iPad, bank or cloud, and the PO has not tried it on a machine yet.

**How to read this file**

- **Decided**: the PO decided it and it is in the docx. The agent must not change it.
- **Proposal**: Claude suggests it, the PO has not decided. Every provisional number lives in a settings file so the PO can change it in one place.
- Where this file says nothing, the agent does not invent new features. Write it down as a question in the report.

---

## 1. What the two checklists do

In the morning staff open the **opening checklist**: the machine checks the whole system, and staff count the drawer, print a test sheet and take a test shot. About 15 minutes before closing time, the board reminds them of the **closing checklist**: the machine looks for customers, orders, print jobs and photos that are not finished, and staff count the drawer, clean the booths and turn off the lights. When nothing is left to do, a staff member types their name and presses "Done, open" or "Done, close".

What a machine can see, the machine checks, and staff cannot tick it instead. Staff only tick what no machine can see.

## 2. What is decided (from the docx)

- **Decided** (13.5, PO, 23/12): about 15 minutes before closing time, for example 20:45 when closing at 21:00, staff run a checklist, and the shop closes when everything is green.
- **Decided** (13.5, PO, 23/12): in the morning staff run a checklist, and the shop opens when everything is green.
- **Decided** (13.7): no emoji and no icons.

The docx also **proposes** the following, and this version does it that way:

- What is on the two lists; the machine checks what it can, staff only do what no machine can see.
- Ways out, so staff are never stuck: the list turns green when the last customers are out; without a network there is "Leave until the morning"; with one booth broken the shop opens with the others; without internet it still opens and sells for cash.
- Whoever skips an item leaves their name, and the area manager is told.

## 3. Not in this version, and why

These items are not on the lists. A checklist never shows green for something it did not check.

| In the docx | Why not yet |
|---|---|
| New backgrounds arrived, new app version arrived | Nothing receives backgrounds or app versions yet |
| Videos in the cloud | Videos travel in the same visit as the photos, so the photo item already covers them when a booth sends them. There is nothing to check separately yet |
| Yesterday's orders sent to the cloud | There is no way yet that sends copies of orders to the cloud |
| Camera and app of each booth | The booth app does not tell the shop's server how it is doing yet. For now the test shot shows it |
| iPads stop selling near closing time | The ticket page has no button to pause selling. The list only looks whether a customer is in the middle of buying |
| A button for a test sheet, a test shot without a ticket | Not in the booth app and the print service yet. Staff print and shoot by hand, then tick |
| Sending the notice to the manager's phone | The channel is not decided, same as the drawer difference in plan 06 |
| Locking ticket sales while a list is not done | Waiting for the PO (section 12). For now the lists remind and record |

## 4. The list follows what the shop really has (proposal in detail)

The first shop has one booth, one Mac and one printer, maybe two later. So no number of machines is in the code:

- Booths come from `boothDevices` in the payment settings.
- Printers come from the answer of the print service, each under its own name.
- The iPads at the door come from `deviceNames`. A shop without iPads has no item about iPads.

### Opening checklist

| Item | Who | Done when |
|---|---|---|
| The shop's database | machine | The database answers |
| Disk of the shop's server | machine | At least 20 GB free |
| Internet | machine | One address on the internet answers |
| The way to the cloud | machine | The cloud answers the photo uploader |
| Payment gateway | machine | payOS or SePay answers. The item says when it was last reached |
| Yesterday's photos in the cloud | machine | No visit of yesterday is left to send |
| Each printer | machine | Connected, not stopped, not low on paper |
| Each iPad at the door | machine | Connected |
| Count the drawer and open the shift | machine | A shift was opened today. The "Open shift" button is right in the item |
| Test sheet on each printer | staff | "Done" is pressed |
| Test shot in each booth | staff | "Done" is pressed |

### Closing checklist

| Item | Who | Done when |
|---|---|---|
| iPads selling tickets | machine | No iPad has a customer in the middle of buying |
| Customers in each booth | machine | The customers are out (section 6) |
| Orders waiting for money | machine | No ticket or add-on order is waiting for money |
| Print jobs | machine | No job is waiting, printing or stopped |
| Today's photos in the cloud | machine | All sent, and no booth is still handing over photos |
| Count the drawer and close the shift | machine | There was a shift today and it is closed. The "Close shift" button is right in the item |
| Clean each booth | staff | "Done" is pressed |
| Lights and printers off | staff | "Done" is pressed |

Counting the drawer reuses the shifts of plan 06. The checklist only looks whether the shift is open or closed; it never asks for the amount a second time.

## 5. What an item can say, and the ways out (proposal in detail)

| On the board | Meaning | Blocks the "Done" button |
|---|---|---|
| Fine, Done | The machine sees it is fine, or staff pressed the button | no |
| Waiting | Turns green by itself, for example customers still in the booth | yes |
| Needs attention | Somebody has to do something; the sentence below says what | yes |
| Not done | A task for staff, or the drawer is not counted | yes |
| Not connected | The shop does not have this part, for example no bank keys. Grey, never green | no |
| Left until the morning, Cash only, Send later, Out of use today | Staff let it pass, with the name of who pressed | no |

The four ways out:

- **Leave until the morning**: in the evening, photos that are not all sent stay behind. They are on the shop's machine and go on by themselves; the opening list checks them again in the morning.
- **Open anyway, sell for cash**: no internet in the morning. The items that are red because of it (cloud, bank, yesterday's photos) pass in the same go, so staff type a name once and the manager gets one notice.
- **Send later**: there is internet, but yesterday's photos are not all up or the cloud does not answer.
- **Out of use today**: a booth, a printer or an iPad is broken. The last working booth and the last working printer cannot be taken out of use, because then the shop has nothing left to sell.

Every skip needs a name; a note is optional. The name, the time and the note are kept with that run of the checklist and go into the same list of notices the drawer difference uses: same recipients, same outbox, same red banner on the board.

A skipped item turns green by itself when the machine sees it is fine again. A wrong press can be undone. After an undo the notice stays, like a drawer difference.

## 6. How the machine knows the customers are out (proposal in detail)

A booth has no way yet to say "I am empty". The server works it out:

- The newest visit of a booth is the last ticket that booth accepted.
- The customers count as out when the booth has sent all files of exactly that visit to the photo uploader. The booth app only finishes sending after the customers are done.
- When the shop has no uploader, or a booth was switched off halfway, the customers count as out once the time of their package plus 15 minutes is over.

This can say "still in the booth" longer than is true, but it does not turn green while the time of a visit is still running. When the booth app reports its own state one day, it is replaced in one place.

## 7. Checking fast, never hanging the page (proposal in detail)

- All items are checked at the same time. Each question to another service waits 3 seconds at most, so the whole list is there in about 4 seconds, also when several services are down.
- A service that does not answer turns only its own item red, with a plain sentence that says what to do. With the database down or hanging, the list still shows, and the database item is red.
- While a list is open the board asks again every 5 seconds. Addresses outside the shop (internet, bank) are asked again only after 30 seconds, so as not to bother them.
- Asking the bank only looks at the newest QR code again. It makes no new code and touches no money. A shop that is connected but never made a code sees "could not be checked yet", not green.
- "Done" makes the server check once more. If an item just turned red, it is not accepted and the list shows that item.

## 8. Data and API contract (summary)

The payment service owns the two lists, because it already owns the shifts, the staff names and the shop's database. Two new tables are in `migrations/0005_checklists.sql`:

- `checklist_runs`: each time a list is worked through, for which day, when it was finished and who confirmed it.
- `checklist_items`: while a list is worked on, only what staff ticked or let pass. Once finished, every item as it was at that moment, to look at later.

| Call | Answer |
|---|---|
| `GET {API}/checklists` | Opening time, closing time, time of the reminder, and which list is done today |
| `GET {API}/checklists/{opening or closing}` | Checks everything again and returns the whole list |
| `POST .../tick` | Ticks a task of staff, or undoes it |
| `POST .../skip` | Lets an item pass, with a name and a note |
| `POST .../finish` | Done; 409 `checklist_not_ready` while an item is not done |
| `POST .../restart` | Starts again. The old run is kept |

- The live channel has a new `checklists` message, so two boards in one shop show the same.
- The server only sends codes such as `printer_offline`; the Vietnamese sentences live in the staff board (`src/copy.ts`).
- The photo uploader has one new read-only call, `GET /shop/outbox`: how many visits are not sent, how many failed, whether the cloud answers, and which visit each booth finished sending last. Nothing could answer this before. The API gateway opens it to no device; the payment service calls it directly inside the machine.
- The print service needed nothing new, because `GET /staff/printers` and `GET /staff/jobs` are enough.

## 9. Screens (proposal)

- The top of the board has a thin bar with two buttons, "Opening checklist" and "Closing checklist". The bar reminds quietly, without blinking or sound: "The opening checklist of today is not done. The shop opens at 09:00." or "Time for the closing checklist. The shop closes at 21:00." Afterwards it shows the time and who confirmed.
- A button opens a large dialog with two parts: "Checked by the machine" on top, "Staff do it, then press" below. Each item has a name, a state, one sentence that explains it, and a button where needed.
- An item that is low on paper has the "Paper loaded" button, the drawer item has "Open shift" or "Close shift", so staff do not have to look for them.
- The foot of the dialog has the field "Name of who checked" and the button "Done, open" or "Done, close". While something is not done it says "3 items not done" and the button cannot be pressed. The name always starts empty, so whoever does it types their own.
- Same cards, font sizes and button sizes as the rest of the board.

## 10. Provisional numbers

| Number | Value | Where |
|---|---|---|
| Opening time | 09:00 | payment settings, `checklists.opensAt` |
| Closing time | 21:00 | `checklists.closesAt` |
| Reminder before closing time | 15 minutes | `checklists.closingMinutesBefore` |
| A new working day begins | 04:00 | `checklists.newDayAt`. Closing after midnight still counts for the evening before |
| Free disk space needed | 20 GB | `checklists.minFreeDiskGb` |
| Wait for a service to answer | 3 seconds | `checklists.timeoutSeconds` |
| Keep an answer from outside | 30 seconds | `checklists.outsideKeepSeconds` |
| Extra wait after the time of the package | 15 minutes | `checklists.boothExtraMinutes` |
| The board checks an open list again | 5 seconds | `web/staff-portal/src/config.ts` |
| The board looks at the reminder times again | 60 seconds | `web/staff-portal/src/config.ts` |

## 11. Tests and trial run

- Payment service and photo uploader: against a real PostgreSQL. There are tests for a shop with one booth, a service that is down, a service that hangs, a database that hangs, no internet, one broken booth, the last booth, and a list left unfinished overnight.
- Contract: the real service, the fake server and the board's demo data are all held against the same JSON Schemas.
- Staff board: small tests for the sentences, and browser tests in Chromium on three screen sizes that also look for text running over with long sentences.
- All five parts run for real with the fake printer and the fake cloud: with the print service stopped the printer item turned red after 3.8 seconds, and green 4.3 seconds after it was started again.

**How the PO can try it**

Run the board with demo data (`npm run dev` in `web/staff-portal`) and open `/?demo=quiet&checklist=offline` for a morning without internet, or `/?demo=demo&checklist=closing-busy` for an evening with customers still there. To try it with the real services, run `PAYMENT=real PRINT=fake MEDIA=fake ./scripts/dev-up.sh` in `api-gateway`, then stop one service and watch its item change colour.

## 12. Questions waiting for the PO

1. Should an unfinished list **lock ticket sales**? The docx says "opens only when everything is green"; this version only reminds and records. Locking is safer, but one item checked wrongly would stop the whole shop.
2. What are the real opening and closing times? The docx says 9:00 to 22:00 in one place (11.6), 9:00 to 23:00 in another (11.7), and the example of the checklist closes at 21:00.
3. Who is the area manager, and how does the notice reach them? For now it is only in the list of notices and on the board's red banner.
4. Are the numbers in section 10 right, above all 20 GB and 15 minutes?
5. When the photo uploader is completely down in the evening, may staff press "Leave until the morning"? This version allows it, because the photos are still on the shop's machine.
6. How do staff print a test sheet and take a test shot without a ticket? Do these two need buttons of their own?
