# Kế hoạch: Khung của app buồng chụp

Tệp này nói app buồng chụp (`cumulus-corner-app/`) chia thư mục ra sao, khối nào được gọi khối nào, và luật để sửa liên tục mà không rối. Các bước làm nằm ở [`09-khung-app-implement.md`](09-khung-app-implement.md).

Bản tiếng Anh: [`09-khung-app.en.md`](09-khung-app.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc: `docs/cumulus-plan-context-global.docx`, mục 4.7, 4.10, 5.9. App làm gì thì theo [`08-app-buong-chup.md`](08-app-buong-chup.md); code nằm ở đâu thì theo tệp này.
- Tình trạng: PO nói ngày 25/12: app sẽ phát triển theo kiểu cập nhật liên tục, chắp vá liên tục, nên phải có khung và chia thư mục kỹ trước; và muốn thử Metal shader. PO dặn thêm: khung phải cập nhật, mở rộng liên tục được mười năm (mục 10). Cách chia bên dưới là của Claude.

---

## 1. Khung này lo chuyện gì

Chắp vá nhiều thì hỏng ở bốn chỗ quen thuộc. Khung chặn từng chỗ:

| Hỏng kiểu gì | Khung chặn ra sao |
|---|---|
| Sửa màn này, màn kia hư theo | Mỗi màn, mỗi hiệu ứng một thư mục riêng. Khối nào được gọi khối nào ghi trong `Package.swift`, gọi sai là không dựng được |
| Đồ đang thử lọt vào buồng thật | Đồ thử nằm ở app khác (`ShaderLab`), hoặc nằm sau công tắc đang tắt |
| Đổi giá, đổi khung, đổi màu cũng phải ra bản mới | Mấy thứ hay đổi là tệp dữ liệu, không viết trong code |
| Vá tạm rồi quên, chồng lên nhau | Vá tạm phải ghi ngày và lý do; đồ mới thay đồ cũ thì xóa đồ cũ |

## 2. Bản đồ thư mục

Dòng ghi "sau" là chỗ đã dành sẵn, có code mới tạo thư mục. Không tạo thư mục rỗng.

```
cumulus-corner-app/
├── CumulusCorner/                     project Xcode, chỉ có phần vỏ
│   ├── CumulusCorner.xcodeproj
│   ├── CumulusCorner/                 app trên máy Mac của buồng
│   │   ├── CumulusCornerApp.swift     mở app, hai cửa sổ, nối các khối lại
│   │   ├── Studio.swift               nối camera, tờ in và tệp vào luồng
│   │   ├── Shop/                      nối máy chủ của tiệm vào luồng, gửi hết hàng đợi
│   │   ├── Panel/                     menu ghép iPad, hình nào gửi qua iPad
│   │   └── Assets.xcassets
│   ├── CumulusPanel/                  app iPad, chỉ có tệp mở app (chờ PO tạo trong Xcode)
│   ├── CumulusCornerTests/            kiểm mã định danh, quyền camera
│   └── CumulusCornerUITests/          bấm trọn luồng như khách
│
├── BoothKit/                          một gói Swift, mỗi khối một thư mục
│   ├── Package.swift                  khối nào được gọi khối nào
│   ├── Sources/
│   │   ├── BoothCore/                 luật của một phiên: không hình, không mạng, không tệp
│   │   │   ├── Flow/                  tên các bước, danh sách thứ tự, tới lui
│   │   │   ├── Steps/                 mỗi bước một thư mục: khách đã chọn gì, luật của bước đó
│   │   │   ├── Booth/                 buồng số mấy, ngôn ngữ, các gói, chạy thử hay chạy thật
│   │   │   ├── Settings/              con số và công tắc (sau)
│   │   │   └── Messages/              tin nhắn giữa Mac và iPad: khách bấm gì, máy Mac trả gì
│   │   ├── BoothDesign/               phông, màu, nút, ô giữ chỗ; không biết gì về phiên chụp
│   │   │   └── Fonts/
│   │   ├── BoothScreens/              mọi màn khách thấy
│   │   │   ├── Shell/                 khung chung của bảng bấm và màn lớn
│   │   │   └── Steps/                 mỗi bước một thư mục
│   │   │       ├── Ticket/            TicketPanel, TicketBig, TicketText
│   │   │       ├── Frame/
│   │   │       ├── Background/
│   │   │       ├── Character/
│   │   │       ├── Shoot/
│   │   │       ├── Select/
│   │   │       ├── Addons/
│   │   │       ├── Consent/
│   │   │       └── Done/
│   │   ├── BoothRender/               đường hình Metal 4
│   │   │   ├── Engine/                nạp hiệu ứng, chạy trên GPU
│   │   │   ├── Shared/                phần chung mọi shader đều dùng
│   │   │   ├── Effects/               hiệu ứng đã duyệt, mỗi cái một thư mục
│   │   │   └── Looks/                 bộ màu: nhiều hiệu ứng nối nhau (sau)
│   │   ├── BoothMatte/                tách người khỏi hình, bản thật và bản giả
│   │   ├── BoothFaces/                dò mặt, mắt, lông mày, môi, để làm mịn da
│   │   ├── BoothPoses/                dò vai, khuỷu tay, cổ tay, cho trò khớp dáng
│   │   ├── BoothMirror/               nối camera, tách người, vẽ hình: màn soi và tấm ảnh
│   │   ├── BoothScenes/               kho cảnh nền và nhân vật khách chọn
│   │   ├── BoothCamera/               camera thật (của Mac hay iPhone) và camera giả
│   │   ├── BoothSheets/               ghép tờ in, vẽ mã QR, làm GIF và video tua nhanh
│   │   ├── BoothStore/                tệp của từng lượt, hàng đợi của lượt đó, lượt đang dở
│   │   ├── BoothServer/               gọi gateway của tiệm: vé, mua thêm, in, ảnh số
│   │   ├── BoothLink/                 nối máy Mac với iPad: tìm nhau, ghép cặp, mã hóa, nối lại
│   │   └── BoothPanel/                cả app iPad: màn ghép, màn chờ, rồi các màn của BoothScreens
│   └── Tests/                         mỗi khối một thư mục bài kiểm, cùng tên
│
├── ShaderLab/                         app nhỏ để thử shader, không bao giờ vào buồng
│   ├── Package.swift
│   ├── Sources/ShaderLab/
│   └── Drafts/                        shader đang thử, mỗi cái một thư mục
│
└── docs/README.md                     muốn sửa gì thì vô đâu
```

## 3. Khối nào được gọi khối nào

Mũi tên đi một chiều, từ trên xuống. Không có vòng.

| Khối | Được gọi | Không được đụng |
|---|---|---|
| `BoothCore` | không gọi ai | giao diện, camera, mạng, tệp, giờ hệ thống |
| `BoothDesign` | không gọi ai | phiên chụp, giá tiền |
| `BoothScreens` | `BoothCore`, `BoothDesign` | camera, mạng, Metal. Hình sống được đưa vào từ ngoài |
| `BoothRender` | không gọi ai | giao diện, phiên chụp |
| `BoothMatte` | không gọi ai | giao diện, camera, vẽ hình. Chỉ nhận hình vô, trả người ra |
| `BoothFaces` | `BoothMatte` (để chờ lượt chạy Vision), `BoothRender` | giao diện, camera |
| `BoothPoses` | `BoothCore`, `BoothMatte` (để chờ lượt chạy Vision) | giao diện, camera, vẽ hình |
| `BoothMirror` | `BoothCamera`, `BoothFaces`, `BoothMatte`, `BoothRender` | giao diện, phiên chụp, tệp |
| `BoothScenes` | `BoothCore` | giao diện, Metal |
| `BoothCamera`, `BoothSheets`, `BoothStore`, `BoothServer`, `BoothLink` | `BoothCore`; riêng `BoothSheets` sau này thêm `BoothRender` | gọi lẫn nhau |
| `BoothPanel` | `BoothCore`, `BoothDesign`, `BoothLink`, `BoothScreens` | camera, tệp, máy chủ của tiệm |
| App `CumulusCorner`, `CumulusPanel` | tất cả | chứa luật hay hình vẽ: chỉ nối khối |
| `ShaderLab` | `BoothRender`, `BoothCamera`, `BoothMatte`, `BoothMirror`, `BoothScenes` | app buồng |

Khối nào có bản thật và bản giả (camera, máy chủ, iPad) thì hai bản đứng sau cùng một cửa. Chỉ có tệp mở app được chọn bản nào.

`BoothServer` và `BoothStore` không biết nhau. Hàng đợi nói còn phải gửi gì, khối máy chủ biết gửi cách nào, còn `Shop/Sender.swift` trong app lấy bên này giao bên kia.

## 4. Muốn làm gì thì vô đâu

| Muốn | Vô đâu |
|---|---|
| Sửa chữ, sửa bố cục một màn | `BoothScreens/Steps/<bước>/` |
| Thêm một bước | thêm tên bước trong `BoothCore/Flow/`, một thư mục trong `BoothCore/Steps/` và một trong `BoothScreens/Steps/`. Thiếu chỗ nào Xcode báo đỏ chỗ đó |
| Đổi thứ tự bước, bỏ bớt bước cho một gói | danh sách thứ tự trong `BoothCore/Flow/`, không đụng màn nào |
| Đổi màu, phông, kiểu nút cho cả app | `BoothDesign/` |
| Thử một hiệu ứng mới | `ShaderLab/Drafts/<Tên>/` |
| Đưa hiệu ứng đã ưng vào buồng | dời thư mục đó qua `BoothRender/Effects/` |
| Thêm khung ảnh, gói, giá | tệp dữ liệu trong `shared-contracts/`, không đụng code |
| Thêm cảnh nền | bỏ ảnh vào thư mục `Scenes` trên máy buồng, không đụng code |
| Đổi luật thời gian, số kiểu | `BoothCore/` |
| Sửa một lần gọi máy chủ của tiệm | `BoothServer/`, mỗi hợp đồng một tệp |
| Đổi lúc nào gửi, lúc nào gửi lại | `Shop/Sender.swift` trong app |
| Thêm một nút trên bảng bấm | thêm một lệnh trong `BoothCore/Messages/PanelCommand.swift`, và tăng `PanelVersion.current` nếu iPad bản cũ không hiểu |

## 5. Một hiệu ứng gồm những gì

Mỗi hiệu ứng là một thư mục có đúng hai tệp. Ví dụ `Drafts/Grain/`:

- `Grain.metal`: một hàm nhận ảnh vào, trả ảnh ra.
- `Grain.json`: mã của hiệu ứng (không bao giờ đổi), số bản của hiệu ứng, tên tiếng Việt và tiếng Anh, danh sách thanh kéo (mã, tên, nhỏ nhất, lớn nhất, mặc định), số bản của kiểu tệp.

Mọi hiệu ứng cùng một khuôn, nên nối cái nào trước cái nào sau cũng được:

- Ảnh vào, ảnh ra, một nhóm thông tin chung (cỡ ảnh, thời gian, độ phóng), một nhóm số lấy từ thanh kéo theo đúng thứ tự trong tệp `.json`.
- Màu vào và ra là màu tuyến tính trong Display P3, 16 bit. Việc đổi màu do `Engine` lo, hiệu ứng không tự đổi.
- Cỡ hạt, cỡ mờ tính theo phần trăm bề cao của ảnh, không theo điểm ảnh, để màn soi và tờ in ra giống nhau.
- Hiệu ứng không nhớ gì giữa hai khung hình. Cái nào cần nhớ thì bàn riêng.

## 6. ShaderLab: chỗ thử shader

Một app nhỏ mở riêng trên máy Mac của PO:

- Bên trái là danh sách hiệu ứng, ở giữa là ảnh, bên phải là các thanh kéo tự sinh từ tệp `.json`.
- Sửa tệp `.metal` rồi lưu là ảnh đổi ngay, không phải dựng lại app. Viết sai thì hiện dòng lỗi, ảnh giữ bản chạy được gần nhất.
- Có một ảnh thử vẽ sẵn (dải màu, màu da, chữ). Mở được ảnh của PO; ảnh không bị chép vào repo.
- Giữ nút "Xem ảnh gốc" để so trước và sau. Có hiện GPU tốn bao nhiêu mili giây.
- Bản đầu có ba hiệu ứng mẫu để nghịch: chỉnh màu, hạt phim, tối góc. Đây là đồ thử, chưa phải chốt cho buồng.

Mở bằng Terminal (`swift run ShaderLab`) hoặc mở riêng `ShaderLab/Package.swift` trong Xcode. Không mở chung với project `CumulusCorner` được. Hình từ camera để bước sau, vì phần camera đang cất ở nhánh riêng; bản đầu vẽ ảnh đứng yên nên hạt phim chưa nhúc nhích.

Đo trên MacBook Air M4 ngày 25/12: lưu tệp tới lúc ảnh đổi khoảng 0,24 giây. GPU tốn 0,4 tới 0,9 ms mỗi hiệu ứng ở 1552 × 1552 và khoảng 2,3 ms ở 5120 × 2880 (cỡ màn 5K).

## 7. Luật chắp vá

1. **Mỗi lần sửa là một việc nhỏ**, một nhánh, GitHub chạy xanh mới gộp.
2. **Đồ mới lên buồng thì nằm sau công tắc**, mặc định tắt. PO ưng thì bật. Bật ổn rồi thì xóa công tắc và đồ cũ.
3. **Không chép ra bản thứ hai** rồi sửa trên bản chép (kiểu `ShootPanel2`). Thay thẳng cái cũ, git giữ lịch sử.
4. **Vá tạm phải có ghi chú** `PATCH(2026-12-25): vì sao, khi nào bỏ`. Trước mỗi bản đưa xuống buồng thì tìm chữ `PATCH(` mà dọn.
5. **Hay đổi thì để thành dữ liệu**: khung, nền, gói, giá, bộ màu, câu chữ của từng mùa.
6. **Tệp dữ liệu nào cũng có số bản.** App mới đọc được tệp cũ; lùi app về bản liền trước vẫn đọc được tệp mới, vì booth-agent có thể lùi bản (docx 4.10).
7. **Một tệp quá khoảng 300 dòng thì tách.**
8. **Không đổi** mã định danh của app và tài khoản ký.
9. Hư chỗ nào thì viết một bài kiểm cho chỗ đó trước khi vá.
10. **Đụng tới shader, camera hay mô hình AI thì đọc tài liệu mới nhất của Apple trước** (PO dặn 25/12, vì Apple đổi liên tục). Đọc trang nào, ngày nào, đổi gì trong cách làm thì ghi vào `cumulus-corner-app/docs/apple-docs.md`.

## 8. Bài kiểm

- `BoothCore`: thứ tự bước, luật.
- `BoothScreens`: bấm trọn luồng qua app thật.
- `BoothRender`: mọi hiệu ứng trong `Effects/` và ba bản mẫu trong `Drafts/` dựng được, chạy được trên ảnh thử, số thanh kéo khớp với shader; viết sai thì báo đúng dòng, không sập.
- Hiệu ứng đã duyệt có thêm một ảnh mẫu; ra khác ảnh mẫu là báo.
- Máy Mac của GitHub không có GPU chạy được Metal 4 (thấy ngày 25/12), nên mấy bài chạy shader ở đó bị bỏ qua và có in ra. Đụng tới shader thì phải chạy bài kiểm trên máy Mac thật trước khi gộp.

## 9. Chưa làm trong phần này

| Việc | Vì sao |
|---|---|
| Nối hiệu ứng vào màn soi của buồng | Cần camera; PO coi ShaderLab trước đã |
| Bộ màu (nối nhiều hiệu ứng), công tắc | Làm khi có hiệu ứng đầu tiên được duyệt |
| Mô hình tách nền chạy trong chuỗi lệnh Metal 4 | Phần riêng (docx 5.9). Từ 26/12 buồng tách nền bằng Vision, ghép cảnh bằng Metal 4 |
| Danh sách thay đổi của từng bản | Làm cùng booth-agent, lúc bắt đầu đưa bản xuống buồng |

## 10. Để sống được mười năm

Không ai viết được bộ code để yên mười năm. Trong mười năm đó Apple đổi macOS mười lần, camera và máy in đổi vài đời, có khối phải viết lại hẳn. Đích của khung là **viết lại một phòng mà không phải đập nhà**.

| Mười năm nữa cái gì đổi | Khung chịu ra sao |
|---|---|
| Apple đổi hoặc bỏ công cụ (Metal, camera, SwiftData) | Mỗi công cụ của Apple chỉ nằm trong một khối. `BoothCore` chỉ dùng Swift thuần nên không bị kéo theo |
| Đổi camera, máy in, đời Mac | Bản mới đứng sau cùng một cửa với bản cũ. Buồng nào xài máy gì là tệp cấu hình của buồng, trong code không có câu "nếu là buồng 1" |
| Thêm kiểu chụp mới, gói mới | Bước không biết trước nó và sau nó là ai. Thứ tự nằm ở một danh sách, mỗi gói có thể một danh sách khác |
| Thêm tiệm, vùng, thương hiệu, ngôn ngữ | Là dữ liệu. Câu chữ của mỗi bước nằm một chỗ, thêm ngôn ngữ là thêm cột |
| Buồng này bản mới, buồng kia bản cũ | Tin nhắn giữa Mac, iPad và gateway có số bản. Gặp trường lạ thì bỏ qua, không sập. Máy chủ hiểu cả kiểu cũ lẫn kiểu mới; mọi buồng qua kiểu mới rồi mới bỏ kiểu cũ (docx 4.10) |
| Khách quay lại lấy ảnh cũ | Ảnh thành phẩm lưu thành tệp ảnh thông dụng, mở được mà không cần app |
| Hiệu ứng cũ bị chỉnh lại | Hiệu ứng đã lên buồng mà đổi hình ra thì tăng số bản. Phiên đang dở vẫn chạy bản cũ tới lúc xong, sau đó mới xóa bản cũ |
| Người khác vào làm | Mỗi thư mục một việc, tên nói đúng việc, có bảng ở mục 4, lý do của mọi quyết định nằm trong docx |

Luật giữ khung khỏi mục dần:

1. **Tên và mã lưu ra ngoài thì không bao giờ đổi nghĩa**: mã bước, mã hiệu ứng, mã khung, mã gói. Lưu bằng chữ, không lưu bằng số thứ tự.
2. **App không giữ đồ quý.** Đơn, tiền, vé ở PostgreSQL, ảnh là tệp. Dữ liệu trong app chỉ là phiên đang dở, xóa đi vẫn mở tiệm được.
3. **Không thêm thư viện của người ngoài** nếu Apple đã có sẵn. Buộc phải thêm thì gói trong đúng một khối và ghi lý do.
4. **Mỗi năm một đợt nâng**, sau khi macOS và Xcode mới ra được vài tháng: làm trên nhánh riêng, chạy hết bài kiểm, lên một buồng trước. Không để dồn nhiều năm.
5. **Mỗi quý một buổi dọn**: công tắc đã bật ổn, ghi chú `PATCH(`, hiệu ứng không ai xài, code không ai gọi. GitHub nhắc khi có ghi chú `PATCH(` quá 90 ngày; chỉ nhắc, không chặn.
6. **Không dựng sẵn cho thứ chưa ai cần.** Chỉ chừa chỗ, tới lúc cần mới viết. Đồ dựng thừa cũng là thứ phải nuôi mười năm. Riêng tính năng nặng ở mục 11 thì PO đã chọn làm trước rồi khóa lại.

## 11. Một app cho mọi máy: máy yếu thì khóa bớt

PO chốt 26/12: app làm cho đủ tính năng, trên Mac mini thì khóa bớt, sau này có M5 Max thì mở ra. Cách làm bên dưới là đề xuất của Claude.

- Chỉ có **một app, một bản dựng**. Không có "bản mini" với "bản Max".
- Tính năng nào khóa được thì có một mã bằng chữ. Đang có bốn mã: `character`, `pose-game`, `smooth-skin`, `video`. Danh sách `features` trong `booth.json` ghi mã nào đang mở, không ghi thì mở hết. Đổi máy là đổi tệp này, không sửa code. Chi tiết nằm trong [kế hoạch 17](17-nhan-vat-dang-video.md).
- Khách thấy một tính năng khi đủ cả hai: **gói có bán** và **buồng có mở**. Trang mua vé cũng nhìn vào đó, để không bán thứ buồng không làm được.
- Khóa thì phải mất hẳn: không nạp mô hình vào bộ nhớ, không hiện nút mờ cho khách thấy tiếc.
- Mở một tính năng trên một loại máy khi đã đo trên đúng loại máy đó: soi gương vẫn đủ 30 hình một giây, và khách không phải chờ lâu hơn mức PO chấp nhận.
- Mỗi mô hình AI đứng sau một cửa, như `Matte` đang làm cho tách nền. Mấy tháng sau có mô hình tốt hơn thì thay đúng một khối.
- GitHub dựng và kiểm cả tính năng đang khóa, để nó không mục trong lúc chờ.

| Tính năng | Mac mini M4 | M5 Max |
|---|---|---|
| Soi gương đổi nền, khớp màu, viền sáng, bóng | mở (đã đo trên Air M4, bằng hình vẽ) | mở |
| Nền tự chụp, ảnh khách gửi, khung | mở | mở |
| Nhân vật làm sẵn, da mịn | mở (đã đo trên Air M4, bằng hình vẽ) | mở |
| Trò khớp dáng, GIF, video tua nhanh | mở, đã làm xong, đo lại với camera thật | mở |
| Nền AI vẽ sẵn lúc vắng khách | mở, đo lại khi làm xong | mở |
| Đánh sáng theo độ sâu lúc soi | chưa biết, phải đo | mở |
| Nền AI vẽ ngay trước mặt khách | khóa | mở |
| Nhân vật AI tạo tại chỗ | khóa | mở |
| AI đánh sáng lại sau khi chụp | khóa | mở |

## 12. Câu hỏi cho PO

1. Hiệu ứng đầu tiên mày muốn thử là gì (màu phim, da mịn, ánh nắng, hay gì khác)?
