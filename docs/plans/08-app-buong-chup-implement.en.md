# Work steps: Booth app, part 1

This file lists the steps for part 1 of the booth app, in order. Each box is one finished, checkable piece of work. Tick a box in the same commit as its code.

- Plan (what and why): [`08-app-buong-chup.en.md`](08-app-buong-chup.en.md). If the two files disagree, the plan wins.
- Vietnamese version: [`08-app-buong-chup-implement.md`](08-app-buong-chup-implement.md) and [`08-app-buong-chup.md`](08-app-buong-chup.md). The two versions match section by section; whenever one changes, change the other in the same commit.

---

## Rules for agents

1. Do only what the plan says, and only the stages that are open. A stage marked "waiting for the PO" must not be started. Where the plan is silent, stop there and write it down as a question.
2. Every number lives in `Settings`. Minutes, poses and sheet counts come from package data, never hard-coded.
3. The core never reads the system clock and never touches the camera, files or network. The current time is passed in.
4. Tests use a fake clock and a fake camera. Never skip, retry or loosen a test to make it pass.
5. Ticket codes, device keys and customer photos never go into logs.
6. No emoji or icons on customer screens. Wording lives in one place, in Vietnamese and English.
7. A contract change updates the Vietnamese and English files, OpenAPI, the fake server and the real service together.
8. Do not change the app identifier or the signing account: macOS remembers camera permission by both.
9. New Swift files placed in the right folder are picked up by Xcode; do not edit the project's file list by hand.

## Where the code lives

| Folder in `cumulus-corner-app/` | Contents |
|---|---|
| `BoothKit/` | Swift package with every part of the app: session rules, screens, picture path. Folders follow [`09-khung-app.en.md`](09-khung-app.en.md) |
| `CumulusCorner/CumulusCorner/` | The Mac app: only starts the app, opens the windows and connects the parts |
| `BoothKit/Sources/BoothScreens/` | The screens customers see, shared by the window on the Mac and the iPad app |
| `CumulusCorner/CumulusPanel/` | The iPad app, added in stage 7. Only the file that starts it, the rest is in `BoothKit/Sources/BoothPanel/` |

## Stage 0. Clean the project and check it on GitHub

- [x] Turn on Swift 6 for all three parts of the project. Lower the minimum macOS to 27.0 if nothing from 27.2 is used.
- [x] Turn on the camera permission and outgoing and incoming network; write the camera and local network permission texts.
- [x] Remove Apple's sample `Item` list.
- [x] Add the `BoothKit` package with one working test and link it to the app.
- [x] Add a `booth-app` job to `.github/workflows/checks.yml` on the `xcode-27` machine: build the app unsigned, run the tests. Check that the Xcode there can open the project.

**Done when**: GitHub is green, and the app opens on the PO's machine with an empty screen showing the booth name.

## Stage 0b. Screen skeleton

The whole flow can be clicked through on the Mac. No camera, no network, no saving, no clocks.

- [x] Two windows, "Màn lớn" (big screen) and "Bảng bấm" (panel), always on the same step.
- [x] Nine screens from docx section 7.3: ticket code, frame, background, character and pose, shooting, choosing photos, add-ons, consent, go to the counter. A "Màn" menu jumps to any screen.
- [x] One shared placeholder style with two labels: "Chưa chốt" for what is still being discussed, "Làm sau" for what is decided but not built. Every placeholder has a paragraph of explanation.
- [x] The look follows the ticket page. Pictures are grey boxes with a caption, no fake photos or fake QR codes.
- [x] One test for the order of the steps, one that clicks from the first screen to the last and back.

**Done when**: the PO presses Run in Xcode and gets from the ticket code to the counter message.

## Stage 0c. Real photos and a frame (first version)

Done early because a shop with one booth needs these two things first (docx section 17). Only what every direction needs; where something is undecided there is one temporary number and a note on the screen.

- [x] The part `BoothCamera`: the Mac's camera, an iPhone, or a fake camera that plays drawn pictures. A "Camera" menu picks one; automatic takes an iPhone when there is one.
- [x] Photos at the largest size the camera offers, in the true direction. A failed photo does not cost a pose.
- [x] The big screen is a mirror in the shape of the frame's photo place, so what customers see is what gets printed.
- [x] The machine counts down and shoots one photo after the other by itself (decided by the PO on 26/12). 10 seconds per photo is temporary and undecided.
- [x] A camera that breaks off is reported on the big screen and looked for again every 2 seconds.
- [x] The part `BoothSheets`: puts the photos into a frame as a 1200 × 1800 sheet at 300 dpi, with short cutting marks at both ends. The big screen shows that same sheet.
- [x] Two temporary frames: a strip of 4 photos printed twice, and one large photo. Their coordinate files are in `BoothSheets/Layouts/` for now; they move to `shared-contracts/layout/` when stage 1 opens.
- [x] The part `BoothStore`: one folder per visit with the original photos and the sheet. Old photos are not deleted yet.
- [ ] The PO takes photos with the Air's camera and with an iPhone, says which look better, and checks that the print shows the same part as the mirror.

**Done when**: the PO takes test photos on their own machine and finds the originals and the finished sheet in the folder.

## Stage 1. Contract

**Waiting for the PO** to answer section 14 of the plan.

- [ ] `packages.json` and schema: add `prints` with the sheet kind (`strip-2x6`, `large-4x6`) and count.
- [x] `CreateAddonOrderRequest`: an optional `sessionId` and the items `reshoot_1`, `reshoot_3` (1 or 3 more shots), with price and number of shots in `addons.json`; a session pays for one reshoot. The staff board shows the item's name.
- [ ] `tickets/redeem`: also return `package`. A draft is on the branch `booth-contract`; the reshoot part of that branch is the old idea and is dropped.
- [ ] Update `booth.md`, `booth.en.md`, OpenAPI, the Go fake server, the real Node.js service and the contract tests.
- [ ] `shared-contracts/layout/`: schema and two temporary templates (one for 4-slot strips, one for large sheets with one photo).

**Done when**: the existing GitHub jobs are still green, the ticket page has not changed, and the staff board only gains the item name "Shoot again".

## Stage 2. Core

**Waiting for the PO** to answer section 14 of the plan.

- [ ] `SessionEngine`: takes the state, what just happened and the current time; returns the new state and a list of work to do (shoot, save, call the server).
- [ ] The seven steps in section 4 of the plan, with every case of time running out, filling empty slots, no photo taken, and a few paid extra shots.
- [x] (26/12) A clock for every step, and the machine finishing when the time is up: `BoothCore/Flow/StepClock.swift` and `FlowModel+Time.swift`. The core only counts seconds the app reports, so no test waits for real time.
- [x] (27/12) The clock stops when the iPad is lost and continues when it returns; store the time left, not the end time. A countdown that is running still takes its photo.
- [ ] Read packages and frames from JSON; work out which photo goes to which slot on which sheet.
- [x] (27/12) Messages between Mac and iPad: hello with version, session state, commands with ids, thumbnails. The rules are in `BoothCore/Messages/`, the way there in `BoothLink/`.
- [ ] Tests: five packages through a full session; time running out at every step.
- [x] (27/12) Tests: repeated commands; commands for the wrong step; an iPad one version older and two versions older.

**Done when**: `swift test` in `BoothKit` passes and no test waits for real time.

## Stage 3. Camera and simple picture

**Later.** The first version of the camera is built in stage 0c; the open boxes come later.

- [x] `CameraSource` with two versions: the real camera and a fake one playing sample pictures.
- [ ] Record the resolutions the machine offers, pick the highest that runs at 30 pictures per second, show it in the settings window.
- [x] Take control of Center Stage, off while shooting.
- [ ] Watch for a camera that sends no picture: restart after 2 seconds, report after three failures.
- [x] The mirror picture is flipped; saved photos have the true direction, and the original is saved too.
- [x] Cut the person out with Vision, put them into the scene with Metal 4, for the mirror and for the photo. The first idea was Core Image now and Metal 4 later; that step was dropped because the Metal 4 part was already measured in plan 10.
- [x] The scenes: pictures in the folder `Scenes`, or three painted ones while there are none. The screen "Chọn nền" (choose a background) shows small pictures, and the big screen changes as soon as one is pressed.
- [x] Late frames are dropped, never queued.

**Done when**: the PO opens the app on the Air M4 and sees themselves in front of a sample background, and the settings window shows pictures per second.

## Stage 4. Big screen and panel

**Waiting for the PO** to answer section 14 of the plan.

- [ ] Big screen: the seven steps from the table in section 4 of the plan, full screen.
- [ ] Panel: the seven steps, in the look of the ticket page (colors, borders, shadows, buttons), buttons at least 64 high, text at least 20.
- [x] (27/12) The panel opens as a second window on the Mac and talks to the core with exactly the iPad messages.
- [ ] Vietnamese and English complete, switchable during a session.
- [ ] Staff shortcuts: open settings, end the running session.

**Done when**: a whole session can be done with the mouse on the Mac in trial mode.

## Stage 5. Print sheets, saving, continuing

**Waiting for the PO** to answer section 14 of the plan.

- [ ] Compose the 1200 × 1800 sheet from the originals, frame and background. The preview uses the same composing code as the sheet.
- [ ] Dropping one more template (coordinate file and image file) into the folder makes it appear on the frame screen.
- [ ] Tests comparing sheets with sample images for every template.
- [x] SwiftData holds the running session, with a data version from day one.
- [x] On reopening, ask to continue the unfinished session; after 30 minutes finish the package prints automatically.
- [ ] Write `session.json` at the end. Delete photos older than 30 days. Warn below 20GB of free disk.
- [x] Tests that quit at every step and reopen.

**Done when**: after shooting, the folder holds the right number of sheets for the package, and quitting midway loses no photo.

## Stage 6. Connect to the server

Built on 25/12 in the module `BoothServer`, the outbox in `BoothStore` and the folder `Shop/` of the app. What Claude chose along the way is listed as a proposal in section 8 of the plan.

- [x] `booth.json`: gateway address, `booth` key, booth number, address of the download page. Without the file the app is a try-out. A settings window with the key in the Keychain comes later.
- [x] Redeem tickets, show every error in the contract, count the seconds while locked. The package, the number of people and the language come from the ticket.
- [x] The code of a visit, made in the booth; its QR code on every strip and large on the last screen.
- [x] Send the finished sheet to print, with a job id kept on disk before the first try.
- [x] Extras: chosen in the booth with their prices, paid at the counter (changed on 27/12); notice when the money arrives; when the call fails the step says so and the session goes on.
- [x] Shooting again: bought at the choosing step and paid at the counter; with the old ticket code the booth takes exactly that many shots and returns to choosing by itself (26/12, changed on 27/12 after plan 18).
- [x] Hand the photos and the sheet over for upload, as JPEG without the place.
- [x] Queue of unsent work, sent again when the network returns and after a restart, never printed twice.
- [x] Tests with a fake server for every item above, and one call over a real connection.
- [ ] Try it by hand with `dev-up.sh`, with both the fake server and the real service.
- [ ] Try printing and handing over photos once the print service, the media service and their routes in the gateway are there. Until then they wait in the outbox.

**Done when**: a ticket bought on the ticket page works in the app, and an extra bought there shows as a card on the staff board.

## Stage 7. iPad app

Prepared on 27/12; waiting for the PO to add the iPad part to the project.

- [ ] The PO adds the iPad part to the project from Apple's iOS App template, named `CumulusPanel`. The steps are under "The panel on an iPad" in the [README](../../cumulus-corner-app/docs/README.en.md).
- [x] The two machines find each other with Bonjour, pair once with a code shown on the big screen, over an encrypted connection: the part `BoothLink`.
- [x] Lost connection, reconnecting, version mismatch: as in section 6 of the plan.
- [x] The whole iPad app is one view, `PanelRoot`, in the part `BoothPanel`: pairing, waiting, then the same steps as in the window on the Mac. GitHub builds this part for the iPad simulator on every push.
- [x] Guide for locking the iPad to this app, in the README.
- [ ] The staff board says which booth's iPad is gone.
- [ ] The words on the buttons and the list of poses come from the Mac, not from the iPad app.
- [ ] Try on Xcode's iPad simulator first, a real iPad after.

**Done when**: unplugging the iPad's network while shooting stops the clock, and plugging it back continues at the right step.

## Stage 8. Measure on a real machine

- [ ] One 20-minute session on the Air M4: pictures per second, dropped frames, memory, heat.
- [ ] Write the results and the camera's resolution list into docx sections 3.10 and 5.9.
- [ ] Write `cumulus-corner-app/docs/README.md` and its English version: how to run, settings, where the code lives.

## Check again

```bash
cd cumulus-corner-app/BoothKit && swift test
cd ../CumulusCorner && xcodebuild test -project CumulusCorner.xcodeproj -scheme CumulusCorner -destination 'platform=macOS'
```
