# Kế hoạch: App buồng chụp, phần 1 (luồng khách bấm từ đầu tới cuối)

Tệp này là kế hoạch phần 1 của app buồng chụp (`cumulus-corner-app/`): từ lúc khách nhập mã vé tới lúc màn hình mời khách ra quầy. Các bước làm nằm ở [`08-app-buong-chup-implement.md`](08-app-buong-chup-implement.md).

Bản tiếng Anh: [`08-app-buong-chup.en.md`](08-app-buong-chup.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`, mục 3.1, 3.2, 3.10, 4.7, 4.10, 5.1 tới 5.10, 6.1 tới 6.3, 7.3, 7.6, 8.4, 13.7; hợp đồng đang có `shared-contracts/api/booth.md`.
- Tình trạng: **bản đề xuất**, Claude viết ngày 23/12, sau khi PO tạo project Xcode và chốt làm luồng khách bấm trước. PO dặn cùng ngày: chỗ chưa chốt thì bàn rồi mới làm. Đang được làm: giai đoạn 0 và khung các màn (giai đoạn 0b): đi hết luồng bằng chuột, chưa đụng camera, chỗ chưa chốt thì để ô giữ chỗ kèm lời giải thích. Giai đoạn 6 (nối máy chủ) làm ngày 25/12, phần chụp lại, đồng hồ từng bước và phần mở lại lượt đang dở làm ngày 26/12. Các giai đoạn khác để sau, chờ PO chốt mục 14.

**Cách đọc tệp này**

- **Đã chốt**: PO đã chốt. Agent không được đổi.
- **Đề xuất**: Claude gợi ý, PO chưa chốt. Con số tạm nào cũng nằm trong cài đặt để đổi một chỗ.
- Chỗ nào tệp này không nói tới thì agent không tự nghĩ ra tính năng mới, ghi lại thành câu hỏi.

---

## 1. Phần này làm gì

Làm xong phần 1 thì đi được trọn một phiên trên máy Mac: nhập mã vé, chọn khung và nền, chụp có đếm ngược, chọn ảnh vào khung, mua thêm, trả lời câu hỏi chiếu TV, rồi màn hình mời ra quầy. Kết quả là các tệp ảnh sẵn sàng đem in, nằm trên ổ cứng của máy buồng.

Phần hình: tách nền bằng công cụ có sẵn của Apple, ghép người vô cảnh bằng Metal 4 (từ 26/12, lấy nguyên phần đã đo ở kế hoạch 10). Màn soi và tấm ảnh đi qua cùng một khúc ghép, nên khách thấy sao thì in ra vậy. Máy không có Metal 4 thì chỉ có phông của buồng.

## 2. Những gì đã chốt

- **Đã chốt** (PO, 23/12): làm luồng khách bấm trước, đường hình Metal 4 làm sau.
- **Đã chốt** (PO, 23/12): project tạo từ mẫu App cho macOS của Apple, dùng SwiftUI và SwiftData, không dùng CloudKit.
- **Đã chốt** (PO, 23/12): app iPad trong buồng có sẵn các màn và tự chuyển màn. Máy Mac giữ giờ, ảnh, tiền và bước đang đứng.
- **Đã chốt** (3.2): màn Studio Display để soi, iPad trong buồng để bấm. App iPad viết bằng SwiftUI, nằm chung project Xcode.
- **Đã chốt** (5.9): đường nóng về sau viết bằng Metal 4; giao diện, gọi mạng, đọc ghi tệp dùng công cụ có sẵn.
- **Đã chốt** (5.10): có khung viền trắng dày kiểu Instax.
- **Đã chốt** (PO, 23/12): khách được chọn trong nhiều mẫu khung. PO tự thiết kế mẫu sau; phần 1 chỉ cần một mẫu tạm.
- **Đã chốt** (PO, 23/12): chụp xấu thì được chụp lại, trả thêm tiền, rẻ hơn giá vé. App đã báo ảnh nền dễ in xấu mà khách vẫn dùng thì chụp lại vẫn tính tiền như thường (PO, 25/12).
- **Đã chốt** (PO, 25/12): chụp lại là ở bước chọn ảnh, trước khi in: khách coi hết các tấm mà không ưng thì chụp thêm **vài tấm**, không phải chụp lại nguyên bộ.
- **Đã chốt** (PO, 25/12): chụp thêm **1 tấm giá 15.000đ** hoặc **3 tấm giá 20.000đ**, gói nào cũng vậy, **mỗi phiên một lần**.
- **Đã chốt** (PO, 25/12): muốn chụp lại nguyên lượt thì ra iPad ở cửa mua vé mới, nhập mã vé cũ là được giảm 20% (kế hoạch 02, màn 2).
- **Đã chốt** (PO, 23/12): chiều ảnh theo thói quen của tiệm chụp: màn soi như gương, ảnh in đúng chiều thật.
- **Đã chốt** (PO, 26/12): **mỗi bước một đồng hồ riêng**, như buồng chụp truyền thống. Hết giờ chọn ảnh thì khách được **thêm 1 phút, một lần**, hết phút đó máy tự điền ảnh vào ô trống rồi in.
- **Đã chốt** (PO, 26/12): máy tắt ngang giữa lượt thì mở lên **hỏi khách làm tiếp không**. Ảnh cũ còn nguyên, giờ tính tiếp từ lúc tắt. Tắt quá **30 phút** thì máy tự hoàn tất và in phần trong gói.
- **Đã chốt** (8.4): ảnh trong gói in ngay, chỉ phần mua thêm mới chờ thu tiền.
- **Đã chốt** (13.2): câu hỏi chiếu ảnh lên TV và làm tranh ghép hỏi ở cuối phiên, trong buồng.
- **Đã chốt** (13.7): không dùng emoji hay biểu tượng. Giao diện các trang của khách theo trang mua vé.
- Theo docx (6.1): số phút và số kiểu của từng gói, lấy từ `shared-contracts/data/packages.json`.
- Theo docx (7.6): khách bỏ ngang hoặc hết giờ thì vẫn in phần trong gói.

## 3. Chưa làm trong phần này, và vì sao

| Việc | Vì sao chưa |
|---|---|
| Tách nền, đánh sáng, phóng hình bằng Metal 4 | Phần 2, sau khi luồng chạy được (5.9) |
| Nền AI, nhân vật, trò khớp dáng, AI đánh sáng lại | Cần đường hình của phần 2; gói nào có món nào còn chưa chốt (6.3) |
| Khách tải ảnh nền từ điện thoại | Làm khi dựng phần cloud: Cloudflare và Supabase (13.3) |
| Điều khiển máy in | Là một phần riêng. Từ 25/12 app giao tờ đã ghép cho máy chủ của tiệm ([`print.md`](../../shared-contracts/api/print.md)), phần còn lại là của dịch vụ in |
| Gửi Zalo, video hậu trường | Chưa có phần gửi Zalo và phần quay video (mục 9, 10). Từ 25/12 ảnh và tờ in, từ 26/12 thêm tấm GIF, được giao cho máy chủ để đẩy lên cloud ([`media.md`](../../shared-contracts/api/media.md)) |
| Tự cập nhật app, giữ hai bản, lùi bản | booth-agent làm riêng (4.10) |
| Nhân viên điều khiển buồng từ quầy | Cần thêm đường gọi mới, làm cùng phần in |

## 4. Một phiên đi như thế nào (đề xuất chi tiết)

| Bước | iPad | Màn lớn |
|---|---|---|
| 1. Chờ khách | Bàn phím số để nhập mã vé 6 số | Số buồng, lời mời nhập mã vé |
| 2. Khung và nền | Chọn khung, chọn nền | Khách thấy mình trong khung và nền đang chọn |
| 3. Chụp | Số kiểu đã chụp, các tấm đã chụp, nút đi tiếp khi đã đủ tấm cho khung | Hình soi, đếm ngược, tấm vừa chụp hiện 2 giây |
| 4. Chọn ảnh | Lưới các tấm đã chụp, bấm để đặt vào từng ô; nút "Chụp lại" với hai lựa chọn 1 tấm và 3 tấm, kèm giá | Tờ ảnh đúng như sẽ in. Đang mua chụp lại thì hiện giá và mã QR |
| 5. Mua thêm | In thêm, nâng cấp ảnh số; trả ở quầy hoặc quét mã | Giá và mã QR nếu khách quét |
| 6. Đồng ý | Hai câu hỏi riêng: chiếu lên TV, làm tranh ghép | Ảnh khách vừa chọn |
| 7. Xong | Mời ra quầy nhận ảnh; hiện lại mã vé, kèm câu "Muốn chụp thêm lượt nữa hôm nay, nhập mã này trên iPad ở cửa để được giảm 20%" (đề xuất). Vé đã giảm thì không hiện câu này | Mời ra quầy nhận ảnh |

- Tiếng Việt hay tiếng Anh lấy theo vé. Khách đổi được ở mọi bước.
- **Giờ của từng bước** (đề xuất, con số nằm ở mục 10): bước chụp được trọn số phút chụp của gói. Các bước còn lại chia nhau số phút chọn, nên cộng hết lại vừa đúng số phút khách mua. Bước nào xong sớm thì không dồn giờ qua bước sau. Quay lại bước cũ thì chạy tiếp giờ còn lại của bước đó, hết giờ rồi thì không quay lại được.
- **Hết giờ chọn khung, chọn nền, chọn nhân vật**: lấy cái đang hiện trên màn lớn rồi đi tiếp.
- **Hết giờ chụp**: qua bước chọn ảnh. Đang đếm ngược thì vẫn chụp nốt tấm đó. Chưa đủ tấm cho khung thì máy tự đếm ngược và chụp cho đủ, khách chưa chụp tấm nào cũng vậy. Camera hư thì máy thử lại hoài, màn lớn báo đang mở lại camera.
- **Hết giờ chọn ảnh**: thêm 1 phút, một lần. Hết phút đó máy điền các ô còn trống bằng những tấm khách chưa dùng, theo thứ tự chụp, rồi in. Lưu tờ in không được thì máy không tự thử lại, khách bấm lại hoặc gọi nhân viên.
- **Hết giờ mua thêm**: đi tiếp. Món đã chọn mà chưa bấm "Đặt mua" thì không tính là mua. Đơn đã đặt thì vẫn còn, trả tiền sau cũng được.
- Hai câu ở bước 6 mặc định là không. Hết giờ mà chưa trả lời thì tính là không.
- Còn 20 giây thì đồng hồ đổi màu đỏ và có một dòng nói hết giờ thì chuyện gì xảy ra. Đồng hồ hiện trên cả hai màn.
- Màn cuối tự về màn chờ sau 60 giây, để khách kịp quét mã tải ảnh.
- **Máy tự chụp** (PO chốt 26/12, như booth truyền thống): vô bước chụp là máy tự đếm ngược rồi chụp, tấm này xong thì đếm tiếp tấm kia, khách không bấm. Mỗi tấm 10 giây là số của mình, chưa chốt. Đủ số kiểu của gói thì tự qua chọn ảnh. Đủ tấm cho khung rồi thì khách bấm đi tiếp sớm được, và quay lại chụp nốt được. Gói chụp không giới hạn thì chụp tới hết giờ. Gói có số kiểu thì màn hình chỉ hiện đếm ngược của từng tấm, khỏi hiện thêm đồng hồ của cả bước. Camera đang hư thì đếm ngược đứng chờ.
- Một kiểu là một tấm máy chụp. Không bỏ từng tấm để chụp lại miễn phí.
- **Chụp lại** là chụp thêm vài tấm, bấm ở bước chọn ảnh, trước khi in. Khách chọn 1 tấm (15.000đ) hoặc 3 tấm (20.000đ), mỗi phiên một lần. Tiền về, hoặc nhân viên bấm "Đã thu", thì mới bắt đầu; đồng hồ chọn ảnh đứng yên lúc chờ trả tiền và lúc chụp lại, mỗi khúc tối đa 2 phút. Quá 2 phút chưa trả tiền thì đồng hồ chạy tiếp; trả rồi thì máy tự đếm ngược và chụp luôn. Các tấm đã chụp vẫn giữ, khách chọn trong cả tấm cũ lẫn tấm mới. Cách app làm nằm ở mục 8.
- Mất mạng nội bộ hay không đọc được bảng giá thì ẩn nút "Chụp lại", vì không thu tiền được.
- Ảnh soi trên màn lật như gương. Ảnh in ra đúng chiều thật, để chữ trên áo đọc được. Phần mềm photobooth cũng để sẵn như vậy ([nguồn](https://support.photoboothsupplyco.com/hc/en-us/articles/42025920385933)); có một công tắc trong cài đặt để đổi.

## 5. Khung và tờ in (đề xuất chi tiết)

Tờ in luôn là 1200 × 1800 điểm ảnh, tức tấm 4x6 ở 300 dpi (3.1). App ghép sẵn, máy in chỉ việc in và cắt (đề nghị ở 12.7).

| Loại | Gói | Mỗi tờ có gì |
|---|---|---|
| Dải 2x6 | Học Sinh, Cặp Đôi | Hai dải giống nhau, mỗi dải 4 ô |
| Tấm lớn 4x6 | Nhóm Bạn (2 tấm), VIP Đêm (5), Thượng Lưu (6) | Tùy mẫu khung. Mẫu tạm có một ảnh lớn. Mỗi tấm chọn mẫu riêng được |

- Phần 1 có một mẫu tạm cho mỗi loại tờ, viền trắng dày, vẽ bằng code. Màn chọn khung vẫn làm đủ, để thêm mẫu là hiện ra.
- Một mẫu khung gồm hai thứ trong `shared-contracts/layout/`: tệp tọa độ (cỡ tờ, vị trí và số ô, chỗ để chữ, chỗ để mã QR, vùng an toàn để khỏi bị xén mép) và tệp hình phủ lên trên, nền trong suốt, 1200 × 1800. Mẫu mấy ô cũng được, app không cố định số ô.
- PO thiết kế xong một mẫu thì bỏ hai tệp vào thư mục là có, không phải sửa code. Nằm ngang hay đứng ghi trong tệp tọa độ.
- Mã QR tải ảnh nằm trên từng dải, đúng chỗ tệp tọa độ đã chừa (`codes`, rộng từ 22 mm, để riêng phần mã không bao giờ dưới 15 mm). Tiệm chưa có trang tải ảnh thì chỗ đó để trắng, không bao giờ in mã giả.
- Nền của phần 1: "phông của buồng" và ba cảnh mẫu vẽ bằng code. Ảnh phong cảnh của PO bỏ vào thư mục `Scenes` trên máy buồng là hiện lên từ lượt khách kế tiếp, không phải sửa code; có ảnh thật thì ba cảnh mẫu tự nhường chỗ. Cách làm ở [`README.md`](../../cumulus-corner-app/docs/README.md).
- Ảnh nào có cảnh thì lưu hai tệp: tấm gốc y như camera cho, và tấm đã ghép cảnh. Tờ in và ảnh số gửi khách dùng tấm đã ghép. Ghép hỏng thì vẫn giữ tấm gốc cho khách chọn, không mất kiểu chụp.

## 6. Ai giữ cái gì

**Đã chốt** (PO, 23/12): iPad tự lo các màn, máy Mac giữ sự thật của phiên. PO chọn cách này vì bấm mượt hơn và đi được lâu dài khi mở chuỗi.

| Máy Mac giữ | iPad giữ |
|---|---|
| Đang ở bước nào, còn bao nhiêu giờ | Đang cuộn tới đâu, đang phóng ảnh nào |
| Ảnh, tờ in, khung và nền đã chọn | Các số khách đang gõ dở |
| Vé, đơn mua thêm, nói chuyện với máy chủ | Hiệu ứng, chuyển màn |

- Mỗi lần có gì đổi, máy Mac gửi nguyên trạng thái phiên cho iPad. iPad tắt ngang, mở lên là nhận lại đúng bước đang dở.
- iPad chỉ gửi "khách muốn gì": nộp mã, chọn khung, chụp, đặt ảnh vào ô. Máy Mac kiểm có hợp với bước đang đứng không rồi mới làm. Mỗi lệnh có số riêng, gửi lại cũng chỉ tính một lần.
- Lúc nối, hai bên nói số bản của nhau. Máy Mac hiểu được bản hiện tại và bản liền trước. Không hợp thì cả hai màn báo gọi nhân viên, không chạy tiếp.
- Mất kết nối quá 3 giây thì đồng hồ dừng và màn lớn báo đang nối lại (3.2). Nối lại thì chạy tiếp.
- Khung, nền, giá, số phút và câu chữ là dữ liệu do máy Mac gửi qua, không viết cứng trong app iPad. Đổi mẫu theo mùa hay đổi giá từng tiệm thì không phải ra bản iPad mới. Bản ngày 27/12 làm được khung, cảnh, nhân vật, giá và giờ; chữ trên nút và danh sách dáng còn nằm trong app, đổi mấy cái đó vẫn phải ra bản iPad mới.
- Đưa app iPad tới nhiều tiệm: lúc thử thì dùng TestFlight (mỗi bản sống 90 ngày). Mở tiệm thì phát hành riêng qua Apple Business, có ở Việt Nam và có sẵn phần quản lý thiết bị; mỗi bản mới phải chờ Apple duyệt, thường 1 tới 2 ngày. Cả hai cách cần tài khoản nhà phát triển trả phí. Nguồn: [Apple Business](https://support.apple.com/126603), [Custom Apps](https://support.apple.com/guide/deployment/distribute-custom-apps-dep0113f6e18/web).
- Vì iPad lên bản mới chậm hơn máy Mac tới vài ngày, máy Mac phải luôn chạy được với bản iPad liền trước.
- Trong lúc chưa có iPad: bảng bấm mở thành một cửa sổ trên chính máy Mac, dùng chung màn và chung kiểu tin nhắn với iPad. PO thử trọn phiên chỉ với một máy.
- Ghép iPad với buồng (đã làm ngày 27/12, chờ thử trên iPad thật): nhân viên bấm "Ghép iPad" trong menu "Bảng bấm", màn lớn hiện mã 6 số, gõ mã đó trên iPad. Mã sống 2 phút, sai 5 lần là bỏ. Ghép xong hai máy tạo một khóa riêng, chỉ hai máy đó giữ, lần sau tự nối. Đường nối luôn được mã hóa bằng khóa đó.
- Bảng nhân viên chưa báo khi iPad trong buồng rớt (3.2 của docx có ghi). Máy chủ chưa có chỗ nhận tin này từ buồng, làm sau.

## 7. Lưu trên máy và chạy tiếp khi tắt ngang

Đã làm ngày 26/12. Luật nằm ở `BoothCore/Flow/SavedVisit.swift`, chỗ cất ở `BoothStore/VisitStore.swift`, chỗ nối vào app ở `VisitKeeper.swift`.

- SwiftData giữ phiên đang chụp (bước, giờ còn lại, số tấm đã chụp, lựa chọn, đơn đang chờ tiền). Có gì đổi là ghi liền, mỗi giây ít nhất một lần.
- Hàng đợi các việc chưa gửi được là thư mục `to-send` nằm trong thư mục của từng lượt khách, mỗi việc một tệp nhỏ. Nhờ vậy ảnh và việc còn phải gửi không bao giờ lệch nhau (đề xuất, đã làm ngày 25/12).
- Ảnh và tờ in là tệp trong thư mục riêng của app, mỗi phiên một thư mục. SwiftData chỉ ghi tên tệp.
- App tắt ngang thì mở lên hỏi "Mình làm tiếp nhé?" (đã chốt). Giờ tính tiếp từ lần lưu gần nhất, không trừ khoảng bị tắt. Quá 30 phút thì không hỏi nữa, tự hoàn tất phần trong gói.
- Màn hỏi chỉ ghi gói, số người, số tấm đã chụp, không hiện ảnh, vì lúc đó người đứng trong buồng có thể là nhóm khác (đề xuất).
- Khách chọn "Không" thì máy điền ảnh vào ô trống rồi in, qua màn cuối. Ảnh ít hơn số ô thì lặp lại cho đủ, máy không tự chụp buồng trống. Chưa có tấm nào thì kết thúc, không in gì (đề xuất).
- Ảnh trên ổ cứng là chuẩn. Tấm nào hỏng không mở được thì dời qua thư mục `aside`, khách chụp lại tấm đó, không mất lượt.
- Tờ trong gói chỉ in một lần dù máy tắt bao nhiêu lần. Tiền mua thêm về trong lúc máy tắt hay đang hỏi vẫn được tính.
- Mở lên 5 lần mà lượt đó vẫn dở thì bỏ luôn, phòng khi chính lượt đó làm app sập (đề xuất).
- Khách mà bỏ về không chụp tấm nào thì mã vé coi như dùng rồi. Nhân viên mở lại được bằng nút "Mở lại mã vé" trên bảng (PO cho gộp tạm ngày 26/12, chưa ưng, còn phải chỉnh): chỉ trong ngày, chỉ khi lượt đó chưa in tấm nào, có ghi tên người đang giữ ca và lý do.
- Buồng hư mà bật lên lại thì hỏi máy chủ trước, 5 giây một lần trong lúc màn hỏi còn hiện: lượt nào nhân viên đã mở lại mã vé cho buồng khác thì bỏ, không hỏi khách nữa. Quá 30 phút mà máy chủ chưa trả lời thì máy chưa tự làm nốt, còn khách đứng đó thì vẫn bấm làm tiếp được. Trước khi gửi in tờ trong gói, buồng cũng hỏi một lần để khỏi ra hai bản; máy chủ không trả lời thì vẫn in (đề xuất, đã làm ngày 26/12).
- Cuối phiên, app ghi một tệp `session.json` nằm cạnh ảnh: mã phiên, gói, khung, nền, tờ nào dùng ảnh nào, đơn mua thêm, hai câu đồng ý. Phần in và phần đẩy lên cloud sau này đọc tệp này.
- Ảnh giữ 30 ngày rồi xóa. Ổ còn dưới 20GB thì báo, không tự xóa sớm.
- Dữ liệu trong SwiftData có số bản ngay từ đầu, vì booth-agent sau này có thể lùi app về bản cũ (4.10). Gặp dữ liệu của bản khác thì app bỏ lượt dở và chạy bình thường.

## 8. Nói chuyện với máy chủ

App đi qua cổng API bằng khóa loại `booth`, như buồng giả đang làm. Địa chỉ cổng, khóa, số buồng và địa chỉ trang tải ảnh nằm chung trong một tệp `booth.json`, ở thư mục riêng của app. Người dựng buồng viết tệp này; cách làm ở [`cumulus-corner-app/docs/README.md`](../../cumulus-corner-app/docs/README.md). Không có tệp thì app là bản chạy thử: gõ 6 số nào cũng vào được và không gửi gì đi. Ý ban đầu là cửa sổ cài đặt và khóa cất trong Keychain; chừng nào các tiệm tự dựng buồng thì làm lại cách đó.

Cần thêm vào hợp đồng, bản cũ vẫn chạy được:

| Chỗ | Thêm gì | Vì sao |
|---|---|---|
| `packages.json` | `prints`: loại tờ và số tờ | Bây giờ chỉ có câu chữ cho khách đọc, máy không hiểu được |
| Bảng giá món mua thêm (đã có) | hai món `reshoot_1` và `reshoot_3`: giá và số tấm (`shots`) | Máy chủ tính tiền, không tin giá từ buồng |
| Trả lời của `tickets/redeem` | `package`: số phút, số kiểu, `prints` | Đổi gói thì không phải cập nhật app. Trong lúc chờ, app giữ một bản riêng, có bài kiểm so với `packages.json` |
| `CreateAddonOrderRequest` (đã có) | `sessionId`, không bắt buộc; hai món chụp lại thì phải có | Để biết in thêm hay chụp lại cho phiên nào, và giữ mỗi phiên chụp lại một lần |

| Lúc nào | Mất mạng thì sao |
|---|---|
| Đổi mã vé | Phải có mạng nội bộ tới máy chủ. Không được thì báo gọi nhân viên |
| Đang chụp, chọn ảnh | Không cần mạng |
| Mua thêm | Không gọi được thì bước này báo khách hỏi ở quầy, phiên vẫn xong bình thường |
| In, ảnh số | Nằm chờ trên ổ cứng của buồng, có mạng lại thì gửi, kể cả sau khi mở lại app. Khách không phải đợi |

- Mã sai, khóa buồng sau 5 lần sai: hiện đúng lời của hợp đồng, có đếm số giây phải chờ.
- Mã vé không được ghi vào nhật ký.

**Cách làm ngày 25/12.** Mọi thứ trong danh sách này là đề xuất, PO chưa chốt.

- Tệp `booth.json` viết sai thì không ai vào được, để không có ai lỡ chụp miễn phí. Menu "Máy chủ" nói sai ở mục nào, không bao giờ hiện nội dung bên trong.
- Gói trên vé quyết định loại giấy và số kiểu. Chỉ hiện những khung hợp loại giấy đó. Gói không giới hạn thì dừng ở 40 tấm, vì tấm nào cũng nằm trong bộ nhớ tới hết lượt.
- Gói có nhiều tờ thì in cùng một tờ bấy nhiêu lần. Chọn khung và ảnh riêng cho từng tờ làm sau.
- Nút ở bước chọn ảnh ghi "Chọn xong, in ảnh" và bấm là xong hẳn: tờ in đi tới máy in trong lúc khách đi tiếp. Khách cũng không quay lại được từ màn chọn khung về màn nhập mã, hay từ màn cuối.
- Lệnh in nào cũng có một mã, tạo đúng một lần và cất trên ổ cứng trước lần gửi đầu tiên. Gửi lại bao nhiêu lần cũng chỉ in một lần.
- In thêm một tấm là một tờ 4x6 giống tờ trong gói. Ảnh số chỉ bán khi gói chưa có và tiệm đã có trang tải ảnh.
- Đơn chưa trả tiền thì khách vẫn đi tiếp được. App hỏi thăm đơn đó trong 12 giờ; tiền về là in, kể cả khi trong buồng đã là khách khác.
- Ảnh gửi đi là JPEG, đúng chiều, không kèm nơi chụp. Lượt khách được khép lại khi khách tới màn cuối, hoặc trễ nhất 30 phút sau đó nếu còn chờ tiền ảnh số. Tiền về trễ hơn nữa (tới 12 tiếng) thì app báo lại cho máy chủ, ảnh số vẫn mở.
- Việc nào máy chủ từ chối (400, 409, 413) thì để riêng và vẫn nằm trên ổ cứng. Menu "Máy chủ" cho biết có mấy việc và cho gửi lại. Mọi lỗi khác thì thử lại sau 1, 2, 5 rồi cứ 10 giây một lần.

**Chụp lại, làm ngày 26/12.** Giá, số tấm và số lần là PO chốt (mục 2). Những chỗ dưới đây là đề xuất.

- Nút "Chụp lại" nằm ở bước chọn ảnh. Bấm vô thì bảng hiện các lựa chọn trong bảng giá và hai cách trả tiền: ở quầy hoặc quét mã. Bấm "Quay lại" là về chọn ảnh, chưa trả thì không mất gì.
- Tiền về thì app tự qua bước chụp, đúng số tấm đã mua, vẫn khung đó và cảnh đó. Chụp hỏng không tính. Đủ số tấm thì app tự về bước chọn ảnh; những tấm khách đã chọn vẫn được chọn, tấm mới nằm cuối.
- Khách thôi không đợi nữa mà tiền về sau, lúc chưa bấm in, thì vẫn được chụp. Đang ở màn trước bước chọn ảnh thì app không kéo khách đi, tới bước chụp là có.
- Đổi số tấm hay đổi cách trả thì app gửi đơn mới, máy chủ hủy đơn cũ. Tiền về cho đơn nào thì được số tấm của đơn đó.
- Còn đơn chụp lại chưa trả tiền mà khách sắp bấm in thì màn chọn ảnh nhắc một câu: in rồi là không chụp lại được nữa.
- Gói còn kiểu chưa chụp thì vẫn bán chụp lại, nhưng màn mua nói rõ là quay lại chụp tiếp thì không phải trả thêm.
- Bản chạy thử không có máy chủ thì hiện giá mẫu như bước mua thêm, và cho chụp luôn.

**Tấm GIF, làm ngày 26/12.** Gói nào hứa có GIF thì có, đó là chốt trong bảng gói. Còn GIF trông ra sao thì dưới đây là đề xuất.

- Mọi tấm khách chụp trong lượt chạy nối nhau, nửa giây một tấm, lặp hoài. Chọn cảnh nền thì GIF cũng có cảnh đó.
- Cạnh dài 720 điểm ảnh, đủ nét trên điện thoại mà tệp không quá nặng.
- Có từ gói Nhóm Bạn trở lên. Mua thêm ảnh số cho gói Học Sinh thì không kèm GIF.
- Làm một lần sau khi khách bấm in, gửi chung với ảnh số. Làm không được thì ảnh vẫn đi, không chờ GIF.

**Những phần khác:** dịch vụ in, dịch vụ nhận ảnh số và hai đường của chúng trong cổng API đã có từ sáng 26/12, mới chạy với máy in giả và cloud giả. Lúc nào các dịch vụ đó không trả lời thì ảnh in và ảnh số nằm chờ trong buồng rồi tự đi sau.

## 9. Camera

- Phần camera là một khúc riêng, có hai bản: camera thật và camera giả phát ảnh mẫu. Bài kiểm chạy bằng bản giả. Sau này thay bằng máy ảnh rời cũng ở chỗ này (3.1).
- App giành quyền Center Stage và tắt nó trong lúc chụp, để khung không trôi giữa các kiểu.
- Việc đầu tiên khi có camera là ghi ra danh sách độ nét mà máy cho. Tờ lớn cần 1800 × 1200 điểm ảnh. MacBook Air M4 (đo 23/12) cho 640 × 480, 1280 × 720, 1760 × 1328, 1328 × 1760, 1552 × 1552, 1920 × 1080, 1080 × 1920, đều từ 15 tới 30 hình mỗi giây, kiểu điểm ảnh 420v; chạy thử ở 1552 × 1552 đạt đều 30. Tờ lớn nên lấy 1760 × 1328 rồi cắt, thiếu chừng 2%. Màn Studio Display 2026 thì chưa ai trong dự án đo, phải đo trên máy thật trước khi mua cho cả tiệm.
- Studio Display đời trước có lỗi đã được ghi lại: lâu lâu camera mở lên mà không ra hình, không báo gì, mở lại thì được. App phải tự canh: 2 giây không có hình thì mở lại camera, ba lần không được thì báo nhân viên.

## 10. Con số tạm (nằm hết trong cài đặt)

| Con số | Giá trị |
|---|---|
| Đếm ngược trước mỗi tấm | 10 giây |
| Hiện tấm vừa chụp | 2 giây |
| Chọn khung | 60 giây |
| Chọn nền | 60 giây |
| Chọn nhân vật và dáng | 30 giây |
| Chụp | trọn số phút chụp của gói: 5, 5, 6, 7, 8 phút |
| Chọn ảnh | phần còn lại của số phút chọn: 3, 3, 5, 7, 10 phút |
| Thêm giờ chọn ảnh | 1 phút, một lần (đã chốt) |
| Mua thêm | 60 giây |
| Hai câu đồng ý | 30 giây |
| Nhắc sắp hết giờ | còn 20 giây |
| Đồng hồ đứng yên khi mua chụp lại | tối đa 2 phút lúc chờ tiền, 2 phút lúc chụp |
| Màn cuối tự về màn chờ | 60 giây |
| Mất kết nối iPad thì dừng đồng hồ | sau 3 giây |
| Phiên dở còn hỏi tiếp | trong 30 phút (đã chốt) |
| Giữ ảnh trên máy | 30 ngày |
| Chụp lại | 1 tấm 15.000đ, 3 tấm 20.000đ (đã chốt, nằm trong bảng giá món mua thêm) |
| Số lần chụp lại | 1 lần mỗi phiên (đã chốt) |

## 11. Bài kiểm và cách kiểm

- Phần lõi (bước, giờ, khung, tin nhắn) tách khỏi giao diện, kiểm bằng đồng hồ giả: từng gói đi hết phiên, hết giờ ở từng bước, tắt ngang ở từng bước, lệnh gửi trùng, lệnh sai bước.
- Tờ in so với ảnh mẫu đã duyệt, sai một ô là biết.
- Bài kiểm trọn phiên bằng camera giả và máy chủ giả, bấm qua bảng bấm như khách.
- GitHub có máy Mac cài Xcode 27, repo công khai dùng miễn phí. Mỗi lần đẩy code là tự dựng app và chạy bài kiểm ở đó. Máy đó không có camera.
- Thử tay trên MacBook Air M4 của PO: một phiên 20 phút, coi số khung hình, bộ nhớ, mức nóng (3.10).

## 12. PO sẽ thấy gì

Bấm chạy trong Xcode thì hiện hai cửa sổ: một cái là màn lớn soi hình, một cái là bảng bấm. Nhập mã vé thử là đi được hết phiên, cuối cùng mở thư mục ra thấy tờ ảnh sẵn sàng đem in. Có iPad thì bảng bấm chuyển qua iPad, các màn y vậy.

## 13. Để dành cho phần 2

Ghi lại lúc tra cứu ngày 23/12, để khỏi tra lại. Chưa chọn cái nào.

| Cách tách nền | Giấy phép | Ghi chú |
|---|---|---|
| Vision của Apple | Có sẵn trong máy | Một người đo ở 1280 × 720 thấy khoảng 34 ms mỗi khung ở mức đẹp nhất, viền còn chớp. Không đưa vào chuỗi lệnh Metal 4 được |
| Robust Video Matting | GPL-3.0 | Làm riêng cho video, có sẵn bản Core ML ở 1280 × 720 và 1920 × 1080. Giấy phép này phải xem kỹ nếu đưa app cho tiệm nhượng quyền |
| MODNet | Apache-2.0 | Làm cho từng ảnh ở 512 × 512, khoảng 26MB. Chưa rõ có chớp viền khi chạy video không |

- Đường chuyển mô hình: bản Core ML kiểu ML program, qua lệnh `metal-package-builder` có trong Xcode, rồi chạy bằng `MTL4MachineLearningCommandEncoder`.
- Nguồn: [Machine learning passes](https://developer.apple.com/documentation/metal/machine-learning-passes), [WWDC25 262](https://developer.apple.com/videos/play/wwdc2025/262/), [đo Vision](https://github.com/ErwannRobin/Voxal/pull/274), [Robust Video Matting](https://github.com/PeterL1n/RobustVideoMatting), [MODNet](https://huggingface.co/litert-community/MODNet-LiteRT), [lỗi camera Studio Display](https://nonstrict.eu/blog/2025/studio-display-camera-fails/), [máy Mac của GitHub](https://docs.github.com/en/actions/reference/runners/github-hosted-runners).

## 14. Câu hỏi còn chờ PO

Bàn từng câu theo thứ tự này, chốt câu nào thì chuyển câu đó lên mục 2 và ghi vào docx. Chưa chốt thì chưa làm.

1. **Mua thêm**: PO chốt 27/12 là trả tiền ở ngoài buồng, kể cả quét QR. Còn chờ PO chọn: bỏ bước mua thêm trong buồng hay giữ lại để chọn món, và chụp lại thì thu tiền trước hay sau (docx mục 7.4). App vẫn đang chạy cách cũ (mục 4 và 8).
2. **Giữ ảnh trên máy buồng** bao nhiêu ngày (mục 7).
3. **Gói có nhiều tờ**: khách được chọn khung và ảnh khác nhau cho từng tờ, hay in cùng một tờ nhiều lần (mục 8).
4. **Hủy đơn mua thêm**: khách đổi ý thì đơn chưa trả tiền vẫn nằm trên bảng nhân viên tới khi nhân viên hủy. Có cho buồng tự hủy không (mục 8).
5. **Tiền chụp lại về trễ**: khách đã bấm in rồi tiền mới về thì không chụp thêm được nữa. Trả lại tiền, hay đổi thành món khác (mục 8).
6. **Gói còn kiểu chưa chụp**: có nên ẩn nút "Chụp lại" tới khi khách chụp hết số kiểu trong gói không (mục 8).
7. **Tấm GIF**: các tấm ảnh chạy nối nhau, hay quay thật một đoạn ngắn quanh lúc chụp cho nó động đậy (mục 8).

Đã chốt ngày 23/12: nhiều mẫu khung do PO thiết kế; có chụp lại, trả thêm tiền, rẻ hơn giá vé; ảnh in đúng chiều thật.

Đã chốt ngày 25/12: chụp lại 1 tấm hoặc 3 tấm, giá và số lần (mục 2).

Đã chốt ngày 26/12: mỗi bước một đồng hồ; hết giờ chọn ảnh thì thêm 1 phút rồi máy tự làm nốt; máy tắt ngang thì mở lên hỏi khách làm tiếp không (mục 2).
