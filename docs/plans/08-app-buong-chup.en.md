# Plan: Booth app, part 1 (the customer flow from start to finish)

This file is the plan for part 1 of the booth app (`cumulus-corner-app/`): from the customer typing the ticket code to the screen that sends them to the counter. The work steps are in [`08-app-buong-chup-implement.en.md`](08-app-buong-chup-implement.en.md).

Vietnamese version: [`08-app-buong-chup.md`](08-app-buong-chup.md). The two versions match section by section; whenever one changes, change the other in the same commit.

- Source of every decision: `docs/cumulus-plan-context-global.docx`, sections 3.1, 3.2, 3.10, 4.7, 4.10, 5.1 to 5.10, 6.1 to 6.3, 7.3, 7.6, 8.4, 13.7; existing contract `shared-contracts/api/booth.en.md`.
- Status: **proposed**, written by Claude on 23/12, after the PO created the Xcode project and decided to build the customer flow first. The PO said the same day: discuss what is not decided before building it. Allowed now: stage 0 and the screen skeleton (stage 0b): the whole flow can be clicked through, the camera is not touched, and whatever is undecided shows a placeholder with an explanation. Stage 6 (the shop server) was built on 25/12, shooting again, the clock of every step and going on after a crash on 26/12. The other stages come later, after the PO answers section 14.

**How to read this file**

- **Decided**: the PO has decided. Agents must not change it.
- **Proposed**: Claude's suggestion, not decided by the PO. Every provisional number lives in the settings so it changes in one place.
- Where this file is silent, agents do not invent features; they write the question down.

---

## 1. What this part does

When part 1 is done, a whole session runs on the Mac: type the ticket code, pick a frame and a background, shoot with a countdown, place photos into the frame, buy extras, answer the TV questions, then see the screen that sends the customer to the counter. The result is print-ready image files on the booth machine's disk.

The picture side: people are cut out by Apple's built-in tools and put into the scene with Metal 4 (since 26/12, the same steps that were measured in plan 10). The mirror and the photo go through the same steps, so what customers see is what is printed. A Mac without Metal 4 only offers the booth's own backdrop.

## 2. What is decided

- **Decided** (PO, 23/12): build the customer flow first, the Metal 4 picture path later.
- **Decided** (PO, 23/12): the project comes from Apple's macOS App template, with SwiftUI and SwiftData, without CloudKit.
- **Decided** (PO, 23/12): the iPad app in the booth has its own screens and moves between them itself. The Mac holds the time, the photos, the money and the current step.
- **Decided** (3.2): the Studio Display is the mirror, the iPad in the booth is for tapping. The iPad app uses SwiftUI and shares the Xcode project.
- **Decided** (5.9): the hot path will be written in Metal 4; interface, network and files use the built-in tools.
- **Decided** (5.10): there is a thick white frame in the Instax style.
- **Decided** (PO, 23/12): customers choose among many frame templates. The PO designs them later; part 1 needs only one temporary template.
- **Decided** (PO, 23/12): customers may shoot again if the photos look bad, for an extra charge lower than the ticket price. When the app warned that a background may print badly and the customer used it anyway, shooting again still costs the same (PO, 25/12).
- **Decided** (PO, 25/12): shooting again happens at the choosing step, before printing: a customer who has seen all the shots and likes none takes **a few more**, not the whole round again.
- **Decided** (PO, 25/12): **1 more shot for 15,000đ** or **3 more shots for 20,000đ**, the same for every package, **once per session**.
- **Decided** (PO, 25/12): for a whole new round the customer buys a new ticket on the door iPad, and gets 20% off with the old ticket code (plan 02, screen 2).
- **Decided** (PO, 23/12): photo direction follows the habit of photo booths: the screen is a mirror, prints have the true direction.
- **Decided** (PO, 26/12): **every step has its own clock**, as in traditional photo booths. When the time for choosing photos is up the customers get **1 more minute, once**, and then the machine fills the empty places and prints.
- **Decided** (PO, 26/12): when the machine goes down in the middle of a session, it **asks the customers whether to go on** once it is back. The photos are all there and the time goes on from where it stopped. After more than **30 minutes** the machine finishes by itself and prints the package.
- **Decided** (8.4): photos in the package print at once, only extras wait for payment.
- **Decided** (13.2): the questions about showing photos on the TV and in the mosaic are asked at the end of the session, in the booth.
- **Decided** (13.7): no emoji or icons. Customer pages follow the look of the ticket page.
- From the docx (6.1): minutes and poses per package, read from `shared-contracts/data/packages.json`.
- From the docx (7.6): if the customer leaves or time runs out, the package prints are still made.

## 3. Not in this part, and why

| Work | Why not yet |
|---|---|
| Cutout, relighting and upscaling with Metal 4 | Part 2, once the flow works (5.9) |
| AI backgrounds, characters, the pose game, AI relighting | They need the part 2 picture path; which package gets what is still open (6.3) |
| Customers uploading a background from their phone | Comes with the cloud part: Cloudflare and Supabase (13.3) |
| Driving the printer | Its own part. Since 25/12 the app hands the finished sheet to the shop server ([`print.en.md`](../../shared-contracts/api/print.en.md)), and the print service does the rest |
| Zalo messages, behind-the-scenes video | Sending to Zalo and recording the video do not exist yet (sections 9, 10). Since 25/12 the photos and the sheet, and since 26/12 the GIF, are handed over for upload ([`media.en.md`](../../shared-contracts/api/media.en.md)) |
| Self-update, two app slots, rollback | booth-agent is separate work (4.10) |
| Staff controlling the booth from the counter | Needs new calls, built together with printing |

## 4. How a session runs (detailed proposal)

| Step | iPad | Big screen |
|---|---|---|
| 1. Waiting | Number pad for the 6-digit ticket code | Booth number, invitation to enter a code |
| 2. Frame and background | Pick a frame, pick a background | Customers see themselves in the chosen frame and background |
| 3. Shooting | Poses taken, the photos so far, a button to go on once there are enough for the frame | Mirror picture, countdown, each new photo shown for 2 seconds |
| 4. Choosing photos | Grid of shots, tap to place into slots; a "Shoot again" button with two choices, 1 shot and 3 shots, with their prices | The sheet exactly as it will print. While the customers buy more shots, the prices and the QR code |
| 5. Extras | Extra prints, digital upgrade; pay at the counter or by QR | Price, and the QR code if they scan |
| 6. Consent | Two separate questions: show on the TV, use in the mosaic | The photos they chose |
| 7. Done | Go to the counter for the photos; the ticket code once more, with "For another round today, enter this code on the door iPad and get 20% off" (proposed). A discounted ticket does not show this line | Go to the counter for the photos |

- Vietnamese or English follows the ticket. The customer can switch at any step.
- **The time of each step** (proposed, the numbers are in section 10): shooting gets all the shooting minutes of the package. The other steps share the choosing minutes, so together they take exactly the minutes the customers bought. Time that is left over does not move on to the next step. Going back to a step continues with what is left of its time, and a step whose time is up stays closed.
- **Time for the frame, the background or the character is up**: what the big screen shows is taken, and the visit goes on.
- **Shooting time is up**: on to choosing. If a countdown is running, that photo is still taken. If the frame needs more photos, the machine counts down and takes them, also when the customers took none. With a broken camera it keeps trying, and the big screen says that the camera is being started again.
- **Choosing time is up**: 1 more minute, once. After it the machine fills the empty places with shots the customers have not used, in shooting order, and prints. If the sheet cannot be saved the machine does not try again by itself: the customers press, or call staff.
- **Time for extras is up**: the visit goes on. Something chosen without pressing "Order" is not bought. An order that was placed stays and can be paid later.
- Both questions in step 6 default to no. No answer before time ends counts as no.
- With 20 seconds left the clock turns red and one line says what happens when the time is up. Both screens show the clock.
- The last screen returns to waiting after 60 seconds, so there is time to scan the download code.
- **The machine shoots by itself** (decided by the PO on 26/12, like a traditional booth): at the shooting step it counts down and takes a photo, then counts down for the next one, and nobody presses anything. 10 seconds per photo is our number, not decided. When all poses of the package are taken it goes on to choosing. Once there are enough photos for the frame the customers may go on earlier, and come back to take the rest. A package without a limit shoots until the time is up. A package with a number of poses shows only the countdown of each photo, not a second clock for the whole step. While the camera is broken the countdown waits.
- One pose is one photo the machine takes. Single shots cannot be thrown away and retaken for free.
- **Shooting again** is a few more shots, started from the choosing step, before printing. The customer picks 1 shot (15,000đ) or 3 shots (20,000đ), once per session. It starts when the money arrives or staff press "Collected"; the choosing clock stands still while the customers pay and while they shoot, each for at most 2 minutes. After 2 minutes without money the clock goes on; once it is paid the machine counts down and takes the shots. Earlier shots are kept, and the customer chooses from old and new ones. How the app does it is in section 8.
- Without the shop network, or when the prices cannot be read, the "Shoot again" button is hidden, because no money can be collected.
- The mirror picture is flipped like a mirror. Printed photos have the true direction, so text on clothes reads correctly. Photo booth software has the same default ([source](https://support.photoboothsupplyco.com/hc/en-us/articles/42025920385933)); a switch in the settings changes it.

## 5. Frames and print sheets (detailed proposal)

A print sheet is always 1200 × 1800 pixels, a 4x6 at 300 dpi (3.1). The app composes it; the printer only prints and cuts (suggested in 12.7).

| Kind | Packages | What is on each sheet |
|---|---|---|
| 2x6 strip | Học Sinh, Cặp Đôi | Two identical strips, 4 slots each |
| Large 4x6 | Nhóm Bạn (2 sheets), VIP Đêm (5), Thượng Lưu (6) | Depends on the template. The temporary one has one large photo. Each sheet can use its own template |

- Part 1 has one temporary template per sheet kind, a thick white border drawn in code. The frame screen is still built in full, so added templates simply appear.
- A template is two things in `shared-contracts/layout/`: a coordinate file (sheet size, position and number of slots, text area, QR area, safe area against edge trimming) and an overlay image with a transparent background, 1200 × 1800. Any number of slots works; the app does not fix it.
- When the PO finishes a template, dropping the two files into the folder is enough, with no code change. Landscape or portrait is stated in the coordinate file.
- The download QR stands on every strip, where the coordinate file reserves a place for it (`codes`, at least 22 mm wide, so the code itself is never under 15 mm). As long as the shop has no download page the place stays white; a fake code is never printed.
- Part 1 backgrounds: "the booth's own backdrop" and three sample scenes painted in code. The PO's landscape photos appear from the next visit on once they are in the `Scenes` folder on the booth's Mac, with no code change; the painted ones then make room. How to do it is in [`README.en.md`](../../cumulus-corner-app/docs/README.en.md).
- A photo with a scene is kept as two files: the original exactly as the camera gave it, and the one with the scene. The sheet and the customer's digital copy use the second. Should that step fail, the original is what the customers choose from, and no shot is lost.

## 6. Who holds what

**Decided** (PO, 23/12): the iPad runs its own screens, the Mac holds the truth of the session. The PO chose this because taps feel smoother and it lasts when the shop becomes a chain.

| The Mac holds | The iPad holds |
|---|---|
| The current step and the time left | Scroll position, which photo is zoomed |
| Photos, print sheets, chosen frame and background | Digits being typed |
| Ticket, add-on order, talking to the server | Effects and screen transitions |

- On every change the Mac sends the full session state to the iPad. If the iPad quits, it reopens at the right step.
- The iPad only sends what the customer wants: submit code, pick frame, shoot, place a photo in a slot. The Mac checks it against the current step before acting. Each command has its own id, so sending it twice counts once.
- When they connect, both sides state their version. The Mac understands the current and the previous version. If they do not match, both screens ask for staff and nothing runs.
- If the connection is lost for more than 3 seconds the clock stops and the big screen says it is reconnecting (3.2). It continues after reconnecting.
- Frames, backgrounds, prices, minutes and wording are data sent by the Mac, never hard-coded in the iPad app. Seasonal designs or per-shop prices do not need a new iPad version. The version of 27/12 does this for frames, scenes, characters, prices and times; the words on the buttons and the list of poses are still inside the app, so changing those needs a new iPad version.
- Getting the iPad app to many shops: TestFlight while testing (each build lives 90 days). For open shops, private distribution through Apple Business, which is available in Vietnam and includes device management; every new version waits for Apple's review, usually 1 to 2 days. Both ways need a paid developer account. Sources: [Apple Business](https://support.apple.com/126603), [Custom Apps](https://support.apple.com/guide/deployment/distribute-custom-apps-dep0113f6e18/web).
- Because the iPad gets new versions days later than the Mac, the Mac must always work with the previous iPad version.
- While there is no iPad: the panel opens as a window on the Mac itself, with the same screens and the same messages as the iPad. The PO can try a whole session with one machine.
- Pairing an iPad with a booth (built on 27/12, still to be tried on a real iPad): staff press "Ghép iPad" in the menu "Bảng bấm", the big screen shows a 6-digit code, and the code is typed on the iPad. The code lives for 2 minutes and is dropped after 5 wrong tries. The two devices then make a key only they have and connect by themselves from then on. The connection is always encrypted with that key.
- The staff board does not say yet that the iPad of a booth is gone (the docx asks for it in 3.2). The server has no place for this news from a booth; later.

## 7. Saving, and continuing after a crash

Built on 26/12. The rules are in `BoothCore/Flow/SavedVisit.swift`, the store in `BoothStore/VisitStore.swift`, and `VisitKeeper.swift` connects them to the app.

- SwiftData holds the running session (step, time left, number of shots, choices, orders waiting for money). Every change is written at once, at least once a second.
- The queue of work not sent yet is a folder `to-send` inside the folder of each visit, one small file per item. Photos and what is still to be sent cannot drift apart that way (proposed, built on 25/12).
- Photos and sheets are files in the app's own folder, one folder per session. SwiftData only stores file names.
- After a crash the app asks "Shall we go on?" (decided). Time continues from the last save; the time it was closed does not count. After 30 minutes it stops asking and finishes the package prints itself.
- The question shows only the package, the number of people and the number of photos, never the photos, because another group may stand in the booth by then (proposed).
- When customers choose "No", the machine fills the empty places, prints, and goes to the last screen. With fewer photos than places the photos repeat; the machine never shoots an empty booth. Without a single photo the session ends and nothing is printed (proposed).
- The photos on disk are the truth. One that does not open moves to the folder `aside`, and the customers take it again without losing a shot.
- The package is printed only once, however often the machine goes down. Money for extras that comes in while the machine is off or asking still counts.
- A session that is still unfinished after 5 starts is given up, in case it is what brings the app down (proposed).
- If customers left without a single photo, their ticket code counts as used. Staff can open it again with the button "Mở lại mã vé" on the board (the PO took it for now on 26/12, is not happy with it yet, and it still needs changes): only on the same day, only when nothing of that session was printed, with the name on the shift and the reason on record.
- A broken booth that comes back asks the server first, every 5 seconds while the question is on the screen: a session whose ticket staff opened again for another booth is dropped, and the customers are not asked any more. After 30 minutes without an answer from the server the machine does not finish the session by itself, but customers who stand there can still go on. Before it sends the print of the package the booth asks once as well, so the sheet does not come out twice; without an answer it prints (proposed, built on 26/12).
- At the end the app writes `session.json` next to the photos: session id, package, frame, background, which sheet uses which photo, add-on order, both consent answers. Printing and uploading will read this file later.
- Photos are kept for 30 days, then deleted. Below 20GB of free disk the app warns; it does not delete early.
- The SwiftData store has a version number from day one, because booth-agent may later roll the app back (4.10). Data of another version is dropped, and the app runs as usual.

## 8. Talking to the server

The app goes through the API gateway with a `booth` key, like the fake booth does today. The gateway address, the key, the booth number and the address of the download page are in one file, `booth.json`, in the app's own folder. Whoever sets up the booth writes it; how is in [`cumulus-corner-app/docs/README.en.md`](../../cumulus-corner-app/docs/README.en.md). Without that file the app is a try-out: any 6 digits open the booth and nothing is sent. The first idea, a settings window with the key in the Keychain, comes back when shops set up their booths themselves.

Contract additions; older versions keep working:

| Where | What is added | Why |
|---|---|---|
| `packages.json` | `prints`: sheet kind and count | Today there is only text for people, which the app cannot read |
| Price list of extras (done) | the items `reshoot_1` and `reshoot_3`: price and number of shots (`shots`) | The server sets the price and does not trust the booth |
| Reply of `tickets/redeem` | `package`: minutes, poses, `prints` | Changing a package does not need an app update. Until then the app has its own copy, and a test compares it with `packages.json` |
| `CreateAddonOrderRequest` (done) | `sessionId`, optional; the two reshoot items require it | To know which session an extra print or extra shots belong to, and to keep it to one reshoot per session |

| When | If the network is down |
|---|---|
| Redeeming a ticket | The shop network to the server is required. Otherwise the app asks for staff |
| Shooting, choosing | No network needed |
| Extras | If the call fails the step says so and points to the counter, and the session still finishes normally |
| Printing, digital files | They wait on the booth's disk and are sent when the network is back, also after a restart. Customers do not wait for it |

- Wrong code, booth locked after 5 wrong codes: shown as the contract says, with a countdown of the seconds to wait.
- Ticket codes are never logged.

**How it was built on 25/12.** Everything in this list is a proposal; the PO has not decided it.

- A `booth.json` with a mistake in it lets nobody in, so nobody shoots for free by accident. The menu "Máy chủ" names the field that is wrong, never what is in it.
- The package on the ticket decides the paper and the number of poses. Only frames on that paper are shown. A package without a limit stops at 40 photos, because all of them stay in memory until the visit ends.
- A package with several sheets prints the same sheet that many times. Choosing a frame and photos for every sheet comes later.
- The button at the choosing step says "Chọn xong, in ảnh" (done, print them) and is final: the sheet goes to the printer while the customer walks on. Customers also cannot go back from the frame to the ticket code, or from the last screen.
- Every print has an id that is made once and kept on disk before the first try. Sending it again never prints twice.
- One extra print is one 4x6 sheet, the same as the package sheet. The digital upgrade is only for sale when the package does not have it and the shop has a download page.
- Customers may walk on while an order is unpaid. The app keeps asking for 12 hours; when the money arrives the print goes out, also when other customers are in the booth.
- Photos are sent as JPEG, upright, without the place where they were taken. The visit is closed when the customers reach the last screen, or up to 30 minutes later while the digital upgrade is not paid. If the money comes later than that (up to 12 hours), the app tells the server again and the digital photos still open.
- What the server refuses (400, 409, 413) is set aside and stays on disk. The menu "Máy chủ" shows how many, and sends them again. Everything else is tried again after 1, 2, 5 and then every 10 seconds.

**Shooting again, built on 26/12.** The prices, the number of shots and how often are the PO's decision (section 2). What follows is a proposal.

- The "Chụp lại" button (in English "Shoot more") is at the choosing step. It opens the choices from the price list and the two ways to pay: at the counter or by QR code. "Back" leads to the photos again, and without paying nothing is lost.
- When the money arrives the app goes to the shooting step by itself, for exactly the shots that were bought, with the same frame and scene. A failed shot does not count. After the last one the app returns to choosing; what the customers had chosen is still chosen, and the new shots are at the end.
- Customers who stopped waiting still get the shots when the money arrives later, as long as they have not pressed print. At a step before choosing the app does not pull them away; the shots are there when they reach the shooting step.
- Another number of shots or another way to pay sends a new order, and the server cancels the old one. The money for an order gives the shots of that order.
- While an order for more shots is unpaid, the choosing step says so next to the print button: after printing no more can be taken.
- With poses of the package left, more shots are still for sale, but the screen says that going back and using those costs nothing.
- The try-out without a server shows the sample prices, like the extras step, and lets people shoot at once.

**The GIF, built on 26/12.** A package that promises a GIF has one; that is decided in the package list. What the GIF looks like is a proposal.

- All shots of the visit run one after the other, half a second each, forever. With a chosen scene the GIF has that scene too.
- The longer side is 720 pixels: sharp enough on a phone, and the file does not get too heavy.
- From the package Nhóm Bạn upwards. Buying the digital files for the package Học Sinh does not add a GIF.
- It is made once, after the customers press print, and goes out with the photos. If it cannot be made, the photos go without waiting for it.

**The other parts:** the print service, the service that takes the digital files and their two routes in the gateway are there since the morning of 26/12, so far only with a fake printer and a fake cloud. Whenever they do not answer, the prints and photos stay in the booth's outbox and go out later by themselves.

## 9. Camera

- The camera is a separate piece with two versions: the real camera and a fake one that plays sample pictures. Tests use the fake one. A mirrorless camera can later be plugged in at the same place (3.1).
- The app takes control of Center Stage and turns it off while shooting, so the framing does not drift between poses.
- The first job once the camera works is to write down the list of resolutions the machine offers. A large sheet needs 1800 × 1200 pixels. The MacBook Air M4 (measured on 23/12) offers 640 × 480, 1280 × 720, 1760 × 1328, 1328 × 1760, 1552 × 1552, 1920 × 1080 and 1080 × 1920, all at 15 to 30 frames per second in pixel format 420v; a run at 1552 × 1552 held a steady 30. Large sheets should use 1760 × 1328 and crop, about 2% short. Nobody in the project has measured the 2026 Studio Display, so it must be measured before buying for the whole shop.
- Earlier Studio Displays have a documented fault: now and then the camera starts but sends no picture and no error, and starting again works. The app must watch for it: after 2 seconds without a picture it restarts the camera, and after three failures it asks for staff.

## 10. Provisional numbers (all in the settings)

| Number | Value |
|---|---|
| Countdown before each photo | 10 seconds |
| Showing the new photo | 2 seconds |
| Frame | 60 seconds |
| Background | 60 seconds |
| Character and pose | 30 seconds |
| Shooting | all shooting minutes of the package: 5, 5, 6, 7, 8 minutes |
| Choosing photos | the rest of the choosing minutes: 3, 3, 5, 7, 10 minutes |
| More time for choosing photos | 1 minute, once (decided) |
| Extras | 60 seconds |
| The two consent questions | 30 seconds |
| Reminder before time ends | 20 seconds left |
| Clock stands still while buying more shots | at most 2 minutes for the money, 2 minutes for shooting |
| Last screen returns to waiting | 60 seconds |
| iPad lost, clock stops | after 3 seconds |
| Unfinished session can be continued | within 30 minutes (decided) |
| Photos kept on the machine | 30 days |
| Shooting again | 1 shot 15,000đ, 3 shots 20,000đ (decided, in the price list of extras) |
| How often | once per session (decided) |

## 11. Tests and checks

- The core (steps, time, frames, messages) is separate from the interface and tested with a fake clock: every package through a full session, time running out at every step, quitting at every step, repeated commands, commands for the wrong step.
- Print sheets are compared with approved sample images, so one misplaced slot is caught.
- A full session test with the fake camera and fake server, tapping through the panel like a customer.
- GitHub has Macs with Xcode 27, free for public repos. Every push builds the app and runs the tests there. Those machines have no camera.
- Hand test on the PO's MacBook Air M4: one 20-minute session, looking at frame rate, memory and heat (3.10).

## 12. What the PO will see

Pressing Run in Xcode opens two windows: the big mirror screen and the panel. Typing a trial ticket code walks through the whole session, and at the end the folder holds sheets ready to print. With an iPad the panel moves to the iPad, with the same screens.

## 13. Kept for part 2

Written down from the search on 23/12 so it need not be repeated. Nothing is chosen.

| Cutout method | License | Notes |
|---|---|---|
| Apple Vision | Built in | One person measured about 34 ms per frame at 1280 × 720 at the best level, with flickering edges. It cannot join a Metal 4 command stream |
| Robust Video Matting | GPL-3.0 | Made for video, Core ML versions exist at 1280 × 720 and 1920 × 1080. The license needs a careful look if the app goes to franchise shops |
| MODNet | Apache-2.0 | Made for single images at 512 × 512, about 26MB. Unknown whether edges flicker on video |

- Model path: a Core ML package of the ML program kind, through the `metal-package-builder` command in Xcode, then run with `MTL4MachineLearningCommandEncoder`.
- Sources: [Machine learning passes](https://developer.apple.com/documentation/metal/machine-learning-passes), [WWDC25 262](https://developer.apple.com/videos/play/wwdc2025/262/), [Vision measurements](https://github.com/ErwannRobin/Voxal/pull/274), [Robust Video Matting](https://github.com/PeterL1n/RobustVideoMatting), [MODNet](https://huggingface.co/litert-community/MODNet-LiteRT), [Studio Display camera fault](https://nonstrict.eu/blog/2025/studio-display-camera-fails/), [GitHub Macs](https://docs.github.com/en/actions/reference/runners/github-hosted-runners).

## 14. Questions waiting for the PO

Discussed one at a time in this order. A decided question moves to section 2 and into the docx. Nothing is built before it is decided.

1. **Add-ons**: the PO decided on 27/12 that they are paid outside the booth, QR included. Still waiting for the PO: drop the add-on step in the booth or keep it for choosing only, and whether a reshoot is paid before or after (docx section 7.4). The app still works the old way (sections 4 and 8).
2. **Photos on the booth machine**: how many days they stay (section 7).
3. **Packages with several sheets**: may the customer choose another frame and other photos for each sheet, or is it the same sheet several times (section 8).
4. **Cancelling extras**: a customer who changes their mind leaves an unpaid order on the staff board until staff cancel it. Should the booth be able to cancel it (section 8).
5. **Late money for more shots**: once the customers pressed print, money that arrives gives no more shots. Is it paid back, or turned into something else (section 8).
6. **Poses left in the package**: should the "Shoot again" button stay hidden until all poses of the package are used (section 8).
7. **The GIF**: the photos one after the other, or a real short recording around each shot, so that it moves (section 8).

Decided on 23/12: many templates, designed by the PO; shooting again is allowed for an extra charge below the ticket price; prints have the true direction.

Decided on 25/12: shooting again with 1 or 3 shots, the prices and how often (section 2).

Decided on 26/12: every step has its own clock; when the time for choosing is up there is 1 more minute, then the machine finishes; after going down in the middle the machine asks whether to go on (section 2).
