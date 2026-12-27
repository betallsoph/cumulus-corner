# Các bước làm: App buồng chụp, phần 1

Tệp này ghi các bước làm phần 1 của app buồng chụp, theo thứ tự. Mỗi ô là một việc làm xong, kiểm được. Làm xong ô nào thì đánh dấu ô đó trong cùng commit với code.

- Kế hoạch (làm gì, vì sao): [`08-app-buong-chup.md`](08-app-buong-chup.md). Hai tệp nói khác nhau thì theo kế hoạch.
- Bản tiếng Anh: [`08-app-buong-chup-implement.en.md`](08-app-buong-chup-implement.en.md) và [`08-app-buong-chup.en.md`](08-app-buong-chup.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

---

## Luật cho agent

1. Chỉ làm đúng điều kế hoạch ghi, và chỉ làm giai đoạn đã được mở. Giai đoạn ghi "chờ PO chốt" thì chưa được bắt đầu. Chỗ nào kế hoạch không nói thì dừng ở đó và ghi thành câu hỏi.
2. Con số nào cũng nằm trong `Settings`. Số phút, số kiểu, số tờ lấy từ dữ liệu gói, không viết cứng.
3. Phần lõi không gọi đồng hồ hệ thống, không đụng camera, tệp hay mạng. Giờ hiện tại được đưa vào từ ngoài.
4. Bài kiểm dùng đồng hồ giả và camera giả. Không bỏ qua, không chạy lại, không nới bài kiểm để cho qua.
5. Mã vé, khóa thiết bị và ảnh khách không được vào nhật ký.
6. Không dùng emoji hay biểu tượng trên màn của khách. Câu chữ nằm một chỗ, đủ tiếng Việt và tiếng Anh.
7. Đổi hợp đồng thì sửa cùng lúc bản vi, bản en, OpenAPI, máy chủ giả và dịch vụ thật.
8. Không đổi mã định danh của app và tài khoản ký: macOS nhớ quyền camera theo hai thứ đó.
9. Tệp Swift mới bỏ đúng thư mục là Xcode tự nhận, không sửa tay danh sách tệp trong project.

## Mã nằm ở đâu

| Thư mục trong `cumulus-corner-app/` | Có gì |
|---|---|
| `BoothKit/` | Gói Swift chứa mọi khối của app: luật của phiên, các màn, đường hình. Chia thư mục theo [`09-khung-app.md`](09-khung-app.md) |
| `CumulusCorner/CumulusCorner/` | App trên máy Mac: chỉ mở app, mở cửa sổ và nối các khối |
| `BoothKit/Sources/BoothScreens/` | Các màn khách thấy, dùng chung cho cửa sổ trên Mac và app iPad |
| `CumulusCorner/CumulusPanel/` | App iPad, thêm ở giai đoạn 7. Chỉ có tệp mở app, phần còn lại ở `BoothKit/Sources/BoothPanel/` |

## Giai đoạn 0. Dọn project và tự kiểm trên GitHub

- [x] Bật Swift 6 cho cả ba phần của project. Hạ bản macOS thấp nhất xuống 27.0 nếu không dùng gì của 27.2.
- [x] Bật quyền camera, quyền gọi mạng ra và nhận mạng vào; ghi câu xin quyền camera và quyền mạng nội bộ.
- [x] Xóa danh sách mẫu `Item` của Apple.
- [x] Thêm gói `BoothKit` với một bài kiểm chạy được, nối vào app.
- [x] Thêm việc `booth-app` vào `.github/workflows/checks.yml`, chạy trên máy `xcode-27`: dựng app không ký, chạy bài kiểm. Phải thử coi bản Xcode ở đó có mở được project không.

**Xong khi**: GitHub chạy xanh, và app mở lên trên máy PO với một màn trống có tên buồng.

## Giai đoạn 0b. Khung các màn

Đi hết luồng bằng chuột trên máy Mac. Không camera, không mạng, không lưu, không đồng hồ.

- [x] Hai cửa sổ "Màn lớn" và "Bảng bấm" cùng đứng ở một bước.
- [x] Chín màn theo mục 7.3 của docx: nhập mã vé, chọn khung, chọn nền, nhân vật và dáng, chụp, chọn ảnh, mua thêm, đồng ý dùng ảnh, mời ra quầy. Menu "Màn" để nhảy tới màn bất kỳ.
- [x] Ô giữ chỗ dùng chung một kiểu, có hai nhãn: "Chưa chốt" cho chỗ còn bàn, "Làm sau" cho chỗ đã chốt mà chưa dựng. Ô nào cũng có một đoạn giải thích.
- [x] Giao diện theo trang mua vé. Hình là ô xám có chú thích, không dùng ảnh giả hay mã QR giả.
- [x] Một bài kiểm thứ tự các bước, một bài bấm từ màn đầu tới màn cuối rồi về lại.

**Xong khi**: PO bấm chạy trong Xcode và đi được từ nhập mã vé tới mời ra quầy.

## Giai đoạn 0c. Chụp thật và ghép khung (bản đầu)

Làm sớm vì tiệm một buồng cần hai thứ này trước nhất (docx mục 17). Chỉ làm phần nào hướng nào cũng cần; chỗ chưa chốt thì để một con số tạm và ghi ở ô giữ chỗ.

- [x] Khối `BoothCamera`: camera của Mac, iPhone, hoặc camera giả phát hình vẽ. Menu "Camera" để chọn; để tự chọn thì có iPhone là lấy iPhone.
- [x] Chụp ảnh ở cỡ lớn nhất camera cho, đúng chiều thật. Chụp hụt thì không tính vào số kiểu.
- [x] Màn lớn soi như gương, cắt đúng hình dạng ô ảnh của khung, nên khách thấy sao thì in ra vậy.
- [x] Máy tự đếm ngược rồi chụp hết tấm này tới tấm kia (PO chốt 26/12). Mỗi tấm 10 giây, số tạm, chưa chốt.
- [x] Camera bị ngắt thì báo trên màn lớn, 2 giây tìm lại một lần.
- [x] Khối `BoothSheets`: ghép ảnh vào khung thành tờ 1200 × 1800, 300 dpi, có vạch cắt ngắn ở hai đầu. Màn lớn hiện chính tờ đó.
- [x] Hai mẫu khung tạm: dải 4 ảnh in đôi, và tấm lớn một ảnh. Tệp tọa độ đang nằm trong `BoothSheets/Layouts/`; mở giai đoạn 1 thì dời qua `shared-contracts/layout/`.
- [x] Khối `BoothStore`: mỗi lượt khách một thư mục, có ảnh gốc và tờ in. Chưa tự xóa ảnh cũ.
- [ ] PO chụp thử bằng camera của Air và bằng iPhone, coi ảnh nào đẹp hơn, coi ảnh in có đúng khúc đã soi không.

**Xong khi**: PO chụp thử trên máy mình, mở thư mục thấy ảnh gốc và tờ ghép.

## Giai đoạn 1. Hợp đồng

**Chờ PO chốt** các câu ở mục 14 của kế hoạch.

- [ ] `packages.json` và schema: thêm `prints` gồm loại tờ (`strip-2x6`, `large-4x6`) và số tờ.
- [x] `CreateAddonOrderRequest`: thêm `sessionId` không bắt buộc và hai món `reshoot_1`, `reshoot_3` (chụp thêm 1 hoặc 3 tấm), giá và số tấm nằm trong `addons.json`; mỗi phiên trả tiền chụp lại một lần. Bảng nhân viên hiện đúng tên món.
- [ ] `tickets/redeem`: trả thêm `package`. Bản nháp nằm ở nhánh `booth-contract`; phần chụp lại trong nhánh đó là cách cũ, bỏ đi.
- [ ] Sửa `booth.md`, `booth.en.md`, OpenAPI, máy chủ giả bằng Go, dịch vụ thật bằng Node.js, bài kiểm hợp đồng.
- [ ] `shared-contracts/layout/`: schema và hai mẫu tạm (một cho dải 4 ô, một cho tấm lớn một ảnh).

**Xong khi**: các việc kiểm đang có trên GitHub vẫn xanh, trang mua vé không đổi gì, bảng nhân viên chỉ thêm tên món "Chụp lại".

## Giai đoạn 2. Phần lõi

**Chờ PO chốt** các câu ở mục 14 của kế hoạch.

- [ ] `SessionEngine`: nhận trạng thái, việc vừa xảy ra và giờ hiện tại; trả về trạng thái mới và danh sách việc cần làm (chụp, lưu, gọi máy chủ).
- [ ] Bảy bước ở mục 4 của kế hoạch, đủ các trường hợp hết giờ, tự điền ô trống, chưa chụp tấm nào, chụp lại vài tấm có trả tiền.
- [x] (26/12) Đồng hồ riêng cho từng bước, máy tự làm nốt khi hết giờ: `BoothCore/Flow/StepClock.swift` và `FlowModel+Time.swift`. Phần lõi chỉ đếm giây do app báo, nên bài kiểm không chờ giờ thật.
- [x] (27/12) Đồng hồ dừng khi mất iPad, chạy tiếp khi nối lại; lưu giờ còn lại chứ không lưu giờ hết hạn. Đang đếm ngược dở thì vẫn chụp xong tấm đó.
- [ ] Đọc gói và khung từ JSON; tính ảnh nào vào ô nào, tờ nào.
- [x] (27/12) Tin nhắn giữa Mac và iPad: lời chào có số bản, trạng thái phiên, lệnh có số riêng, ảnh nhỏ. Luật nằm ở `BoothCore/Messages/`, đường đi ở `BoothLink/`.
- [ ] Bài kiểm: năm gói đi hết phiên; hết giờ ở từng bước.
- [x] (27/12) Bài kiểm: lệnh trùng; lệnh sai bước; bản iPad cũ hơn một số và cũ hơn hai số.

**Xong khi**: `swift test` trong `BoothKit` qua hết, không bài nào chờ giờ thật.

## Giai đoạn 3. Camera và hình đơn giản

**Để sau.** Bản đầu của camera làm ở giai đoạn 0c; các ô chưa đánh dấu thì để sau.

- [x] `CameraSource` có hai bản: camera thật và camera giả phát ảnh mẫu.
- [ ] Ghi danh sách độ nét máy cho, chọn mức cao nhất chạy được 30 hình mỗi giây, hiện ở cửa sổ cài đặt.
- [x] Giành quyền Center Stage, tắt khi chụp.
- [ ] Canh camera không ra hình: 2 giây thì mở lại, ba lần thì báo.
- [x] Màn soi lật như gương; ảnh chụp lưu đúng chiều, lưu cả tấm gốc.
- [x] Tách nền bằng Vision, ghép cảnh bằng Metal 4, cho cả màn soi lẫn tấm ảnh. Ban đầu định ghép bằng Core Image rồi mới thay; bỏ bước đó vì khúc Metal 4 đã đo xong ở kế hoạch 10.
- [x] Kho cảnh: ảnh trong thư mục `Scenes`, chưa có ảnh thì ba cảnh vẽ bằng code. Màn "Chọn nền" bày hình thu nhỏ, bấm cái nào màn lớn đổi liền cái đó.
- [x] Khung nào trễ thì bỏ, không dồn lại.

**Xong khi**: PO mở app trên Air M4 thấy mình trước nền mẫu, cửa sổ cài đặt hiện số hình mỗi giây.

## Giai đoạn 4. Màn lớn và bảng bấm

**Chờ PO chốt** các câu ở mục 14 của kế hoạch.

- [ ] Màn lớn: bảy bước theo bảng ở mục 4 của kế hoạch, chạy toàn màn hình.
- [ ] Bảng bấm: bảy bước, giao diện theo trang mua vé (màu, viền, bóng, kiểu nút), nút cao từ 64, chữ từ 20.
- [x] (27/12) Bảng bấm mở thành cửa sổ thứ hai trên Mac, nói chuyện với phần lõi bằng đúng kiểu tin nhắn của iPad.
- [ ] Đủ tiếng Việt và tiếng Anh, đổi được giữa phiên.
- [ ] Phím tắt cho nhân viên: mở cài đặt, kết thúc phiên đang chạy.

**Xong khi**: đi hết một phiên bằng chuột trên máy Mac ở chế độ thử.

## Giai đoạn 5. Tờ in, lưu phiên, chạy tiếp

**Chờ PO chốt** các câu ở mục 14 của kế hoạch.

- [ ] Ghép tờ 1200 × 1800 từ ảnh gốc, khung, nền. Màn xem trước dùng chung đoạn ghép với tờ in.
- [ ] Bỏ thêm một mẫu khung (tệp tọa độ và tệp hình) vào thư mục là hiện ở màn chọn khung.
- [ ] Bài kiểm so tờ in với ảnh mẫu cho mọi mẫu khung.
- [x] SwiftData giữ phiên đang chạy, có số bản dữ liệu ngay từ đầu.
- [x] Mở lại app thì hỏi tiếp tục phiên dở; quá 30 phút thì tự hoàn tất phần trong gói.
- [ ] Ghi `session.json` ở cuối phiên. Xóa ảnh quá 30 ngày. Báo khi ổ còn dưới 20GB.
- [x] Bài kiểm tắt ngang ở từng bước rồi mở lại.

**Xong khi**: chụp xong mở thư mục thấy đúng số tờ của gói, tắt app giữa chừng không mất tấm nào.

## Giai đoạn 6. Nối máy chủ

Làm ngày 25/12, nằm ở khối `BoothServer`, hàng đợi trong `BoothStore` và thư mục `Shop/` của app. Những chỗ Claude tự chọn trong lúc làm được ghi là đề xuất ở mục 8 của kế hoạch.

- [x] `booth.json`: địa chỉ cổng API, khóa loại `booth`, số buồng, địa chỉ trang tải ảnh. Không có tệp thì app là bản chạy thử. Cửa sổ cài đặt và khóa trong Keychain làm sau.
- [x] Đổi mã vé, hiện đủ các lỗi trong hợp đồng, đếm giây khi bị khóa. Gói, số người và ngôn ngữ lấy từ vé.
- [x] Mã của lượt khách, buồng tự tạo; mã QR của nó nằm trên từng dải và hiện lớn ở màn cuối.
- [x] Gửi tờ đã ghép đi in, mã lệnh in cất trên ổ cứng trước lần gửi đầu tiên.
- [x] Mua thêm: chọn và coi giá trong buồng, trả ở quầy (đổi ngày 27/12); biết khi tiền về; không gọi được thì bước này nói rõ và phiên đi tiếp.
- [x] Chụp lại: mua ở bước chọn ảnh, ra quầy trả tiền, nhập lại mã vé cũ thì chụp đúng số tấm rồi tự về chọn ảnh (26/12, đổi ngày 27/12 theo kế hoạch 18).
- [x] Giao ảnh và tờ in để đẩy lên cloud, ảnh là JPEG không kèm nơi chụp.
- [x] Hàng đợi việc chưa gửi, gửi lại khi có mạng và sau khi mở lại app, không bao giờ in hai lần.
- [x] Bài kiểm với máy chủ giả cho mọi mục ở trên, và một lần gọi qua đường mạng thật.
- [ ] Chạy thử bằng tay với `dev-up.sh`, cả máy chủ giả lẫn dịch vụ thật.
- [ ] Thử in và giao ảnh khi đã có dịch vụ in, dịch vụ nhận ảnh và hai đường trong cổng API. Trước lúc đó chúng nằm chờ trong hàng đợi.

**Xong khi**: mua vé ở trang mua vé, nhập mã đó vào app, mua thêm, thấy thẻ hiện trên bảng nhân viên.

## Giai đoạn 7. App iPad

Làm sẵn ngày 27/12, chờ PO thêm phần iPad vào project.

- [ ] PO thêm phần iPad vào project từ mẫu App cho iOS của Apple, tên `CumulusPanel`. Các bước ở mục "Bảng bấm trên iPad" của [README](../../cumulus-corner-app/docs/README.md).
- [x] Hai máy tìm nhau bằng Bonjour, ghép cặp một lần bằng mã hiện trên màn lớn, đường nối được mã hóa: khối `BoothLink`.
- [x] Mất kết nối, nối lại, lệch bản: đúng như mục 6 của kế hoạch.
- [x] Cả app iPad là một màn `PanelRoot` trong khối `BoothPanel`: màn ghép, màn chờ, rồi các bước y như cửa sổ trên Mac. GitHub dựng thử khối này cho iPad giả lập mỗi lần đẩy code.
- [x] Hướng dẫn khóa iPad chỉ chạy app này, ở README.
- [ ] Bảng nhân viên báo khi iPad của buồng nào rớt.
- [ ] Chữ trên nút và danh sách dáng do máy Mac gửi qua, không nằm trong app iPad.
- [ ] Thử trên iPad giả lập của Xcode trước, iPad thật sau.

**Xong khi**: rút mạng iPad giữa lúc chụp thì đồng hồ dừng, cắm lại thì đi tiếp đúng bước.

## Giai đoạn 8. Đo trên máy thật

- [ ] Một phiên 20 phút trên Air M4: số hình mỗi giây, số khung rớt, bộ nhớ, mức nóng.
- [ ] Ghi kết quả và danh sách độ nét camera vào docx mục 3.10 và 5.9.
- [ ] Viết `cumulus-corner-app/docs/README.md` và bản tiếng Anh: cách chạy, cài đặt, mã nằm ở đâu.

## Kiểm lại

```bash
cd cumulus-corner-app/BoothKit && swift test
cd ../CumulusCorner && xcodebuild test -project CumulusCorner.xcodeproj -scheme CumulusCorner -destination 'platform=macOS'
```
