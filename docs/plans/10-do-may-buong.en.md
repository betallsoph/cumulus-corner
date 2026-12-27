# Plan: Measure which machine a booth needs

This file says how to measure on the MacBook Air M4 how strong a booth's machine must be, before money is spent. The work steps are in [`10-do-may-buong-implement.en.md`](10-do-may-buong-implement.en.md).

Vietnamese version: [`10-do-may-buong.md`](10-do-may-buong.md). The two versions match section by section; whenever one changes, change the other in the same commit.

- Source: `docs/cumulus-plan-context-global.docx`, sections 3.4 (which work runs on which block), 3.10 (the Air as test machine), 5.9 (Metal 4).
- Status: **the PO chose on 25/12: measure with Vision, which is already in the Mac, and download no model. Only if the edges are not good enough do we look further.** The other details in this file are Claude's proposal.

---

## 1. The question to answer

A booth's machine carries two very different kinds of work, so they are measured apart:

| Kind of work | When it runs | What decides |
|---|---|---|
| **A. The customer's mirror** | all the time, 30 pictures a second, the whole session | does each picture fit in 33 milliseconds, does it heat up and slow down |
| **B. Heavy AI after the shot** (characters, relighting) | once at a time, with the camera off | how many seconds the customer waits |

By the estimate in docx section 3.4, a Mac mini M6 can carry part A; part B is the reason for an M5 Max. Part A is measured first, because without it there is no booth. Part B comes later (section 7).

## 2. What to measure with

Continue ShaderLab, no third app. ShaderLab gets:

- **The camera as a source**, next to the test picture and the PO's photos.
- **Background removal and compositing**: the PO stands in front of the Mac and sees themselves in a scene, like a mirror. Sliders adjust the edge, color match and light. This is where it stops looking like a photo editor and starts looking like our booth.
- **A "Đo 20 phút" (measure 20 minutes) button**: runs in one go and writes a table of numbers.

Camera pictures are not saved and not sent anywhere. The result file holds only numbers.

## 3. What one picture goes through

1. Camera at 1552 × 1552, 30 pictures a second, straight to the GPU.
2. Separate people from the background, every picture.
3. Estimate depth, 1 in 3 pictures. **Not in this round**, because it needs a downloaded model.
4. Composite: scene, shadow, people, rim light, color match, light by depth (waits for step 3).
5. Color grade, film grain, dark corners (the three effects we have).
6. Scale to 5120 × 2880, the size of a Studio Display. The Air's screen is smaller, so this is drawn to memory and scaled down to show.

## 4. Background removal models

**This round uses Vision only** (the PO's choice of 25/12). The table is kept for later: if Vision's edges are not good enough, the next one is chosen from it.

| Model | License | Good at | Bad at |
|---|---|---|---|
| **Vision** (built into macOS) | free to use | nothing to prepare, runs on the Neural Engine | closed box, cannot go into the Metal 4 command chain |
| **MODNet** | Apache 2.0, models and code | small, made for portraits | looks at each picture alone, so edges may flicker |
| **Robust Video Matting** | GPL 3.0 | made for video, remembers the picture before, so edges are calm; also returns clean people colors; has a Core ML version | giving the app to others (franchise) means giving the app's code too |
| **BackgroundMattingV2** | MIT | compares with one photo of the empty booth, fits a booth with a fixed backdrop and lights | the camera must stay perfectly still, heavier |
| MatAnyone 2 | S-Lab license, unclear for business use | very clean edges | needs the person marked in the first picture, the official version runs offline. Dropped |
| BiRefNet, portrait version | MIT | sharp down to single hairs | too heavy for every picture. Kept in mind for printing |

Vision has three levels: fast, balanced, accurate. All three are measured. If accurate is still not good enough, the proposal is to try MODNet next, then Robust Video Matting (using it for real needs the PO's decision on the license), then BackgroundMattingV2.

Depth, later: Depth Anything V2 small, Apache 2.0, with a Core ML version from Apple (24.6 ms on M3 Max, 32.8 ms on M1 Max, on the Neural Engine).

When we get to a model of our own there are two ways to run it, and both will be measured:

- **Inside the Metal 4 command chain** (as the docx has it): convert the Core ML model to a Metal package and run it between the drawing stages, without waiting for the CPU. Apple states that the system **chooses by itself** between GPU and Neural Engine for each model; no setting to choose it was found.
- **Core AI**, new in macOS 27: lets us choose where a model runs and has its own inspection tools. But it takes the older Metal command queue (`MTLCommandQueue`), and no document was found that says it takes the Metal 4 queue, so joining it to our chain may cost one extra wait.

## 5. Which numbers

One line per second, summarised at minutes 1, 2, 5, 10 and 20:

- Pictures per second, dropped pictures.
- Milliseconds of each stage in section 3, the middle value and the slowest in 100 pictures.
- Delay from the camera's shot to the picture on screen. Above 100 milliseconds a mirror feels sluggish.
- Whether the model ran on the GPU or the Neural Engine, because the system chooses. Seen with Metal System Trace in Instruments.
- The heat level macOS reports (nominal, fair, serious, critical).
- Memory in use.

Each Vision level runs once for 2 minutes to compare. The chosen one runs for 5 minutes in one go (decided by the PO on 25/12 instead of 20 minutes: the machine to buy has a fan, so the numbers of a cool machine are the ones to use). Hair, hands and glasses are judged by the PO's eyes.

Conditions: on the charger, other apps closed, full screen brightness, on a hard table, room temperature written down. If two runs differ a lot, run again.

## 6. What the numbers decide

| The Air M4 on part A | Means |
|---|---|
| A steady 30 for all 5 minutes, with time left for depth | The mirror is no reason to buy a big machine. An M5 Max is certainly more than enough, a Mac mini M6 very likely enough too. Choose by part B |
| 30 at first, then drops with heat | Expected of an Air, which has no fan; the Mac mini and Mac Studio have one. Use the numbers from before it got hot |
| Below 30 from the start | Find the stage that eats most, make it lighter, measure again. Only when nothing helps think of a bigger machine |

Going from the Air to another machine is only an estimate, and **one factor must not be used for everything**. Since M5, every GPU core has an AI accelerator that M4 lacks: Apple says M5 Pro and M5 Max have over 4 times the AI power of the same M4 class, but only about 20 percent more for drawing. So drawing stages and AI stages are converted separately. A stage that ran on the Neural Engine is converted separately too.

Before buying for the whole shop, this same measurement must run on a real machine of that model, for example a borrowed one, or by buying one first.

**Numbers so far (late 25/12, Air M4, balanced level, drawn pictures, 5 minutes):** a steady 30, nothing dropped, minute 5 the same as minute 1 (Vision 19.8 ms, GPU 14.8 ms), no heat. That is the first row of the table. A Mac mini M4 has the same chip and a fan, so it is very likely enough for part A. It still has to run with the real camera and a person in front of it.

**The whole booth at work at once (evening of 26/12, Air M4, drawn pictures):** the command `ShaderLab --booth` runs the mirror and does everything one visit needs, a photo every 10 seconds, 12 megapixels each.

| Work | Takes (middle / slowest) |
|---|---|
| One finished photo with a scene | 0.34 / 0.42 s |
| Draw the sheet and write the file for the printer | 0.13 s |
| Copy 8 digital photos for the phone | 0.43 s |
| Make the GIF | 0.08 s |

- The mirror meanwhile: 29.9 pictures per second, 5 dropped in 78 seconds, 29 in the worst second.
- The app's memory: about 1.2 GB at most, and no growth over ten visits in a row. All five services of the shop together hold about 0.35 GB when no customers are there (measured on GitHub's Mac).
- The new edge still gives a steady 30 for 5 minutes without heat; the GPU needs 20.5 ms for a picture, before it was 14.8 ms.
- Drawn photos have less detail than real ones, so opening, saving and the GIF will take a little longer in real life.

Before buying a machine, run this command on that machine.

**Measured with the real camera (evening of 27/12, Air M4, the PO in front of it, room light, on battery):** the built-in camera, pictures of 1552 × 1552.

| | Fast, 1 minute | Balanced, 1 minute | Balanced with smooth skin and the character's arm, 5 minutes |
|---|---|---|---|
| Pictures per second | 30 | 30 | 29.4 in the first minute, 28.6 in the last |
| Pictures dropped | 0 | 0 | 232, about 2.6% |
| Vision (ms, typical / slowest) | 20.7 / 34.7 | 19.2 / 23.1 | about 31 / 57, with the search for faces |
| GPU for one picture (ms) | 18.0 / 28.0 | 17.3 / 22.3 | about 17 / 23 |
| From the camera to the screen (ms) | 117 / 153 | 137 / 155 | 145 to 173 |
| Memory | 995 MB | 964 MB | about 1 GB |

- The Mac did not get hot in any run.
- Balanced runs steadier than fast, so the mirror stays on balanced.
- Smooth skin drops pictures, more of them towards the end, because the mirror waited for the search for faces before drawing.

**Measured again with the search for faces running beside the mirror (same evening, one minute, this time on power):** balanced with smooth skin and the character's arm, a steady 30 pictures per second and 1 dropped. The first minute of the earlier run dropped 34.

| Work | Typical / slowest (ms) |
|---|---|
| Vision finds the people | 20.5 / 49.4 |
| Finding faces, beside the mirror | 25.5 / 30.0 |
| GPU for one picture | 16.6 / 22.7 |
| From the camera to the screen | 143 / 193, of which the camera alone takes 77 / 94 |

- The delay to the screen is above the mark of 100 ms in section 5, but more than half of it is in the camera, where the app cannot save anything. First see whether the PO and customers notice it, then decide about the rest.
- The 5-minute run has not been repeated since the fix.

## 7. Part B later, and why

Which models make characters and relight photos is not decided, and "does the cheap package get AI relighting" is still open (docx 1.6). Once decided: run it once on the Air, count the seconds, and divide as in docx section 3.10.

## 8. Which part of the app frame

As in [`09-khung-app.en.md`](09-khung-app.en.md):

- `BoothCamera`: brought back from its parked branch, because now it is needed.
- `BoothMatte`, a new part: background removal and depth. All models stand behind one door, so changing the model touches nothing else. Vision and Core ML live only in this part.
- `BoothRender`: gains the compositing stage. The booth app will reuse it as it is.
- Model files do not go into git, they are too big. The repo only holds each file's name, source, license and checksum.

## 9. Not in this part

The booth app is not touched, nothing is printed, no photo is saved, no AI character.

## 10. Questions for the PO

1. A scene to test with: do you have a landscape photo of Đà Lạt you took yourself, at least 3000 pixels wide? If not, a scene drawn in code will do for now.

Answered on 25/12: build the measurement, use Vision first, download no model yet.

## 11. What Apple's documentation, read on 25/12, changes in this plan

Page by page in [`apple-docs.en.md`](../../cumulus-corner-app/docs/apple-docs.en.md).

| Apple says | We do |
|---|---|
| The shader language is at version 4.1 with macOS 27 | State the version in the shader engine, so a new Xcode does not change how shaders are compiled |
| Version 4.1 reads several pixels at once and can read past the edge safely | Use it for soft edges and shadows, the two stages that read the most pixels |
| macOS 27 fixes a bug where reading at a picture's edge gave black | Keep macOS 27 as the lowest version, as it is now |
| WWDC26 shows a small color matching network running inside the drawing chain | Noted for matching people to the scene. Measure the plain version first |
| Xcode can look inside a model layer by layer | Used when a converted model gives wrong results |

## 12. Sources

Read on 25/12/2026: [Robust Video Matting](https://github.com/PeterL1n/RobustVideoMatting), [BackgroundMattingV2](https://github.com/PeterL1n/BackgroundMattingV2), [MODNet](https://github.com/ZHKKKe/MODNet), [MatAnyone 2](https://github.com/pq-yang/MatAnyone2), [BiRefNet portrait](https://huggingface.co/ZhengPeng7/BiRefNet-portrait), [Apple's Core ML version of Depth Anything V2](https://huggingface.co/apple/coreml-depth-anything-v2-small), [running a model in the Metal 4 command chain](https://developer.apple.com/documentation/metal/running-a-machine-learning-model-on-the-gpu-timeline), [Core AI](https://developer.apple.com/documentation/coreai). Read each LICENSE file again when downloading.
