# Booth app: where to go to change what

Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

Why it is split this way: [`docs/plans/09-khung-app.en.md`](../../docs/plans/09-khung-app.en.md). Before touching shaders, the camera or AI models, read [`apple-docs.en.md`](apple-docs.en.md) first.

## Where to go to change what

| To | Go to |
|---|---|
| Change words or layout of one screen | `BoothKit/Sources/BoothScreens/Steps/<step>/` |
| Change what the customer chose in a step, or a small rule of that step | `BoothKit/Sources/BoothCore/Steps/<step>/` |
| Change the order of the steps | `BoothKit/Sources/BoothCore/Flow/Journey.swift` |
| Add a step | see the section below |
| Change colors, fonts, buttons everywhere | `BoothKit/Sources/BoothDesign/` |
| Try an effect | `ShaderLab/Drafts/<Name>/` |
| Change how shaders run on the GPU | `BoothKit/Sources/BoothRender/` |
| Change how people sit in the scene: edge, shadow, light, color match | `BoothKit/Sources/BoothRender/Live/Live.metal` |
| Change how people are cut out | `BoothKit/Sources/BoothMatte/` |
| Change how faces are found, for smooth skin and for an arm that stays off faces | `BoothKit/Sources/BoothFaces/`; the smoothing itself is in `Live.metal` |
| Add a scene | put a picture into the folder `Scenes`, see below |
| Change how the scenes are read, or the three painted ones | `BoothKit/Sources/BoothScenes/` |
| Change how camera, people and drawing are joined, for the mirror or for a photo | `BoothKit/Sources/BoothMirror/` |
| Change when the mirror has a scene and when not | `CumulusCorner/CumulusCorner/SceneStage.swift` |
| Change the measuring window | `ShaderLab/Sources/ShaderLab/Mirror/` |
| Change the camera, real or fake, or how photos are taken | `BoothKit/Sources/BoothCamera/` |
| Add a frame | drop a `.json` file into `BoothKit/Sources/BoothSheets/Layouts/`. `codes` is where the QR code goes |
| Change how photos are put into a frame | `BoothKit/Sources/BoothSheets/SheetComposer.swift` |
| Change where photos are kept, their names, or what the outbox keeps | `BoothKit/Sources/BoothStore/` |
| Change how an unfinished visit goes on after the Mac went down | `BoothKit/Sources/BoothCore/Flow/SavedVisit.swift`; the question on the screens is in `BoothScreens/Shell/ResumePanel.swift` |
| Change how the running visit is kept and found again | `CumulusCorner/CumulusCorner/VisitKeeper.swift` |
| Change a call to the shop server | `BoothKit/Sources/BoothServer/`: `Tickets`, `Extras`, `Prints`, `Media` |
| Change when something is sent or sent again | `CumulusCorner/CumulusCorner/Shop/Sender.swift` |
| Change how ticket, extras and shooting again are connected to the flow | `CumulusCorner/CumulusCorner/Shop/ShopLink.swift` |
| Change where customers buy more shots | `BoothKit/Sources/BoothScreens/Steps/Select/ReshootPanel.swift`; its rules are in `BoothCore/Steps/Select/ReshootChoice.swift` |
| Change how customers leave to pay for more shots and come back | `BoothCore/Flow/FlowModel+Away.swift`; the file that keeps their visit is in `BoothStore/AwayVisit.swift`; the screen that sends them to the counter is `BoothScreens/Shell/AwayPanel.swift` |
| Change the paying screens of the extras | `BoothKit/Sources/BoothScreens/Shell/Paying.swift`; the rules are in `BoothCore/Steps/Addons/Payment.swift` |
| Change what a package means in the booth | `BoothKit/Sources/BoothCore/Booth/PhotoPackage.swift`, after `shared-contracts/data/packages.json` |
| Change the countdown | `BoothKit/Sources/BoothCore/Steps/Shoot/Shooting.swift` |
| Change how camera, frame and files are connected to the flow | `CumulusCorner/CumulusCorner/Studio.swift` |
| Change the windows or menu of the Mac app | `CumulusCorner/CumulusCorner/CumulusCornerApp.swift` |
| See which part may call which | `BoothKit/Package.swift` |

Every folder in `BoothScreens/Steps/` has three files: `<Step>Panel.swift` is the panel, `<Step>Big.swift` is the big screen, `<Step>Text.swift` holds the words.

## Adding a step

1. Add one line in `BoothCore/Flow/FlowStep.swift`. The word in quotes is an id that gets saved; once used, it never changes.
2. Put the step into the list in `BoothCore/Flow/Journey.swift`.
3. If the step has something to remember, add a struct in `BoothCore/Steps/<Step>/` and one line in `Flow/Choices.swift`.
4. Add the folder `BoothScreens/Steps/<Step>/` with its three files.
5. Build. Xcode points at what is still missing in `Shell/StepCatalog.swift`.

## Adding a scene

1. Open the booth app once, then make the folder `Scenes` in `~/Library/Containers/com.theCumulusBrand.CumulusCorner/Data/Library/Application Support/`.
2. Put JPEG, PNG or HEIC pictures in it. A wide picture with a long side of at least 2700 pixels prints sharp. The app cuts off what does not fit the frame.
3. The file name is the name on the panel: `Đồi chè - Tea hill.jpg` has both languages, `Đồi chè.jpg` the same name in both. They come in the order of the file names; a number in front moves one ahead.
4. The next customers see it, without starting the app again. Once there is a picture, the three painted scenes are gone.

No real photo goes into this repository, because anybody can see it. On a Mac without Metal 4 the panel only offers the booth's own backdrop.

## Adding a character

1. Make the folder `Characters` next to `Scenes`. Every character is a folder in it, named like `Gấu - Bear`, the same way as a scene.
2. Put in `body.png`, the whole figure, and `arm.png`, the arm around the customers. Without `arm.png` the character only stands behind them. The background has to be clear, both pictures have the same size, and from 2400 pixels in height they print sharp.
3. Draw it as the camera sees it: at the right edge and as high as the photo, with the arm to the left and the hand about 42% up from the bottom. In the mirror the customers see it on the left.
4. The next customers see it. Once there is a picture, the drawn bear and cow are gone.

## Taking test photos

1. Open the project `CumulusCorner` in Xcode and press Run. The first time macOS asks for the camera; allow it.
2. To use an iPhone as the camera: sign it in to the same Apple Account as the Mac, lock its screen, and stand it still near the Mac with the back camera facing you. A cable is recommended.
3. The "Camera" menu picks the camera. "Tự chọn" (automatic) takes an iPhone when there is one.
4. Pick a scene on the screen "Chọn nền"; the big screen changes at once. On the screen "Chụp ảnh" the booth counts down and shoots by itself, one photo after the other, and goes on to choosing when all poses are taken. Then pick photos; the big screen shows the sheet exactly as it will be printed.
5. Menu "Camera", "Mở thư mục ảnh" (open the photo folder): one folder per visit, with the original `photo-1`, the one with the scene `photo-1-scene.jpg`, and `sheet-1.png` at 1200 × 1800.

Every step has its own clock, and the app goes on by itself when the time is up. To skip most of a package, add `-tryOut YES -shots 4 -countdown 3` under Arguments: 4 photos per visit, 3 seconds before each. It takes at least as many photos as the frame with the most places needs, and the app raises a smaller number. To see the clock quickly, add `-clockSpeed 10` under Arguments: the clock runs 10 times as fast.

Press Stop in Xcode in the middle of a visit, and the next start asks whether to go on, just as after a power cut. To start without that question, add `-forgetVisit YES` under Arguments.

To run without opening a camera, add `-fakeCamera YES` under Arguments in the scheme in Xcode. Test photos are not deleted by themselves; delete them by hand in that folder.

## Trying it against the server on one Mac

Without the file `booth.json` the app is a try-out: any 6 digits open the booth and nothing is sent. With the file it talks to the shop server. Everything can run on the same Mac.

1. In Terminal, from the top folder of the repo, run `./api-gateway/scripts/dev-up.sh`. It needs Go 1.27, Node 22.12 or newer, and `npm ci` run once in `web/customer-portal/pos` and in `web/staff-portal`. It prints the links of the ticket page and the staff board, and two commands of a fake booth. The text after `CUMULUS_BOOTH_DEVICE_KEY=`, without the quotes, is the key of the booth. It is a new one every time.
2. Make the file `booth.json` in `~/Library/Containers/com.theCumulusBrand.CumulusCorner/Data/Library/Application Support/`. That folder is there once the app was opened.

```json
{
  "format": 1,
  "gateway": "http://127.0.0.1:8080",
  "deviceKey": "the key from step 1",
  "booth": 1,
  "downloadPage": "https://example.com"
}
```

3. Open the app again. The menu "Máy chủ" says "Gọi máy chủ 127.0.0.1". A mistake in the file is named there, and nobody gets in until it is right.
4. Open a shift on the staff board, buy a ticket on the ticket page and collect the money on the staff board. The 6-digit code on the ticket opens the booth once.
5. An order at the extras step shows up on the staff board. So does "Chụp lại" at the choosing step, but then the booth goes back to its first screen; once it is paid, the old ticket code goes on with the shooting. With the fake payment server a QR order is paid by itself after 8 seconds.
6. The menu "Máy chủ" counts what is not sent yet. While the print service or the service for the digital files is not running, the prints and the photos wait there. The app tries again every few seconds and sends them once those answer.

- `downloadPage` may be left out. Then there is no QR code on the print and on the last screen, and the digital upgrade is not for sale.
- To try the app without the server again, add `-tryOut YES` under Arguments in the scheme, or take the file away.
- For a gateway on another machine, write its address, for example `http://192.168.1.10:8080`. The first time macOS asks whether the app may reach the local network; allow it.
- The key opens the shop server, so never put `booth.json` into git, a chat or a picture of the screen.
- What is still to be sent is in the folder `to-send` of every visit; what the server has moves to `sent`.

## The panel on an iPad

Without an iPad the panel is a window on the Mac. With one, the iPad shows those same screens and the Mac keeps only the big screen.

### Adding the iPad app to the project, once

1. Open the project `CumulusCorner` in Xcode. File, New, Target, iOS, App.
2. Name it `CumulusPanel`. The same Team as the other app, Interface SwiftUI, Language Swift, Testing System None, Storage None. Finish.
3. In the target `CumulusPanel`, under General: keep only iPad under Supported Destinations, set Minimum Deployments to iOS 27.0, tick only the two Landscape boxes under iPad Orientation, and add `BoothPanel` with the plus under Frameworks, Libraries, and Embedded Content.
4. Delete `ContentView.swift`. All that `CumulusPanelApp.swift` keeps:

```swift
import BoothPanel
import SwiftUI

@main
struct CumulusPanelApp: App {
    var body: some Scene {
        WindowGroup { PanelRoot() }
    }
}
```

5. Under Info of the target: add `Privacy - Local Network Usage Description` with "Để nối với máy Mac trong buồng", and `Bonjour services` with the two lines `_cumulus-booth._tcp` and `_cumulus-pair._tcp`. Without these the iPad never finds the Mac.

After step 2 an agent can do the other three.

### Pairing an iPad with a booth, once per iPad

1. The iPad and the Mac are on the same network. Open the booth app on the Mac and the app on the iPad. Allow the local network wherever it is asked for.
2. On the Mac, menu "Bảng bấm", press "Ghép iPad". The big screen shows a 6-digit code.
3. On the iPad, pick the number of the booth and type that code. It lives for 2 minutes; after 5 wrong tries press "Ghép iPad" again.

From then on the two connect by themselves when both apps are open. While there is an iPad, the panel window on the Mac no longer opens by itself.

- After more than 3 seconds without the iPad the clock stops and the big screen says it is reconnecting. Then the visit goes on at the same step.
- The iPad breaks during the day: menu "Bảng bấm", press "Bỏ iPad, bấm trên máy này", then open the window "Bảng bấm" from the Window menu.
- Moving an iPad to another booth: on the iPad's waiting screen, hold a finger on the booth's name for 3 seconds, then pair again.
- When the two apps are more than one version apart, both screens ask for staff. Updating the older one solves it.

### Locking the iPad to this app

With Guided Access, which every iPad has. Apple explains it [here](https://support.apple.com/111795).

1. Settings, Accessibility, Guided Access: switch it on and set a passcode only staff know.
2. Open the app, press the Home button three times (the top button on an iPad without one), press Start.
3. To leave, press three times again and type the passcode.

The app keeps the screen on by itself. After the iPad restarts, step 2 has to be done again. With Apple Business the lock can be set from afar.

## Switching features off

For a weak booth, or a shop that does not want something, add this line to `booth.json`. Without it everything is on, and `[]` switches everything off:

```json
"features": ["character", "pose-game", "smooth-skin", "video"]
```

`character` is the character, `pose-game` the pose game, `smooth-skin` the button for smooth skin, `video` the fast film. With a word it does not know the app still runs, and says so in the menu "Máy chủ". Open the app again after a change.

## Opening ShaderLab

The easiest way is to open Terminal, go to `cumulus-corner-app/ShaderLab` and run:

```bash
swift run ShaderLab
```

- Pick an effect on the left, move the sliders on the right.
- "Mở thư mục" (open the folder) leads to the `.metal` file. Change a number, save, and the picture changes at once.
- After a mistake the app shows the line number and keeps the old picture.
- "Hiệu ứng mới" (new effect) makes a folder with two files that already work.
- A photo you open is only read, never copied into the repo.

To use Xcode: close the `CumulusCorner` project first, because Xcode does not open the `BoothKit` package in two windows at once. Then open `ShaderLab/Package.swift`, choose `ShaderLab` in the top bar and press Run.

Shaders are compiled while the app runs, so the separate Metal Toolchain download is not needed.

## The mirror and measuring

To measure, start it with this command, because a release build runs closer to the real app:

```bash
swift run -c release ShaderLab
```

1. Click "Soi gương" (mirror) in the left column, then "Mở camera" (open the camera). The first time macOS asks for the camera; allow it.
2. Stand in front of the Mac and look at hair, hands and glasses. Change the cut-out level and move the sliders to compare.
3. Click "Đo 2 phút" (measure 2 minutes) for every level. For the level you choose, click "Đo 20 phút" (20 minutes).
4. "Mở thư mục kết quả" (open the results folder) has a `.md` file to read and a `.csv` file with one line per second.

- It also measures without a click: `swift run -c release ShaderLab --mirror=120` opens the mirror, takes all three levels for 120 seconds each, then quits. For one level only, add its name: `--mirror=1200,balanced`. The names are `fast`, `balanced`, `accurate`. With `fake` it uses the drawn pictures instead of the camera, with `skin` it smooths skin as much as the booth app, and with `arm` a drawn arm lies in front of the people: `--mirror=300,balanced,skin,arm`.
- Camera pictures are not saved and not sent anywhere. Results hold only numbers, and the results folder does not go into git.
- With the camera "Hình vẽ" (drawn pictures) it runs without anyone in front of the Mac.
- "Mở ảnh làm cảnh" (open a photo as the scene) replaces the drawn scene with a real photo.

## Running the tests

The core and the part that runs shaders:

```bash
cd cumulus-corner-app/BoothKit && swift test
```

ShaderLab and the three draft effects:

```bash
cd cumulus-corner-app/ShaderLab && swift test
```

The real app, including the test that clicks from the first screen to the last. Leave the mouse alone while it runs:

```bash
cd cumulus-corner-app/CumulusCorner && xcodebuild test -project CumulusCorner.xcodeproj -scheme CumulusCorner -destination 'platform=macOS'
```

Measure the GPU, the time from saving a file to the new picture, and try the mirror with drawn pictures:

```bash
cd cumulus-corner-app/ShaderLab && swift run -c release ShaderLab --measure
```

Measure one booth as if customers were in it: how long a photo with a scene, the sheet and the GIF take, whether the mirror stutters meanwhile, what an arm in front of people, smooth skin, the pose game and the film cost, and how much memory it needs after ten visits. About five minutes, drawn pictures only. Run it on any Mac before buying it for a booth:

```bash
cd cumulus-corner-app/ShaderLab && swift run -c release ShaderLab --booth
```
