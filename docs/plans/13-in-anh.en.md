# Plan: Printing the photos

This file is the plan for `print-worker` (`services/core-services/print-worker/`), the program that takes finished pictures from the booths and prints them. The steps are in [`13-in-anh-implement.en.md`](13-in-anh-implement.en.md).

Vietnamese version: [`13-in-anh.md`](13-in-anh.md). The two versions match section by section; whenever one changes, change the other in the same commit.

- Source of every decision: `docs/cumulus-plan-context-global.docx`, sections 3.8 (printer), 4.2 (services) and 7.4 to 7.6 (at the counter, when things break).
- Contract with the booth and the staff board: `shared-contracts/api/print.en.md`.
- Status: written on 25/12, the code passes every test against a fake printer and a real CUPS. **Not tried with a real printer yet**, because it has not been bought.

**How to read this file**

- **Decided**: the PO decided it. An agent must not change it.
- **Proposed**: Claude suggests it, the PO has not decided. Every number lives in settings so it changes in one place.

---

## 1. What this part does

1. Takes a finished picture (PNG, 1200 × 1800 dots) from a booth and keeps it safe, so a power cut does not lose it.
2. Gives it to a printer, sheet by sheet, and never prints a sheet twice by itself.
3. Tells the staff board how every job and every printer is doing: paper out, jam, too slow, how many sheets are left.
4. Lets staff retry, reprint or cancel a job.

## 2. What is decided

- **Decided** (PO): the printer is an Epson EcoTank L8050, printing 4x6 without a border through CUPS on the Mac. It does not cut.
- **Decided** (PO): the first shop has one Mac mini and one printer. A second one comes later and the two take turns.
- **Decided** (PO): the booth app puts the photos into the frame. This program only prints.
- **Decided** (PO): a job that fails or takes over 60 seconds goes to staff.
- **Decided** (PO, 18/12): written in Go.
- **Decided** (PO, 23/12): the queue between services is Redis Streams. This version does not use it yet, see section 4.

## 3. Not in this version, and why

| Not done | Why |
|---|---|
| Printing on the real L8050 | There is no printer yet. Section 11 is the list for the first day |
| Redis Streams | One program sends and one program prints, see section 4 |
| The "print at the counter" button and the third printer on the Windows machine | The first shop has neither. Jobs that fail wait on the staff board |
| Waiting for the money of an extra print | This program does not know about money. The booth sends the extra picture after the add-on order is collected |
| Cut lines and cutting | The app draws the cut lines into the picture. The L8050 has no cutter; for a DNP later, cutting is one more option in the settings |
| The nozzle check every morning | Done on the printer itself for now |
| Starting with the Mac | A step for when the Mac mini is set up |

## 4. Where the queue lives (proposed)

**Proposed:** in this version the queue is a table in PostgreSQL and nothing else. Redis Streams stays the choice for when several services need to hear the same events.

- Only one program reads this queue, so Redis would add nothing but one more program to run, to back up and to lose.
- The docx already sees the danger (4.3): money written to PostgreSQL while Redis dies means a lost print. With one database there is no such gap.
- When the services start to share events, `print-worker` gets a small part that writes "printed" and "stuck" to Redis. The table and the contract stay as they are.

**Proposed:** the program runs directly on macOS, not in Docker as section 3.8 of the docx describes. macOS starts CUPS only when somebody calls its local socket, and Docker cannot reach that socket. Docker still works by leaving out `cupsSocket` and using port 631, but then CUPS has to be kept awake and opened to the network.

## 5. Never print twice (proposed details)

A paper photo cannot be taken back, and a lost one makes a customer wait. So the rule is: **when it is certain that a sheet did not come out, send it again; when nobody can know, ask staff.**

- The booth makes the job id. The same id sent again returns the same job and prints nothing.
- The answer 201 goes out only after the picture is on disk and the job is in PostgreSQL. A power cut after that loses nothing.
- Every sheet is written down before CUPS hears of it. The database itself refuses a second try for a sheet that may still come out.
- A sheet is handed over in two steps: CUPS gives a job number, the number is saved, then the picture goes. After a crash the program finds the job in CUPS by its name and sees whether the picture arrived.
- No picture arrived: that CUPS job is cancelled and the sheet is sent as a new one, at most 3 times. It is never sent a second time into the same CUPS job, because CUPS would print both.
- The picture arrived: the program only watches it.
- CUPS lost a job that had its picture, gave up on it, or started it again from the beginning: `stuck` with the reason `unknown`. The note tells staff to look at the output tray, then press retry or cancel.

One case stays open. After a power cut CUPS starts an unfinished sheet again by itself, perhaps before our program runs. The program sees this and tells staff, but cannot stop it.

## 6. Copies: every sheet is a CUPS job of its own (proposed)

CUPS can print 3 copies of one job, but then it only says "done" or "failed" for all three. When the paper runs out after the second, nobody knows how many came out.

With one CUPS job for each sheet:

- the paper count goes down by one for each sheet that came out, and never by a guess;
- after a failure only the missing sheets are printed;
- the other printer can take over the rest of a job.

The price is that the picture is sent once for each copy. That is about 2 to 4 MB inside the same Mac, a moment against the 12 to 25 seconds of printing.

## 7. Printers taking turns and trouble (proposed details)

- A printer holds one sheet at a time. Jobs wait in the shop's line, oldest first, so a job that has not started can go to either printer.
- With two free printers the one that has rested longer gets the next job.
- A printer that stops keeps the sheet it has, since it may still come out. All other jobs go to the other printer.
- Paper out, jam, open cover, no ink: the job shows `stuck` with that reason. Once staff fix the printer the same sheet goes on by itself.
- Over 60 seconds for one sheet: `too_slow`. The program does not cancel it, because the sheet may still come out. Each sheet of a job has its own 60 seconds, otherwise 6 copies would always be "too slow".
- When no printer has worked for 60 seconds, waiting jobs show `stuck` too. They go back in line by themselves.

## 8. Paper and ink (proposed details)

- Staff press "loaded" and give the number of sheets. Each sheet that came out takes one off. At 2 left the board reminds staff.
- The count can be wrong when a sheet is torn out or taken by hand. When the printer says it has no paper, that counts more than our number.
- Ink levels are shown when the driver reports them.

The folder `printer-poller` stays empty for now: the program that prints already asks the printer every second, and a second one asking would only add work.

## 9. How it is connected

- The gateway sends `/api/print/` to port **7004**. The first idea was 7002, but the payment service already uses that one for the bank's reports.
- The gateway lets 20 MB through for a picture and 200 MB for digital files (`/api/media/`, port 7003); everything else stays at 1 MB. It passes files on piece by piece.
- A booth only sees its own jobs. Staff see all jobs of the shop.

Numbers for now, all in settings:

| Key | For now |
|---|---|
| `slowLimitSeconds` | 60 seconds for each sheet |
| `keepHoursAfterDone` | pictures are deleted 48 hours after their job ends, enough for a reprint the next day |
| `maxPictureBytes` | 20 MB |
| `pollSeconds` | 1 second |
| `trayCapacity`, `paperLowAt` | 20 sheets, remind at 2 |

Three numbers are in the code because no shop has a reason to change them: 3 tries for a sheet that never reached CUPS, 5 seconds without an answer before a printer shows as gone, 12 copies at most (from the contract).

## 10. Tests

- A fake printer speaks the same language as CUPS and writes each sheet as a file. It can run out of paper, jam, disappear, be slow, or cut the line at three points of the handover. Every test counts the sheets.
- One test kills the program 25 times or so at random moments while it prints and checks that every sheet came out exactly once, or is waiting for staff.
- The same rules run against a real CUPS, including CUPS losing its list of jobs in a power cut and starting a sheet again.
- Every answer is checked against the contract, and so is the list of routes.
- The gateway: which device may call what, the size limit of each route, files passing through while they are still being sent, the live channel staying open.

## 11. The first day with the real printer

Take it slowly and write down every answer in the README of `print-worker`. The MacBook Air is good enough for this.

1. Connect by USB. Install the newest driver from Epson's page for macOS 27. Note whether the Mac asks for Rosetta. The README lists what is known about the driver and where it comes from.
2. Try without a driver as well: `lpadmin -p TEST -E -v ipp://<printer address>/ipp/print -m everywhere`. The specification says there is no AirPrint, so this probably fails. If it works it is the better way, because it does not depend on Epson's driver.
3. `lpoptions -p L8050_1 -l`: find the names for borderless 4x6, photo paper, quality. Put them into the settings. Then check that they really count when they come with the job, and are not only the defaults of the queue.
4. Print the sample picture of the fake printer. Measure with a ruler how much of the edge is cut off on each side, and give the numbers to whoever draws the frames.
5. Measure the time of one sheet in each quality. Epson says 11 seconds in draft and about 25 in standard. If a good sheet takes over 40 seconds, 60 seconds is too tight.
6. Look at when CUPS says the sheet is done: with the sheet in the tray, or earlier. If it is earlier, the count and the "never twice" rules need another look.
7. Take out the paper, open the cover, pull the USB cable, switch the printer off, each while a sheet is waiting and while one is printing. Write down what CUPS says, and whether the sheet goes on by itself.
8. Pull the Mac's plug while a sheet prints. Count the sheets afterwards.
9. Look at whether ink levels arrive.
10. Print 50 sheets in a row: does it jam, does it get slower, does the count stay right.
11. The same with Wi-Fi, only if USB is not possible at the counter.

## 12. Questions waiting for the PO

1. Which quality? Draft takes about 12 seconds and standard about 25. The docx counted on 12. Look at both on real paper first.
2. PostgreSQL only for the print queue in this version, Redis Streams later: is that fine?
3. Is 48 hours long enough to keep the printed pictures? Longer makes late reprints possible, shorter is safer for the customers' photos.
4. When nobody can know whether a sheet came out, staff decide. Or would you rather have it printed again at once, at the risk of a sheet too many?
