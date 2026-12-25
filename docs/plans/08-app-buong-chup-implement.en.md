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
| `CumulusCorner/CumulusPanel/` | The iPad app, added in stage 7 |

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

## Stage 1. Contract

**Waiting for the PO** to answer section 14 of the plan.

- [ ] `packages.json` and schema: add `prints` with the sheet kind (`strip-2x6`, `large-4x6`) and count.
- [ ] `tickets/redeem`: also return `package`. `CreateAddonOrderRequest`: add an optional `sessionId` and the item `reshoot` (a few more shots), with its price and number of shots in the price list of extras. The staff board shows the item's name. The branch `booth-contract` from 23/12 still follows the old idea (a full round, half the package price), so it has to be reworked, and its `0002` file needs a free number.
- [ ] Update `booth.md`, `booth.en.md`, OpenAPI, the Go fake server, the real Node.js service and the contract tests.
- [ ] `shared-contracts/layout/`: schema and two temporary templates (one for 4-slot strips, one for large sheets with one photo).

**Done when**: the existing GitHub jobs are still green, the ticket page has not changed, and the staff board only gains the item name "Shoot again".

## Stage 2. Core

**Waiting for the PO** to answer section 14 of the plan.

- [ ] `SessionEngine`: takes the state, what just happened and the current time; returns the new state and a list of work to do (shoot, save, call the server).
- [ ] The seven steps in section 4 of the plan, with every case of time running out, filling empty slots, no photo taken, and a few paid extra shots.
- [ ] The clock stops when the iPad is lost and continues when it returns; store the time left, not the end time.
- [ ] Read packages and frames from JSON; work out which photo goes to which slot on which sheet.
- [ ] Messages between Mac and iPad: hello with version, session state, commands with ids, thumbnails.
- [ ] Tests: five packages through a full session; time running out at every step; repeated commands; commands for the wrong step; an iPad one version older and two versions older.

**Done when**: `swift test` in `BoothKit` passes and no test waits for real time.

## Stage 3. Camera and simple picture

**Later.** A first version of the mirrored picture and the format measurements is written and kept on its own branch.

- [ ] `CameraSource` with two versions: the real camera and a fake one playing sample pictures.
- [ ] Record the resolutions the machine offers, pick the highest that runs at 30 pictures per second, show it in the settings window.
- [ ] Take control of Center Stage, off while shooting.
- [ ] Watch for a camera that sends no picture: restart after 2 seconds, report after three failures.
- [ ] The mirror picture is flipped; saved photos have the true direction, and the original is saved too.
- [ ] Cut the person out with Vision, add the background with Core Image. This sits behind one shared interface so part 2 can replace it with Metal 4.
- [ ] Late frames are dropped, never queued.

**Done when**: the PO opens the app on the Air M4 and sees themselves in front of a sample background, and the settings window shows pictures per second.

## Stage 4. Big screen and panel

**Waiting for the PO** to answer section 14 of the plan.

- [ ] Big screen: the seven steps from the table in section 4 of the plan, full screen.
- [ ] Panel: the seven steps, in the look of the ticket page (colors, borders, shadows, buttons), buttons at least 64 high, text at least 20.
- [ ] The panel opens as a second window on the Mac and talks to the core with exactly the iPad messages.
- [ ] Vietnamese and English complete, switchable during a session.
- [ ] Staff shortcuts: open settings, end the running session.

**Done when**: a whole session can be done with the mouse on the Mac in trial mode.

## Stage 5. Print sheets, saving, continuing

**Waiting for the PO** to answer section 14 of the plan.

- [ ] Compose the 1200 × 1800 sheet from the originals, frame and background. The preview uses the same composing code as the sheet.
- [ ] Dropping one more template (coordinate file and image file) into the folder makes it appear on the frame screen.
- [ ] Tests comparing sheets with sample images for every template.
- [ ] SwiftData holds the running session, with a data version from day one.
- [ ] On reopening, ask to continue the unfinished session; after 30 minutes finish the package prints automatically.
- [ ] Write `session.json` at the end. Delete photos older than 30 days. Warn below 20GB of free disk.
- [ ] Tests that quit at every step and reopen.

**Done when**: after shooting, the folder holds the right number of sheets for the package, and quitting midway loses no photo.

## Stage 6. Connect to the server

**Waiting for the PO** to answer section 14 of the plan.

- [ ] Settings window: API gateway address, `booth` key kept in the Keychain.
- [ ] Redeem tickets, show every error in the contract, count the seconds while locked.
- [ ] Extras and shooting again, paid at the counter and by QR; notice when the money arrives; skip the step if the call fails.
- [ ] Queue of unsent work, sent again when the network returns, never twice.
- [ ] Try it with `dev-up.sh`, with both the fake server and the real service.

**Done when**: a ticket bought on the ticket page works in the app, and an extra bought there shows as a card on the staff board.

## Stage 7. iPad app

**Waiting for the PO** to answer section 14 of the plan.

- [ ] The PO adds the iPad part to the project from Apple's iOS App template, named `CumulusPanel`.
- [ ] The two machines find each other with Bonjour, pair once with a code shown on the big screen, over an encrypted connection.
- [ ] Lost connection, reconnecting, version mismatch: as in section 6 of the plan.
- [ ] Guide for locking the iPad to this app.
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
