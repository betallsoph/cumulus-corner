# Work steps: The frame of the booth app

This file lists the steps for building the frame, in order. Each box is one finished, checkable piece of work. Tick a box in the same commit as its code.

- Plan (what and why): [`09-khung-app.en.md`](09-khung-app.en.md). If the two files disagree, the plan wins.
- Vietnamese version: [`09-khung-app-implement.md`](09-khung-app-implement.md) and [`09-khung-app.md`](09-khung-app.md). The two versions match section by section; whenever one changes, change the other in the same commit.
- Rules for agents: the "Rules for agents" section of [`08-app-buong-chup-implement.en.md`](08-app-buong-chup-implement.en.md).

---

## Stage 1. Move house, same picture

Customers and the PO see no difference. The existing code moves to its right place, and two spots that would break later are fixed (section 10 of the plan).

- [x] Rename the core part `BoothKit` to `BoothCore`, split into `Flow/` and `Booth/`. The package folder keeps the name `BoothKit`.
- [x] Steps carry a word as id, not a position number. The order is a separate list; a step does not know what comes before or after it.
- [x] What the customer chose is split per step (`BoothCore/Steps/`), not all piled into `FlowModel`. A new customer replaces the whole set instead of clearing items one by one.
- [x] Split `PanelUI` into `BoothDesign` (fonts, colors, buttons, placeholders) and `BoothScreens`.
- [x] `BoothScreens/Steps/`: nine folders, each with that step's panel screen, big screen and words. Shared words live in `Shell/`.
- [x] The `CumulusCorner` app keeps only starting the app and the two windows.
- [x] Tests move with their parts. The test that clicks through the whole flow stays the same, not one word changed.
- [x] `cumulus-corner-app/docs/README.md`: the "where to go to change what" table, test commands, how to open ShaderLab.

**Done when**: the old tests all pass, and pictures of the nine screens before and after are the same.

## Stage 2. ShaderLab

- [x] Part `BoothRender`: reads an effect's `.json`, compiles the shader from its source file at run time, runs one effect on one picture with Metal 4, returns the picture and the GPU milliseconds.
- [x] `Shared/`: what all shaders use, with short notes the PO can follow.
- [x] Package `ShaderLab` as in section 6 of the plan, opened from Terminal or from Xcode.
- [x] Three sample effects in `Drafts/`: `Grade`, `Grain`, `Vignette`. Every important line has a note, because the PO will read and change them.
- [x] A "Hiệu ứng mới" (new effect) button: asks for a name, creates the folder with two sample files that run right away.
- [x] Tests as in section 8 of the plan.
- [x] Measure on the PO's MacBook Air M4: from saving a file to the new picture, and GPU time of each sample at 1552 × 1552 and at 5120 × 2880.
- [x] Add this part to the `booth-app` job on GitHub. Add a reminder for `PATCH(` notes older than 90 days; it only reminds, it does not block.

**Done when**: the PO runs ShaderLab, moves a slider, changes a number in a `.metal` file, saves, and sees the picture change at once.

## Stage 3. The first effect in the booth

**Waiting for the PO** to choose an effect and to open the camera work again.

- [ ] Move the liked effect to `BoothRender/Effects/`, add a reference picture.
- [x] Bring the camera part from its own branch in as `BoothCamera`.
- [ ] The effect runs on the mirror picture, behind a switch.

## Stage 4. The shop server

Built on 25/12; what it does is stage 6 of [`08-app-buong-chup-implement.en.md`](08-app-buong-chup-implement.en.md).

- [x] Part `BoothServer`: settings file, one client, one door per need, all errors in one list.
- [x] Outbox in `BoothStore`: one small file per item, inside the folder of the visit.
- [x] Folder `Shop/` in the app connects the two; neither knows the other.
- [x] `ImportTests` checks what the new part may use.

## Commands

```
cd cumulus-corner-app/BoothKit && swift test
cd cumulus-corner-app/ShaderLab && swift run ShaderLab
```
