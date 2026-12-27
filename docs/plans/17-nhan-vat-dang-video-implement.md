# Các bước làm: Nhân vật, trò khớp dáng, da mịn, video tua nhanh

Claude viết phần này ngày 27/12. Ô đã đánh dấu là làm xong, giữ lại để ai làm tiếp biết đã làm gì, theo thứ tự nào, kiểm ra sao.

- Kế hoạch (làm gì, vì sao): [`17-nhan-vat-dang-video.md`](17-nhan-vat-dang-video.md). Hai tệp nói khác nhau thì theo kế hoạch.
- Bản tiếng Anh: [`17-nhan-vat-dang-video-implement.en.md`](17-nhan-vat-dang-video-implement.en.md). Hai bản khớp nhau từng mục.

Mọi đường dẫn bên dưới tính từ `cumulus-corner-app/`.

## Luật cho agent làm tiếp

1. Thêm một tính năng khóa được thì thêm một mã trong `Feature.swift`. Mã nằm trong tệp trên máy của tiệm, nên không bao giờ đổi nghĩa.
2. Tính năng đang tắt thì không nạp mô hình, không hiện nút mờ.
3. Mã của nhân vật và dáng được lưu theo lượt khách, nên cũng không đổi.
4. Việc nào xài Vision thì phải chờ lượt ở `VisionMatte.turns`. Hai việc bắt đầu cùng lúc có thể làm app sập.
5. Ảnh in phải dùng đúng cách vẽ của gương (`Setting.look`), không thì in ra khác với cái khách thấy.
6. Ảnh quan trọng hơn GIF và video. Hai món đó hỏng thì ảnh vẫn phải đi.
7. Trước khi sửa shader, camera hay mô hình thì đọc docs mới nhất của Apple và ghi vô `docs/apple-docs.md`.

## Bước 1. Công tắc

- [x] `BoothCore/Booth/Feature.swift`, `BoothServer/BoothSettings.swift`: danh sách `features` trong `booth.json`, mã lạ thì đưa cho nhân viên coi.
- [x] `BoothCore/Flow/Journey.swift`, `StepClock.swift`: bỏ bước không có gì để chọn, dồn giờ qua bước chọn ảnh.

## Bước 2. Lớp hình phía trước và da mịn

- [x] `BoothRender/Live`: hình nằm trước mặt khách, cảnh nền trong suốt, da mịn.
- [x] `BoothFaces`: dò mặt, mắt, lông mày, môi. Nạp sẵn lúc mở app, vì lần đầu có thể mất hơn 3 giây.
- [x] Nút da mịn ở bước chọn nền.

## Bước 3. Nhân vật

- [x] `BoothScenes/CharacterCatalog.swift`: đọc thư mục `Characters`; `DrawnCharacter.swift`: gấu và bò vẽ tạm.
- [x] `BoothScenes/StagePicture.swift`: ghép cảnh với thân nhân vật thành một hình, tay thành hình riêng.
- [x] `SceneStage.swift` trong app: gương và ảnh in cùng một cách ghép.

## Bước 4. Trò khớp dáng

- [x] `BoothCore/Steps/Character/Pose.swift`: bốn dáng và cách chấm điểm. `Flow/FlowModel+Pose.swift`: khi nào rút giờ đếm.
- [x] `BoothPoses/PoseFinder.swift`: dò vai, khuỷu tay, cổ tay.
- [x] `BoothScreens/Steps/Character`: hình người mờ trên gương, bảng chọn nhân vật và dáng.

## Bước 5. Video tua nhanh

- [x] `BoothSheets/FastFilm.swift`: ghép hình thành MP4. `FilmReel.swift` trong app: nửa giây giữ một hình.
- [x] `DigitalFiles.swift` trong app: làm ảnh số, GIF và video một lần rồi gửi đi.
- [x] `BoothServer/Media.swift`: mỗi tệp được gửi đúng loại.

## Bước 6. Còn phải làm

- [x] Coi lần đầu trên camera thật (kế hoạch 17, mục 8).
- [x] Coi lại sau khi sửa tay nhân vật và viền vai, có cả ngón tay.
- [ ] Coi lại chấm trắng sát cằm, và nhận dáng lúc đứng xa.
- [ ] Chỉnh mức da mịn theo mặt thật.
- [ ] Hai khách đứng với nhân vật thì hơi chật, tay nhân vật chạm mặt người kế bên. Coi lại với người thật rồi mới dời.
- [ ] Mở video trên vài điện thoại Android coi màu có đúng không, mới coi bằng trình phát của Apple.
- [ ] Hình thật cho nhân vật của tiệm.
- [x] Dò mặt hỏng giữa chừng thì ảnh vẫn ra, chỉ là không mịn, và nhật ký có một dòng (`BoothMirror`).
- [ ] Trang mua vé không bán món mà buồng không làm được.

## Cách kiểm

- Bài kiểm: `swift test` trong `BoothKit` và `ShaderLab`, rồi bài kiểm của app. GitHub chạy hết mỗi lần đẩy code, trừ mấy bài cần Metal 4 thì phải chạy trên máy Mac thật.
- Coi bằng mắt: mở app không có `booth.json`, đi tới màn cuối. GIF với video nằm trong thư mục `digital` của lượt đó.
- Đo nặng nhẹ: `ShaderLab --booth`, cách chạy nằm trong `docs/README.md`.
