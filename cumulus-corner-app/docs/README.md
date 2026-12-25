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
| Sửa cửa sổ, menu của app trên Mac | `CumulusCorner/CumulusCorner/CumulusCornerApp.swift` |
| Xem khối nào được gọi khối nào | `BoothKit/Package.swift` |

Mỗi thư mục trong `BoothScreens/Steps/` có ba file: `<Bước>Panel.swift` là bảng bấm, `<Bước>Big.swift` là màn lớn, `<Bước>Text.swift` là câu chữ.

## Thêm một bước

1. Thêm một dòng trong `BoothCore/Flow/FlowStep.swift`. Chữ trong ngoặc kép là mã được lưu lại, đã dùng rồi thì không đổi nữa.
2. Đặt bước đó vào danh sách trong `BoothCore/Flow/Journey.swift`.
3. Bước có gì cần nhớ thì thêm một struct trong `BoothCore/Steps/<Bước>/` và một dòng trong `Flow/Choices.swift`.
4. Thêm thư mục `BoothScreens/Steps/<Bước>/` với ba file.
5. Bấm build. Xcode chỉ ra những chỗ còn thiếu trong `Shell/StepCatalog.swift`.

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

Đo GPU và thời gian từ lúc lưu file tới lúc có hình mới:

```bash
cd cumulus-corner-app/ShaderLab && swift run -c release ShaderLab --measure
```
