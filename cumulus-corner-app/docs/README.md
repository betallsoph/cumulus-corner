# App buồng chụp: muốn sửa gì thì vào đâu

English version: [`README.en.md`](README.en.md). Hai bản khớp nhau từng mục; sửa bản này thì sửa luôn bản kia trong cùng một lần commit.

Vì sao chia như vầy: [`docs/plans/09-khung-app.md`](../../docs/plans/09-khung-app.md). Sắp đụng tới shader, camera hay mô hình AI thì đọc [`apple-docs.md`](apple-docs.md) trước.

## Muốn làm gì thì vào đâu

| Muốn | Vào |
|---|---|
| Sửa chữ hay bố cục của một màn | `BoothKit/Sources/BoothScreens/Steps/<bước>/` |
| Sửa cái khách đã chọn ở một bước, hay luật nhỏ của bước đó | `BoothKit/Sources/BoothCore/Steps/<bước>/` |
| Đổi thứ tự các bước | `BoothKit/Sources/BoothCore/Flow/Journey.swift` |
| Thêm một bước | xem mục dưới |
| Sửa màu, phông, nút ở mọi nơi | `BoothKit/Sources/BoothDesign/` |
| Thử một hiệu ứng | `ShaderLab/Drafts/<Tên>/` |
| Sửa cách chạy shader trên GPU | `BoothKit/Sources/BoothRender/` |
| Sửa cách ghép người vô cảnh: viền, bóng, ánh sáng, hợp màu | `BoothKit/Sources/BoothRender/Live/Live.metal` |
| Đổi cách tách người khỏi nền | `BoothKit/Sources/BoothMatte/` |
| Sửa màn đo máy | `ShaderLab/Sources/ShaderLab/Mirror/` |
| Đổi camera, thật hay giả; cách chụp ảnh | `BoothKit/Sources/BoothCamera/` |
| Thêm một mẫu khung | bỏ một tệp `.json` vào `BoothKit/Sources/BoothSheets/Layouts/` |
| Sửa cách ghép ảnh vào khung | `BoothKit/Sources/BoothSheets/SheetComposer.swift` |
| Đổi chỗ cất ảnh, tên tệp | `BoothKit/Sources/BoothStore/` |
| Đổi số giây đếm ngược, số kiểu | `BoothKit/Sources/BoothCore/Steps/Shoot/Shooting.swift` |
| Sửa cách nối camera, khung, tệp vào luồng | `CumulusCorner/CumulusCorner/Studio.swift` |
| Sửa cửa sổ, menu của app trên Mac | `CumulusCorner/CumulusCorner/CumulusCornerApp.swift` |
| Xem khối nào được gọi khối nào | `BoothKit/Package.swift` |

Mỗi thư mục trong `BoothScreens/Steps/` có ba file: `<Bước>Panel.swift` là bảng bấm, `<Bước>Big.swift` là màn lớn, `<Bước>Text.swift` là câu chữ.

## Thêm một bước

1. Thêm một dòng trong `BoothCore/Flow/FlowStep.swift`. Chữ trong ngoặc kép là mã được lưu lại, đã dùng rồi thì không đổi nữa.
2. Đặt bước đó vào danh sách trong `BoothCore/Flow/Journey.swift`.
3. Bước có gì cần nhớ thì thêm một struct trong `BoothCore/Steps/<Bước>/` và một dòng trong `Flow/Choices.swift`.
4. Thêm thư mục `BoothScreens/Steps/<Bước>/` với ba file.
5. Bấm build. Xcode chỉ ra những chỗ còn thiếu trong `Shell/StepCatalog.swift`.

## Chụp thử

1. Mở project `CumulusCorner` trong Xcode, bấm Run. Lần đầu macOS hỏi quyền dùng camera, cho phép.
2. Muốn lấy iPhone làm camera: iPhone đăng nhập chung tài khoản Apple với Mac, khóa màn hình, để đứng yên gần Mac, camera sau quay về phía mình. Nên cắm dây.
3. Menu "Camera" cho chọn camera nào. Để "Tự chọn" thì có iPhone là lấy iPhone.
4. Đi tới màn "Chụp ảnh", bấm "Chụp". Sau đó chọn ảnh, màn lớn hiện tờ ảnh đúng như sẽ in.
5. Menu "Camera", "Mở thư mục ảnh": mỗi lượt khách một thư mục, có ảnh gốc và `sheet-1.png` cỡ 1200 × 1800.

Muốn chạy mà không mở camera: thêm `-fakeCamera YES` vào phần Arguments của scheme trong Xcode. Ảnh chụp thử không tự xóa, xóa tay trong thư mục đó.

## Mở ShaderLab

Cách dễ nhất là mở Terminal, vào thư mục `cumulus-corner-app/ShaderLab` rồi chạy:

```bash
swift run ShaderLab
```

- Chọn hiệu ứng ở bên trái, kéo thanh bên phải.
- Bấm "Mở thư mục" để tới file `.metal`. Sửa một con số, lưu, hình đổi liền.
- Viết sai thì app hiện số dòng bị lỗi và giữ hình cũ.
- "Hiệu ứng mới" tạo sẵn một thư mục có hai file chạy được.
- Ảnh mày mở chỉ được đọc, không bị chép vào repo.

Muốn mở bằng Xcode: đóng project `CumulusCorner` trước, vì Xcode không mở gói `BoothKit` ở hai cửa sổ cùng lúc. Sau đó mở `ShaderLab/Package.swift`, chọn `ShaderLab` ở thanh trên cùng rồi bấm Run.

Shader được dịch lúc app đang chạy, nên không cần tải thêm Metal Toolchain.

## Soi gương và đo máy

Đo thì mở bằng lệnh này, vì bản release chạy sát với app thật hơn:

```bash
swift run -c release ShaderLab
```

1. Bấm "Soi gương" ở cột bên trái, rồi "Mở camera". Lần đầu macOS hỏi quyền camera, mày bấm cho phép.
2. Đứng trước máy, coi tóc, tay, mắt kính có bị cắt lem không. Đổi mức tách nền và kéo thanh để so.
3. Bấm "Đo 2 phút" cho từng mức. Mức mày chọn thì bấm "Đo 20 phút".
4. "Mở thư mục kết quả" có một file `.md` để đọc và một file `.csv` ghi từng giây.

- Khỏi bấm gì cũng đo được: `swift run -c release ShaderLab --mirror=120` tự mở gương, đo cả ba mức, mỗi mức 120 giây, rồi tự tắt. Chỉ đo một mức thì ghi thêm tên mức: `--mirror=1200,balanced`. Tên mức là `fast`, `balanced`, `accurate`. Thêm chữ `fake` thì nó xài hình vẽ thay cho camera.
- Hình camera không lưu, không gửi đi đâu. Kết quả chỉ có con số, và thư mục kết quả không lên git.
- Chọn camera "Hình vẽ" thì chạy được mà không cần ai đứng trước máy.
- "Mở ảnh làm cảnh" để thay cảnh vẽ bằng một tấm ảnh thật.

## Chạy bài kiểm

Phần lõi và phần chạy shader:

```bash
cd cumulus-corner-app/BoothKit && swift test
```

ShaderLab và ba hiệu ứng nháp:

```bash
cd cumulus-corner-app/ShaderLab && swift test
```

App thật, có bài bấm từ màn đầu tới màn cuối. Đừng đụng chuột lúc nó chạy:

```bash
cd cumulus-corner-app/CumulusCorner && xcodebuild test -project CumulusCorner.xcodeproj -scheme CumulusCorner -destination 'platform=macOS'
```

Đo GPU, thời gian từ lúc lưu file tới lúc có hình mới, và chạy thử màn soi gương bằng hình vẽ:

```bash
cd cumulus-corner-app/ShaderLab && swift run -c release ShaderLab --measure
```
