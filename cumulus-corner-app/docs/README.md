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
| Đổi cách dò khuôn mặt, để làm mịn da và để tay nhân vật không che mặt | `BoothKit/Sources/BoothFaces/`; phần làm mịn nằm trong `Live.metal` |
| Thêm một cảnh nền | bỏ ảnh vào thư mục `Scenes`, xem mục dưới |
| Sửa cách đọc kho cảnh, hay ba cảnh vẽ sẵn | `BoothKit/Sources/BoothScenes/` |
| Thêm một nhân vật | bỏ hình vào thư mục `Characters`, xem mục dưới |
| Thêm một dáng cho trò khớp dáng, đổi cách chấm điểm | `BoothKit/Sources/BoothCore/Steps/Character/Pose.swift` |
| Đổi độ dài hay cỡ của video tua nhanh | `BoothKit/Sources/BoothSheets/FastFilm.swift` |
| Thêm một tính năng tắt được theo từng buồng | `BoothKit/Sources/BoothCore/Booth/Feature.swift`, xem mục "Tắt bớt tính năng" |
| Sửa cách nối camera, tách người và vẽ hình, cho màn soi hay cho tấm ảnh | `BoothKit/Sources/BoothMirror/` |
| Sửa lúc nào màn soi có cảnh, lúc nào không | `CumulusCorner/CumulusCorner/SceneStage.swift` |
| Sửa màn đo máy | `ShaderLab/Sources/ShaderLab/Mirror/` |
| Đổi camera, thật hay giả; cách chụp ảnh | `BoothKit/Sources/BoothCamera/` |
| Thêm một mẫu khung | bỏ một tệp `.json` vào `BoothKit/Sources/BoothSheets/Layouts/`. `codes` là chỗ để mã QR |
| Sửa cách ghép ảnh vào khung | `BoothKit/Sources/BoothSheets/SheetComposer.swift` |
| Đổi chỗ cất ảnh, tên tệp, hay những gì hàng đợi giữ | `BoothKit/Sources/BoothStore/` |
| Sửa luật mở lại lượt đang dở sau khi máy tắt ngang | `BoothKit/Sources/BoothCore/Flow/SavedVisit.swift`; câu hỏi trên màn ở `BoothScreens/Shell/ResumePanel.swift` |
| Sửa cách cất và tìm lại lượt đang dở | `CumulusCorner/CumulusCorner/VisitKeeper.swift` |
| Sửa một lần gọi máy chủ của tiệm | `BoothKit/Sources/BoothServer/`: `Tickets`, `Extras`, `Prints`, `Media` |
| Đổi lúc nào gửi, lúc nào gửi lại | `CumulusCorner/CumulusCorner/Shop/Sender.swift` |
| Sửa cách nối vé, mua thêm và chụp lại vào luồng | `CumulusCorner/CumulusCorner/Shop/ShopLink.swift` |
| Sửa chỗ khách mua chụp lại | `BoothKit/Sources/BoothScreens/Steps/Select/ReshootPanel.swift`; luật ở `BoothCore/Steps/Select/ReshootChoice.swift` |
| Sửa lúc khách ra quầy trả tiền chụp lại rồi vô lại | `BoothCore/Flow/FlowModel+Away.swift`; tệp cất lượt chụp ở `BoothStore/AwayVisit.swift`; màn mời ra quầy ở `BoothScreens/Shell/AwayPanel.swift` |
| Sửa màn trả tiền của mua thêm | `BoothKit/Sources/BoothScreens/Shell/Paying.swift`; luật ở `BoothCore/Steps/Addons/Payment.swift` |
| Đổi một gói nghĩa là gì trong buồng | `BoothKit/Sources/BoothCore/Booth/PhotoPackage.swift`, theo `shared-contracts/data/packages.json` |
| Đổi số giây đếm ngược | `BoothKit/Sources/BoothCore/Steps/Shoot/Shooting.swift` |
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

## Thêm cảnh nền

1. Mở app buồng một lần, rồi tạo thư mục `Scenes` trong `~/Library/Containers/com.theCumulusBrand.CumulusCorner/Data/Library/Application Support/`.
2. Bỏ ảnh JPEG, PNG hay HEIC vào đó. Ảnh ngang, cạnh dài từ 2700 điểm ảnh thì in mới nét. App tự cắt phần thừa cho vừa khung.
3. Tên tệp là tên hiện trên bảng bấm: `Đồi chè - Tea hill.jpg` có đủ hai thứ tiếng, `Đồi chè.jpg` thì hai thứ tiếng cùng một tên. Thứ tự theo tên tệp, muốn xếp trước thì thêm số ở đầu.
4. Khách kế tiếp là thấy cảnh mới, không cần mở lại app. Có ảnh rồi thì ba cảnh vẽ sẵn không hiện nữa.

Không bỏ ảnh thật vào repo này, vì ai cũng xem được. Máy không có Metal 4 thì bảng bấm chỉ có phông của buồng.

## Thêm nhân vật

1. Tạo thư mục `Characters` cạnh thư mục `Scenes`. Mỗi nhân vật là một thư mục con, tên kiểu `Gấu - Bear`, giống cách đặt tên cảnh nền.
2. Trong đó bỏ `body.png` là cả người, và `arm.png` là cánh tay khoác vai khách. Không có `arm.png` thì nhân vật chỉ đứng sau lưng. Nền phải trong suốt, hai hình cùng một cỡ, cao từ 2400 điểm ảnh thì in mới nét.
3. Vẽ theo chiều máy ảnh nhìn: nhân vật đứng sát mép phải và cao bằng tấm ảnh, tay đưa qua trái, bàn tay cao chừng 42% tính từ dưới lên. Trong gương thì khách thấy nhân vật bên trái.
4. Khách kế tiếp là thấy. Có hình rồi thì gấu và bò vẽ tạm không hiện nữa.

## Chụp thử

1. Mở project `CumulusCorner` trong Xcode, bấm Run. Lần đầu macOS hỏi quyền dùng camera, cho phép.
2. Muốn lấy iPhone làm camera: iPhone đăng nhập chung tài khoản Apple với Mac, khóa màn hình, để đứng yên gần Mac, camera sau quay về phía mình. Nên cắm dây.
3. Menu "Camera" cho chọn camera nào. Để "Tự chọn" thì có iPhone là lấy iPhone.
4. Chọn cảnh ở màn "Chọn nền", màn lớn đổi liền. Đi tới màn "Chụp ảnh" là máy tự đếm ngược rồi chụp, tấm này xong tới tấm kia, đủ số kiểu thì tự qua chọn ảnh. Chọn ảnh xong, màn lớn hiện tờ ảnh đúng như sẽ in.
5. Menu "Camera", "Mở thư mục ảnh": mỗi lượt khách một thư mục, có ảnh gốc `photo-1`, ảnh có cảnh `photo-1-scene.jpg` và `sheet-1.png` cỡ 1200 × 1800.

Mỗi bước có đồng hồ riêng, hết giờ là app tự đi tiếp. Không muốn chụp đủ một gói thì thêm `-tryOut YES -shots 4 -countdown 3` vào phần Arguments: mỗi lượt 4 tấm, đếm 3 giây một tấm. Số tấm ít nhất phải bằng số ô của khung nhiều ô nhất, ghi ít hơn thì app tự nâng lên. Muốn coi nhanh thì thêm `-clockSpeed 10` vào phần Arguments, đồng hồ chạy nhanh gấp 10.

Đang dở lượt mà bấm Stop trong Xcode thì lần sau mở lên app hỏi làm tiếp không, y như lúc máy tắt ngang. Không muốn bị hỏi thì thêm `-forgetVisit YES` vào phần Arguments.

Muốn chạy mà không mở camera: thêm `-fakeCamera YES` vào phần Arguments của scheme trong Xcode. Ảnh chụp thử không tự xóa, xóa tay trong thư mục đó.

## Thử với máy chủ trên một máy Mac

Không có tệp `booth.json` thì app là bản chạy thử: gõ 6 số nào cũng vào được và không gửi gì đi. Có tệp thì app gọi máy chủ của tiệm. Mọi thứ chạy chung trên một máy Mac được.

1. Trong Terminal, đứng ở thư mục gốc của repo, chạy `./api-gateway/scripts/dev-up.sh`. Máy cần Go 1.27, Node từ 22.12, và đã chạy `npm ci` một lần trong `web/customer-portal/pos` và trong `web/staff-portal`. Lệnh này in ra link trang mua vé, link bảng nhân viên và hai lệnh của buồng giả. Đoạn chữ sau `CUMULUS_BOOTH_DEVICE_KEY=`, bỏ dấu nháy, là khóa của buồng. Lần nào chạy cũng ra khóa mới.
2. Tạo tệp `booth.json` trong `~/Library/Containers/com.theCumulusBrand.CumulusCorner/Data/Library/Application Support/`. Mở app một lần rồi mới có thư mục này.

```json
{
  "format": 1,
  "gateway": "http://127.0.0.1:8080",
  "deviceKey": "khóa ở bước 1",
  "booth": 1,
  "downloadPage": "https://example.com"
}
```

3. Mở lại app. Menu "Máy chủ" ghi "Gọi máy chủ 127.0.0.1". Tệp viết sai chỗ nào thì menu nói chỗ đó, và chưa sửa xong thì không ai vào được.
4. Mở ca ở bảng nhân viên, mua vé ở trang mua vé, rồi thu tiền ở bảng nhân viên. Mã 6 số trên vé mở buồng được một lần.
5. Mua ở bước mua thêm thì đơn hiện lên bảng nhân viên. Bấm "Chụp lại" ở bước chọn ảnh thì cũng vậy, nhưng buồng về màn đầu; thu tiền xong nhập lại mã vé cũ là chụp tiếp. Với máy chủ thanh toán giả thì đơn quét mã tự trả tiền sau 8 giây.
6. Menu "Máy chủ" đếm những việc chưa gửi xong. Dịch vụ in hay dịch vụ nhận ảnh số chưa chạy thì ảnh in và ảnh số nằm chờ ở đó. App cứ vài giây thử lại một lần, có chỗ nhận là gửi đi.

- Bỏ `downloadPage` cũng được. Lúc đó không có mã QR trên ảnh in và ở màn cuối, và không bán ảnh số.
- Muốn thử app không cần máy chủ thì thêm `-tryOut YES` vào phần Arguments của scheme, hoặc cất tệp đi chỗ khác.
- Cổng API nằm ở máy khác thì ghi địa chỉ máy đó, ví dụ `http://192.168.1.10:8080`. Lần đầu macOS hỏi có cho app dùng mạng nội bộ không, cho phép.
- Khóa này mở được máy chủ của tiệm, nên đừng bỏ `booth.json` vào git, tin nhắn hay hình chụp màn hình.
- Việc còn phải gửi nằm trong thư mục `to-send` của từng lượt khách; máy chủ nhận rồi thì tệp chuyển qua `sent`.

## Bảng bấm trên iPad

Chưa có iPad thì bảng bấm là cửa sổ trên máy Mac. Có iPad thì iPad hiện đúng mấy màn đó, máy Mac chỉ còn màn lớn.

### Thêm app iPad vào project, làm một lần

1. Mở project `CumulusCorner` trong Xcode. Bấm File, New, Target, chọn iOS, chọn App.
2. Đặt tên `CumulusPanel`. Team chọn như app cũ, Interface là SwiftUI, Language là Swift, Testing System là None, Storage là None. Bấm Finish.
3. Trong target `CumulusPanel`, mục General: phần Supported Destinations chỉ để lại iPad, Minimum Deployments là iOS 27.0, iPad Orientation chỉ chọn hai chiều Landscape, phần Frameworks, Libraries, and Embedded Content bấm dấu cộng rồi thêm `BoothPanel`.
4. Xóa `ContentView.swift`. Tệp `CumulusPanelApp.swift` chỉ còn:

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

5. Mục Info của target: thêm `Privacy - Local Network Usage Description`, ghi "Để nối với máy Mac trong buồng", và thêm `Bonjour services` có hai dòng `_cumulus-booth._tcp` và `_cumulus-pair._tcp`. Thiếu hai mục này thì iPad không tìm ra máy Mac.

Xong bước 2 là agent làm tiếp được ba bước còn lại.

### Ghép iPad với buồng, làm một lần cho mỗi iPad

1. iPad với máy Mac cùng một mạng. Mở app buồng trên Mac, mở app trên iPad. Máy nào hỏi quyền dùng mạng nội bộ thì cho phép.
2. Trên Mac, menu "Bảng bấm", bấm "Ghép iPad". Màn lớn hiện mã 6 số.
3. Trên iPad, chọn đúng số buồng rồi gõ mã đó. Mã sống 2 phút, sai 5 lần thì bấm "Ghép iPad" lại từ đầu.

Từ đó mở hai app lên là tự nối. Khi đang có iPad thì cửa sổ bảng bấm trên Mac không tự mở nữa.

- iPad rớt quá 3 giây thì đồng hồ dừng, màn lớn báo đang nối lại. Nối được là đi tiếp đúng bước.
- iPad hư giữa ngày: menu "Bảng bấm", bấm "Bỏ iPad, bấm trên máy này", rồi mở cửa sổ "Bảng bấm" trong menu Window.
- Đổi iPad qua buồng khác: ở màn chờ của iPad, giữ tay 3 giây lên tên buồng, rồi ghép lại.
- Hai app lệch nhau quá một bản thì cả hai màn báo gọi nhân viên. Lên bản mới cho cái cũ là hết.

### Khóa iPad chỉ chạy app này

Dùng Truy cập được hướng dẫn (Guided Access) có sẵn trong iPad. Apple chỉ ở [trang này](https://support.apple.com/111795).

1. Cài đặt, Trợ năng, Truy cập được hướng dẫn: bật lên, đặt mật mã riêng, chỉ nhân viên biết.
2. Mở app, bấm ba lần nút Home (iPad không có nút Home thì nút nguồn), bấm Bắt đầu.
3. Muốn thoát thì bấm ba lần nữa rồi gõ mật mã.

App tự giữ cho màn hình không tắt. iPad khởi động lại thì phải làm lại bước 2. Khi có Apple Business thì khóa được từ xa, khỏi bấm tay.

## Tắt bớt tính năng

Buồng nào yếu, hay tiệm không muốn một món nào đó, thì thêm dòng này vào `booth.json`. Không có dòng này thì mở hết, `[]` là tắt hết:

```json
"features": ["character", "pose-game", "smooth-skin", "video"]
```

`character` là nhân vật, `pose-game` là trò khớp dáng, `smooth-skin` là nút làm mịn da, `video` là video tua nhanh. Gõ sai một mã thì app vẫn chạy và nhắc trong menu "Máy chủ". Sửa xong phải mở lại app.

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

- Khỏi bấm gì cũng đo được: `swift run -c release ShaderLab --mirror=120` tự mở gương, đo cả ba mức, mỗi mức 120 giây, rồi tự tắt. Chỉ đo một mức thì ghi thêm tên mức: `--mirror=1200,balanced`. Tên mức là `fast`, `balanced`, `accurate`. Thêm chữ `fake` thì nó xài hình vẽ thay cho camera, `skin` thì làm mịn da bằng mức của app buồng, `arm` thì có cánh tay vẽ nằm trước người: `--mirror=300,balanced,skin,arm`.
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

Đo một buồng như đang có khách: dựng một tấm có cảnh nền, ghép tờ in, làm GIF mất bao lâu, lúc đó gương có giật không, thêm tay nhân vật, mịn da, trò khớp dáng với video thì nặng thêm bao nhiêu, và sau mười lượt khách thì ăn bao nhiêu bộ nhớ. Chừng năm phút, chỉ xài hình vẽ. Tính mua máy nào cho buồng thì chạy lệnh này trên máy đó trước:

```bash
cd cumulus-corner-app/ShaderLab && swift run -c release ShaderLab --booth
```
