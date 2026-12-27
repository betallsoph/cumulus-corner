# Plan: The frame of the booth app

This file says how the booth app (`cumulus-corner-app/`) is split into folders, which part may call which, and the rules for changing it all the time without a mess. The work steps are in [`09-khung-app-implement.en.md`](09-khung-app-implement.en.md).

Vietnamese version: [`09-khung-app.md`](09-khung-app.md). The two versions match section by section; whenever one changes, change the other in the same commit.

- Source: `docs/cumulus-plan-context-global.docx`, sections 4.7, 4.10, 5.9. What the app does follows [`08-app-buong-chup.en.md`](08-app-buong-chup.en.md); where the code lives follows this file.
- Status: the PO said on 25/12 that the app will grow through constant updates and patches, so the frame and folders must be designed carefully first; and wants to try Metal shaders. The PO added: the frame must take constant updates and growth for ten years (section 10). The split below is Claude's.

---

## 1. What this frame takes care of

Heavy patching breaks in four familiar places. The frame blocks each one:

| How it breaks | How the frame blocks it |
|---|---|
| Changing one screen breaks another | Every screen and every effect has its own folder. Which part may call which is written in `Package.swift`; a wrong call does not build |
| Experiments leak into the real booth | Experiments live in another app (`ShaderLab`), or behind a switch that is off |
| A new price, frame or color needs a new app version | Things that change often are data files, not code |
| Temporary patches are forgotten and pile up | A temporary patch carries a date and a reason; when something new replaces something old, the old one is deleted |

## 2. Folder map

Lines marked "later" are reserved places; the folder is created when there is code for it. No empty folders.

```
cumulus-corner-app/
├── CumulusCorner/                     Xcode project, only the shell
│   ├── CumulusCorner.xcodeproj
│   ├── CumulusCorner/                 app on the booth's Mac
│   │   ├── CumulusCornerApp.swift     starts the app, two windows, connects the parts
│   │   ├── Studio.swift               connects camera, sheet and files to the flow
│   │   ├── Shop/                      connects the shop server to the flow, empties the outbox
│   │   ├── Panel/                     menu for pairing an iPad, which pictures go to it
│   │   └── Assets.xcassets
│   ├── CumulusPanel/                  iPad app, only the file that starts it (the PO makes it in Xcode)
│   ├── CumulusCornerTests/            checks the identifier and camera permission
│   └── CumulusCornerUITests/          clicks through the whole flow like a customer
│
├── BoothKit/                          one Swift package, one folder per part
│   ├── Package.swift                  which part may call which
│   ├── Sources/
│   │   ├── BoothCore/                 rules of a session: no pictures, no network, no files
│   │   │   ├── Flow/                  step names, the order list, going forward and back
│   │   │   ├── Steps/                 one folder per step: what the customer chose, that step's rules
│   │   │   ├── Booth/                 booth number, language, packages, try-out or shop
│   │   │   ├── Settings/              numbers and switches (later)
│   │   │   └── Messages/              messages between Mac and iPad: what is pressed, what the Mac answers
│   │   ├── BoothDesign/               fonts, colors, buttons, placeholders; knows nothing about sessions
│   │   │   └── Fonts/
│   │   ├── BoothScreens/              every screen a customer sees
│   │   │   ├── Shell/                 common frame of the panel and the big screen
│   │   │   └── Steps/                 one folder per step
│   │   │       ├── Ticket/            TicketPanel, TicketBig, TicketText
│   │   │       ├── Frame/
│   │   │       ├── Background/
│   │   │       ├── Character/
│   │   │       ├── Shoot/
│   │   │       ├── Select/
│   │   │       ├── Addons/
│   │   │       ├── Consent/
│   │   │       └── Done/
│   │   ├── BoothRender/               the Metal 4 picture path
│   │   │   ├── Engine/                loads effects and runs them on the GPU
│   │   │   ├── Shared/                what every shader uses
│   │   │   ├── Effects/               approved effects, one folder each
│   │   │   └── Looks/                 color looks: several effects in a row (later)
│   │   ├── BoothMatte/                finds the people in a picture, real and fake
│   │   ├── BoothFaces/                finds faces, eyes, eyebrows and lips, for smooth skin
│   │   ├── BoothPoses/                finds shoulders, elbows and wrists, for the pose game
│   │   ├── BoothMirror/               joins camera, people and drawing: the mirror and the photo
│   │   ├── BoothScenes/               the scenes and characters customers choose from
│   │   ├── BoothCamera/               real camera (the Mac's or an iPhone) and a fake one
│   │   ├── BoothSheets/               composes the print, draws the QR code, makes the GIF and the fast film
│   │   ├── BoothStore/                files of every visit, its outbox, the running visit
│   │   ├── BoothServer/               calls the shop gateway: tickets, extras, prints, digital files
│   │   ├── BoothLink/                 connects the Mac and the iPad: finding, pairing, encryption, reconnecting
│   │   └── BoothPanel/                the whole iPad app: pairing, waiting, then the screens of BoothScreens
│   └── Tests/                         one test folder per part, same name
│
├── ShaderLab/                         small app for trying shaders, never goes into a booth
│   ├── Package.swift
│   ├── Sources/ShaderLab/
│   └── Drafts/                        shaders being tried, one folder each
│
└── docs/README.md                     where to go to change what
```

## 3. Which part may call which

Arrows go one way, top to bottom. No circles.

| Part | May call | Must not touch |
|---|---|---|
| `BoothCore` | nothing | interface, camera, network, files, system clock |
| `BoothDesign` | nothing | sessions, prices |
| `BoothScreens` | `BoothCore`, `BoothDesign` | camera, network, Metal. The live picture is handed in from outside |
| `BoothRender` | nothing | interface, sessions |
| `BoothMatte` | nothing | interface, camera, drawing. A picture goes in, the people come out |
| `BoothFaces` | `BoothMatte` (to wait for a turn at Vision), `BoothRender` | interface, camera |
| `BoothPoses` | `BoothCore`, `BoothMatte` (to wait for a turn at Vision) | interface, camera, drawing |
| `BoothMirror` | `BoothCamera`, `BoothFaces`, `BoothMatte`, `BoothRender` | interface, sessions, files |
| `BoothScenes` | `BoothCore` | interface, Metal |
| `BoothCamera`, `BoothSheets`, `BoothStore`, `BoothServer`, `BoothLink` | `BoothCore`; `BoothSheets` later also `BoothRender` | each other |
| `BoothPanel` | `BoothCore`, `BoothDesign`, `BoothLink`, `BoothScreens` | camera, files, the shop server |
| Apps `CumulusCorner`, `CumulusPanel` | everything | holding rules or drawings: they only connect parts |
| `ShaderLab` | `BoothRender`, `BoothCamera`, `BoothMatte`, `BoothMirror`, `BoothScenes` | the booth app |

A part with a real and a fake version (camera, server, iPad) has both behind the same door. Only the file that starts the app picks one.

`BoothServer` and `BoothStore` do not know each other. The outbox says what is still to be sent, the server part says how, and `Shop/Sender.swift` in the app takes from one and gives to the other.

## 4. Where to go to change what

| To | Go to |
|---|---|
| Change words or layout of one screen | `BoothScreens/Steps/<step>/` |
| Add a step | the step's name in `BoothCore/Flow/`, one folder in `BoothCore/Steps/` and one in `BoothScreens/Steps/`. Xcode marks every place still missing |
| Change the order, or drop steps for one package | the order list in `BoothCore/Flow/`, no screen is touched |
| Change colors, fonts, buttons everywhere | `BoothDesign/` |
| Try a new effect | `ShaderLab/Drafts/<Name>/` |
| Bring a liked effect into the booth | move that folder to `BoothRender/Effects/` |
| Add a frame, package, price | data files in `shared-contracts/`, no code |
| Add a scene | put a picture into the folder `Scenes` on the booth's Mac, no code |
| Change timing rules or number of poses | `BoothCore/` |
| Change a call to the shop server | `BoothServer/`, one file per contract |
| Change when something is sent or sent again | `Shop/Sender.swift` in the app |
| Add a button to the panel | a command in `BoothCore/Messages/PanelCommand.swift`, and a higher `PanelVersion.current` if an older iPad does not know it |

## 5. What an effect is made of

Every effect is a folder with exactly two files. For example `Drafts/Grain/`:

- `Grain.metal`: one function that takes a picture and returns a picture.
- `Grain.json`: the effect's id (never changes), the effect's version, Vietnamese and English name, the list of sliders (id, name, minimum, maximum, default), the version of the file format.

All effects have the same shape, so they can be chained in any order:

- Picture in, picture out, one group of common values (picture size, time, scale), one group of numbers from the sliders in the same order as in the `.json` file.
- Colors in and out are linear Display P3, 16 bit. `Engine` does the conversion; an effect never converts by itself.
- Grain size and blur size are a share of the picture height, not pixels, so the mirror and the print look the same.
- An effect remembers nothing between two pictures. One that needs memory is discussed separately.

## 6. ShaderLab: the place to try shaders

A small separate app on the PO's Mac:

- Effects listed on the left, the picture in the middle, sliders on the right made from the `.json` file.
- Save a `.metal` file and the picture changes at once, without building the app again. A mistake shows the error line and keeps the last working version on screen.
- One drawn test picture (color ramps, skin tones, text). The PO can open their own photo; it is not copied into the repo.
- Hold "Xem ảnh gốc" (see the original) to compare. It shows how many milliseconds the GPU needs.
- The first version has three sample effects to play with: color grade, film grain, dark corners. They are experiments, not decided for the booth.

Open it from Terminal (`swift run ShaderLab`) or open `ShaderLab/Package.swift` by itself in Xcode. It cannot be open together with the `CumulusCorner` project. The camera picture comes later, because the camera part is parked on its own branch; the first version draws a still picture, so the grain does not move yet.

Measured on the MacBook Air M4 on 25/12: about 0.24 seconds from saving a file to the new picture. The GPU needs 0.4 to 0.9 ms per effect at 1552 × 1552 and about 2.3 ms at 5120 × 2880 (a 5K screen).

## 7. Patching rules

1. **Every change is one small job**, one branch, merged only when GitHub is green.
2. **New things go to the booth behind a switch**, off by default. The PO turns it on when happy. Once it runs well, delete the switch and the old version.
3. **No second copy** that is then edited (like `ShootPanel2`). Replace the old one; git keeps the history.
4. **A temporary patch needs a note** `PATCH(2026-12-25): why, when to remove`. Before each version for the booths, search for `PATCH(` and clean up.
5. **What changes often is data**: frames, backgrounds, packages, prices, looks, seasonal words.
6. **Every data file has a version number.** A new app reads old files; the previous app version still reads new files, because booth-agent may roll the app back (docx 4.10).
7. **Split a file that grows past about 300 lines.**
8. **Never change** the app identifier and the signing account.
9. When something breaks, write a test for it before patching.
10. **Before touching shaders, the camera or AI models, read Apple's latest documentation** (the PO's rule of 25/12, because Apple keeps changing it). Write down which page, which day and what it changed for us in `cumulus-corner-app/docs/apple-docs.en.md`.

## 8. Tests

- `BoothCore`: step order, rules.
- `BoothScreens`: clicking through the whole flow in the real app.
- `BoothRender`: every effect in `Effects/` and the three samples in `Drafts/` compiles, runs on the test picture, and has as many sliders as the shader expects; a broken shader reports the right line and does not crash.
- An approved effect also has a reference picture; a different result is reported.
- GitHub's Mac has no GPU that runs Metal 4 (seen on 25/12), so the tests that run shaders are skipped there and say so. Work on shaders needs the tests on a real Mac before merging.

## 9. Not in this part

| Work | Why |
|---|---|
| Putting effects on the booth's mirror | Needs the camera; the PO looks at ShaderLab first |
| Looks (effects in a row), switches | When the first effect is approved |
| A background removal model inside the Metal 4 commands | Its own part (docx 5.9). Since 26/12 the booth cuts people out with Vision and draws the scene with Metal 4 |
| List of changes per version | Together with booth-agent, when versions start going to booths |

## 10. Living for ten years

Nobody writes code that stays untouched for ten years. In that time Apple changes macOS ten times, cameras and printers change a few generations, and some parts have to be written again. The goal of the frame is to **rebuild one room without tearing down the house**.

| What changes over ten years | How the frame takes it |
|---|---|
| Apple changes or drops a tool (Metal, camera, SwiftData) | Each Apple tool lives in one part only. `BoothCore` uses plain Swift, so it is not dragged along |
| New camera, printer, Mac generation | The new version stands behind the same door as the old one. Which booth has which machine is that booth's config file; the code never says "if this is booth 1" |
| New kind of shoot, new package | A step does not know what comes before or after it. The order is one list, and each package may have its own list |
| New shops, regions, brands, languages | They are data. Each step's words are in one place; a new language is a new column |
| One booth is on a new version, another on an old one | Messages between Mac, iPad and gateway carry a version. Unknown fields are skipped, nothing crashes. The server understands both the old and the new form; the old form goes away only after every booth has moved (docx 4.10) |
| A customer comes back for an old photo | Finished photos are saved as common image files that open without the app |
| An old effect is adjusted | An effect already used in booths gets a new version number when its result changes. A session in progress keeps the old version until it ends; then the old version is deleted |
| Someone new joins the work | One job per folder, names that say the job, the table in section 4, and the reason for every decision in the docx |

Rules that keep the frame from rotting:

1. **Names and ids that are saved never change meaning**: step ids, effect ids, frame ids, package ids. Save words, not position numbers.
2. **The app holds nothing precious.** Orders, money and tickets are in PostgreSQL, photos are files. The app's own data is only the session in progress; deleting it does not stop the shop from opening.
3. **No outside library** when Apple already has one. If one is unavoidable, wrap it in exactly one part and write down why.
4. **One upgrade round a year**, a few months after the new macOS and Xcode: on its own branch, all tests, one booth first. Never let several years pile up.
5. **One clean-up session a quarter**: switches that have settled, `PATCH(` notes, effects nobody uses, code nobody calls. GitHub reminds when a `PATCH(` note is older than 90 days; it only reminds, it does not block.
6. **Do not build ahead for what nobody needs yet.** Leave a place, write it when needed. Things built too early also have to be fed for ten years. The heavy features in section 11 are the exception: the PO chose to build them first and lock them.

## 11. One app for every machine: weaker ones lock some features

Decided by the PO on 26/12: the app gets every feature, a Mac mini has some of them locked, and an M5 Max opens them later. How to do it, below, is Claude's proposal.

- There is **one app and one build**. No "mini version" and "Max version".
- Every feature that can be locked has an id in words. There are four now: `character`, `pose-game`, `smooth-skin`, `video`. The list `features` in `booth.json` names the open ones; without it all of them are open. Changing the machine means changing this file, not the code. More in [plan 17](17-nhan-vat-dang-video.en.md).
- A customer sees a feature when both are true: **the package sells it** and **the booth has it open**. The ticket page looks at this too, so it never sells what the booth cannot do.
- Locked means gone: no model loaded into memory, no greyed-out button that makes customers feel they miss something.
- A feature is opened on a kind of machine only after measuring on that kind: the mirror still shows 30 pictures per second, and customers do not wait longer than the PO accepts.
- Every AI model stands behind a door, as `Matte` does for background removal. When a better model comes out in a few months, exactly one part is replaced.
- GitHub builds and tests locked features too, so they do not rot while they wait.

| Feature | Mac mini M4 | M5 Max |
|---|---|---|
| Mirror with a new background, color match, rim light, shadow | open (measured on the Air M4 with drawn pictures) | open |
| Our own backgrounds, the customer's photo, frames | open | open |
| Ready-made characters, smooth skin | open (measured on the Air M4 with drawn pictures) | open |
| Pose game, GIF, time-lapse video | open, built, measure again with the real camera | open |
| AI backgrounds drawn ahead while the shop is quiet | open, measure when built | open |
| Lighting by depth in the mirror | not known yet, must be measured | open |
| AI background drawn in front of the customer | locked | open |
| AI character made on the spot | locked | open |
| AI relighting after the shot | locked | open |

## 12. Question for the PO

1. Which effect do you want to try first (film colors, smooth skin, sunlight, something else)?
