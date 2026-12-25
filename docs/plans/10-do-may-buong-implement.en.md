# Work steps: Measure which machine a booth needs

This file lists the steps for the measurement, in order. Each box is one finished, checkable piece of work. Tick a box in the same commit as its code.

- Plan (what and why): [`10-do-may-buong.en.md`](10-do-may-buong.en.md). If the two files disagree, the plan wins.
- Vietnamese version: [`10-do-may-buong-implement.md`](10-do-may-buong-implement.md) and [`10-do-may-buong.md`](10-do-may-buong.md). The two versions match section by section; whenever one changes, change the other in the same commit.
- Rules for agents: the "Rules for agents" section of [`08-app-buong-chup-implement.en.md`](08-app-buong-chup-implement.en.md).

At the start of every stage: open [`apple-docs.en.md`](../../cumulus-corner-app/docs/apple-docs.en.md), read the related pages again to see whether Apple changed anything, write down the day, and only then write code.

**Waiting for the PO's yes** to the three questions in section 10 of the plan before starting.

---

## Stage 1. Prepare the models (in the cloud, no Mac needed)

- [ ] Download the three models from their official pages, read the LICENSE file of each, write name, source, license and SHA-256 into `cumulus-corner-app/models/README.md`. The model files stay outside git.
- [ ] Convert MODNet and Robust Video Matting to Core ML at a fixed size, 16-bit numbers. Try two input sizes: 512 and 768 pixels.
- [ ] Compare the original and the converted result on a few drawn pictures; look again if they differ by more than 1 percent.

## Stage 2. See yourself in a scene (on the Mac)

- [ ] State the shader language version (4.1) in the shader engine, with a test.
- [ ] Move the camera work from its parked branch into the part `BoothCamera`. ShaderLab can use the camera as its source and asks for camera permission properly.
- [ ] The part `BoothMatte`, with the Vision version first.
- [ ] The compositing stage in `BoothRender`: scene, people, edge. Sliders for edge softness and color match.
- [ ] Tests use a fake camera that plays drawn pictures; nobody has to stand in front of the Mac.

**Done when**: the PO stands in front of the Mac, sees themselves in the scene, and it moves smoothly.

## Stage 3. Models inside Metal 4

- [ ] Check whether the PO's Mac has `metal-package-builder`, and whether a Metal package can be loaded while the app runs. If the Metal Toolchain must be downloaded, ask the PO first.
- [ ] Convert the models to Metal packages with `metal-package-builder` and run them in the Metal 4 command chain. If one cannot be converted or gives wrong results, write down why and measure with Core ML for now.
- [ ] Run the same model with Core AI and compare speed and delay with the Metal 4 way.
- [ ] A switch between Vision, MODNet and Robust Video Matting while the mirror runs.
- [ ] Two minutes per model, one comparison table. The PO looks at the edges and chooses.

## Stage 4. Everything together, then 20 minutes

- [ ] Depth in 1 of 3 pictures, light by depth, shadow, rim light.
- [ ] Scale to 5120 × 2880.
- [ ] The "Đo 20 phút" button, writing the numbers from section 5 of the plan.
- [ ] Run it twice on the MacBook Air M4.

## Stage 5. Conclusion

- [ ] Put the table and the conclusion into docx sections 3.4 and 3.10, and remove the word "ước" (estimate) wherever there is now a real number.
- [ ] Tell the PO plainly: which machine can be bought, and which number is still missing.
