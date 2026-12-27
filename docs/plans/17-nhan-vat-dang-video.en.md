# Plan: Characters, a pose game, smooth skin, a fast film

Extras in the booth, built ahead so they can be looked at. The PO asked for them on 27/12: "implement sẵn AI đồ vào xem đi, vô mấy phần phụ đồ luôn xem" ("put the AI things in already so I can see them, and the side parts too"). The steps are in [`17-nhan-vat-dang-video-implement.en.md`](17-nhan-vat-dang-video-implement.en.md).

Vietnamese version: [`17-nhan-vat-dang-video.md`](17-nhan-vat-dang-video.md). The two versions match section by section; whenever one changes, change the other in the same commit.

What says **PO decided** came from the PO. The rest is Claude's proposal and can change.

## 1. Summary

- Made with what macOS brings and our own shaders. No AI model is downloaded.
- Everything has a switch. A weak booth, or a shop that does not want it, turns it off, and customers see nothing of it.
- Only tried with drawn pictures and the fake camera so far. Real faces and real hair wait until the PO writes "đo đi" in daylight.

## 2. Switches for every booth

- The `booth.json` of a booth can have a list `features`. Without it the booth does everything the app can. With `[]` everything is off.
- The words: `character`, `pose-game`, `smooth-skin`, `video`.
- With a word the app does not know it still runs, and shows the word to staff in the "Máy chủ" menu.
- With both characters and poses off, their step disappears, and its time goes to choosing photos, because the customers paid for all the minutes.

## 3. A character next to the customers

- Customers choose at the step "Chọn nhân vật và dáng". The character is in the mirror at once, and in the print.
- Every character has two pictures: the **body** stands behind the customers and the **arm** lies in front of them, so it looks like a real arm around their shoulders.
- It works without a scene too: around the character stays the shop's own backdrop.
- The shop puts real pictures into the folder `Characters` on the booth's Mac, one folder per character named like "Gấu - Bear", with `body.png` and `arm.png` and a clear background. No new app is needed.
- While that folder is empty, the app uses two drawn characters, a bear and a cow.
- Clothes hanging behind the customers are cut out like a person. The PO said nothing hangs there in a real booth, so leave it (27/12); the app does nothing about it.

## 4. The pose game

- Customers choose one or more poses. Every photo gets the next one, and then they start again.
- While shooting, a half see-through figure lies over the mirror to copy, with how close they are in percent. From 75% the figure changes its color and the countdown drops to 3 seconds.
- Nobody has to: when the countdown ends, the booth shoots as always. There is no penalty.
- Only the directions of the arms count, so tall or small, near or far makes no difference. Of several people, the one who does it best counts.
- After every photo the customers get at least 3 seconds to move.
- The four poses are samples: arm around on the left, arm around on the right, both hands up, hands on hips.

## 5. Smooth skin

- One button at the background step. It always starts off, because nobody's face should be changed without them knowing.
- Only the skin of faces is smoothed. Eyes, eyebrows, lips, hair, clothes and the scene stay sharp.
- It is set to half strength. That number was never tried on a real face and will change.

## 6. The fast film and the GIF

- The two large packages (VIP Đêm and Thượng Lưu) already promise a time-lapse video, so the app now makes one.
- While shooting, the booth keeps a picture every half second, just as the customers see it in the mirror but not flipped. It plays 15 times as fast: 7 minutes of shooting become about 28 seconds.
- A line on the panel tells the customers that they are being filmed, because they may change clothes between two photos.
- When the film is finished, its few hundred small pictures are deleted. The film lies with the other digital files and is sent with them.
- **An old mistake is fixed:** the app sent GIFs marked as JPEG, so the service that uploads to the cloud refused them, and all digital files of that visit got stuck. Every file is now sent as what it is.

## 7. Later

**PO decided on 27/12:** "vậy 2 cái đó tạm skip đã, nhớ note lại" ("then skip those two for now, remember to note them"). The two are AI drawing (characters, scenes) and directional light. When the PO brings them up again, start here:

| What | Why not yet | Model that fits |
|---|---|---|
| AI draws characters and scenes | Apple's own function for it (`ImageCreator`) is discontinued from macOS 27. We would have to bring a model, about 16 GB, that needs about 13 GB of memory to run, so a 16 GB Mac mini is too small | FLUX.2 klein 4B, Apache 2.0, allowed for business |
| Directional light | It needs to know what is near and what is far. macOS does not offer that for pictures from a normal camera | Depth Anything 3 small, Apache 2.0, about 0.14 GB |
| AI relighting after the photo | No model found that is good and allowed for business | none |

Not usable because of their license: FLUX.2 klein 9B (not for business), Apple's DepthPro2 (research only), IC-Light (states no license).

Both need a download, and the PO has to agree before anything is downloaded.

## 8. What was measured

On the PO's MacBook Air M4, on power, with drawn pictures only:

| In the mirror | Pictures per second | GPU for one picture |
|---|---|---|
| Somebody in front of a scene | 30 | 11.3 ms |
| With the character's arm | 30 | 10.9 ms |
| With arm and smooth skin | 30 | 16.9 ms |

- A photo for print in front of a scene takes 186 ms, with arm and smooth skin 214 ms.
- With everything on, the pose game and the filming as well: still 30 pictures per second and none dropped. Finding one pose takes about 9 ms, about five times a second.
- Finding the people and their faces usually takes 22 to 29 ms, now and then 40 ms, while one picture only has 33 ms. No picture was dropped, but nothing is left over either. If real people are heavier than drawn ones, one of these has to be switched off.
- The app uses about 1.2 GB of memory and does not grow over ten visits in a row.

**With the real camera (evening of 27/12, the PO sitting close):** the numbers of the mirror are in plan 10, section 6. The three try-out photos show:

- The edge of the hair is clean, looked at in a small size.
- The cow's arm covered nose and mouth. Fixed: a customer's face always lies in front of the character's arm.
- The shoulder next to the white cow was washed out. Fixed: the light of the scene on a person's edge is limited.
- Four more photos after the fixes: the arm ends at the jaw, the shoulder has an edge, and the fingers of a spread hand are clear.
- Those photos showed one more thing, a white spot at the jaw. The likely reason is the scene coming through where the edge of the face and the arm are both half see-through. The arm now lies between the face and the scene; this still has to be looked at with the real camera.
- For somebody who sits close, the figure of the pose game covers half of the face. Customers stand further away, so this waits for people who really stand there.

## 9. Questions for the PO

1. Which packages get characters, the pose game and smooth skin? For now all of them do.
2. Who are the shop's characters? The bear and the cow are only drawn for now.
3. Which poses? The four in the app are samples.
4. Is filming from the start of the shooting step fine, or only while the countdown runs, to be more discreet?
