# Steps: Characters, a pose game, smooth skin, a fast film

Claude wrote this part on 27/12. A ticked box is done and stays here so whoever continues knows what was done, in which order, and how it is checked.

- Plan (what and why): [`17-nhan-vat-dang-video.en.md`](17-nhan-vat-dang-video.en.md). If the two files disagree, follow the plan.
- Vietnamese version: [`17-nhan-vat-dang-video-implement.md`](17-nhan-vat-dang-video-implement.md). The two versions match section by section.

All paths below start at `cumulus-corner-app/`.

## Rules for an agent who continues

1. A new feature that can be switched off gets a word in `Feature.swift`. The word lies in a file on the shop's Macs, so it never changes meaning.
2. A feature that is off loads no model and shows no grey button.
3. The ids of characters and poses are saved with a visit, so they never change either.
4. Everything that uses Vision waits for its turn at `VisionMatte.turns`. Two that start at the same time can crash the app.
5. A print uses the same look as the mirror (`Setting.look`), or it does not match what the customers saw.
6. Photos matter more than the GIF and the film. When those two fail, the photos still go.
7. Before changing shaders, camera or models, read Apple's latest docs and write it down in `docs/apple-docs.en.md`.

## Stage 1. Switches

- [x] `BoothCore/Booth/Feature.swift`, `BoothServer/BoothSettings.swift`: the list `features` in `booth.json`; an unknown word is shown to staff.
- [x] `BoothCore/Flow/Journey.swift`, `StepClock.swift`: a step with nothing to choose is left out, and its time goes to choosing photos.

## Stage 2. The layer in front, and smooth skin

- [x] `BoothRender/Live`: a picture in front of the customers, see-through scenes, smooth skin.
- [x] `BoothFaces`: finds faces, eyes, eyebrows and lips. Loaded when the app starts, because the first time can take more than 3 seconds.
- [x] The smooth-skin button at the background step.

## Stage 3. Characters

- [x] `BoothScenes/CharacterCatalog.swift`: reads the folder `Characters`; `DrawnCharacter.swift`: the drawn bear and cow.
- [x] `BoothScenes/StagePicture.swift`: joins the scene and the character's body into one picture, the arm into another.
- [x] `SceneStage.swift` in the app: mirror and print are put together the same way.

## Stage 4. The pose game

- [x] `BoothCore/Steps/Character/Pose.swift`: the four poses and how they are scored. `Flow/FlowModel+Pose.swift`: when the countdown gets shorter.
- [x] `BoothPoses/PoseFinder.swift`: finds shoulders, elbows and wrists.
- [x] `BoothScreens/Steps/Character`: the see-through figure on the mirror, the panel for characters and poses.

## Stage 5. The fast film

- [x] `BoothSheets/FastFilm.swift`: joins pictures into an MP4. `FilmReel.swift` in the app: keeps one every half second.
- [x] `DigitalFiles.swift` in the app: makes the digital photos, the GIF and the film once, then they are sent.
- [x] `BoothServer/Media.swift`: every file is sent as what it is.

## Stage 6. Still to do

- [x] First look with the real camera (plan 17, section 8).
- [x] Look again after the fixes of the arm and the shoulder's edge, fingers included.
- [ ] Look again at the white spot at the jaw, and at finding poses from further away.
- [ ] Set the strength of smooth skin with real faces.
- [ ] Two customers next to a character have little room, its arm reaches the face of the nearer one. Look at it with real people before moving anything.
- [ ] Open the film on a few Android phones and look at the colors; only Apple's player was checked.
- [ ] Real pictures of the shop's characters.
- [x] When a face search fails during a visit, the photo still comes out, only without smooth skin, and the log has a line (`BoothMirror`).
- [ ] The ticket page does not sell what a booth cannot do.

## How to check

- Tests: `swift test` in `BoothKit` and `ShaderLab`, then the tests of the app. GitHub runs all of them on every push, except those that need Metal 4, which have to run on a real Mac.
- By eye: open the app without a `booth.json` and go to the last screen. The GIF and the film are in the folder `digital` of that visit.
- How heavy it is: `ShaderLab --booth`, see `docs/README.en.md`.
