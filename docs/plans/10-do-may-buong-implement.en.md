# Work steps: Measure which machine a booth needs

This file lists the steps for the measurement, in order. Each box is one finished, checkable piece of work. Tick a box in the same commit as its code.

- Plan (what and why): [`10-do-may-buong.en.md`](10-do-may-buong.en.md). If the two files disagree, the plan wins.
- Vietnamese version: [`10-do-may-buong-implement.md`](10-do-may-buong-implement.md) and [`10-do-may-buong.md`](10-do-may-buong.md). The two versions match section by section; whenever one changes, change the other in the same commit.
- Rules for agents: the "Rules for agents" section of [`08-app-buong-chup-implement.en.md`](08-app-buong-chup-implement.en.md).

At the start of every stage: open [`apple-docs.en.md`](../../cumulus-corner-app/docs/apple-docs.en.md), read the related pages again to see whether Apple changed anything, write down the day, and only then write code.

The PO chose on 25/12: Vision first, no model is downloaded.

---

## Stage 1. Write the code (in the cloud, GitHub's Mac builds it)

- [x] State the shader language version (4.1) in the shader engine.
- [x] Move the camera work from its parked branch into the part `BoothCamera`.
- [x] The part `BoothMatte`, with one shared door and the Vision version in three levels.
- [x] The compositing stage in `BoothRender`: scene, shadow, people, rim light, color match.
- [x] Scale to 5120 × 2880 with MetalFX.
- [x] ShaderLab gets a "Soi gương" (mirror) screen: camera, Vision level, sliders, and the buttons "Đo 2 phút" and "Đo 20 phút" that write the numbers from section 5 of the plan.
- [x] Tests use a fake camera that plays drawn pictures; nobody has to stand in front of the Mac.

**Done when**: GitHub is green. GitHub's Mac has no GPU for Metal 4, so it cannot check yet whether the picture comes out right.

## Stage 2. Run on the PO's Mac

- [x] Run every test, including the drawing tests GitHub skips, and fix what is wrong before merging.
- [x] The PO allows the camera, sits in front of the Mac and sees themselves in the scene.
- [x] Measure with the real camera: fast and balanced, 1 minute each. Accurate is out, because the Air reaches only 16 pictures per second with it. Balanced stays.
- [ ] The PO looks at hair, hands and glasses at the size of a print.

## Stage 3. Only if Vision's edges are not good enough

- [ ] Ask the PO before downloading a model. Read its LICENSE file, write name, source, license and SHA-256 into `cumulus-corner-app/models/README.md`. The model files stay outside git.
- [ ] Check whether the PO's Mac has `metal-package-builder`. If the Metal Toolchain must be downloaded, ask the PO first.
- [ ] Convert the model, run it in the Metal 4 command chain, compare with running it in Core AI.
- [ ] Add depth in 1 of 3 pictures and light by depth.

## Stage 4. Measure 5 minutes in one go

- [x] Run it for 5 minutes on the MacBook Air M4 with drawn pictures.
- [x] Measure the whole booth at work at once with `ShaderLab --booth`: mirror, photos, sheet, GIF, memory after ten visits.
- [x] Run it for 5 minutes with the real camera and a person in front, with smooth skin and the character's arm: 2.6% of the pictures were dropped.
- [x] Measure one minute again with the search for faces running on its own: 1 picture dropped.
- [ ] Repeat the 5-minute run.

## Stage 5. Conclusion

- [ ] Put the table and the conclusion into docx sections 3.4 and 3.10, and remove the word "ước" (estimate) wherever there is now a real number.
- [ ] Tell the PO plainly: which machine can be bought, and which number is still missing.
