# Kế hoạch: Thanh toán thật, phần 1 (lưu đơn, vé, ca làm; nhận tin báo tiền về)

Tệp này là kế hoạch cho dịch vụ `payment` (`services/core-services/payment/`), thay cho máy chủ thanh toán giả `api-gateway/devtools/fakepay/` khi chạy thật. Các bước làm nằm ở [`07-thanh-toan-that-implement.md`](07-thanh-toan-that-implement.md).

Bản tiếng Anh: [`07-thanh-toan-that.en.md`](07-thanh-toan-that.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`, mục 4.1, 4.2, 4.5, 7.1, 7.6, 8.1 tới 8.5, 10.4, 12.7, 13.2; các hợp đồng đang có trong `shared-contracts/api/`: `pos.md`, `staff.md`, `booth.md`, `gateway.md`.
- Tình trạng: Claude viết kế hoạch ngày 22/12. Cùng ngày PO chốt **làm luôn, viết bằng Node.js**, và Claude viết code theo kế hoạch này. Những chỗ còn là đề xuất thì vẫn đổi được.

**Cách đọc tệp này**

- **Đã chốt**: PO đã chốt và có trong docx. Agent không được đổi.
- **Đề xuất**: Claude gợi ý, PO chưa chốt. Con số tạm nào cũng nằm trong cài đặt để đổi một chỗ.

---

## 1. Phần này làm gì

Máy chủ giả hiện giữ mọi thứ trong bộ nhớ: tắt máy là mất đơn, mất mã vé, mất ca làm. Đơn chuyển khoản thì cứ vài giây là tự coi như đã trả. Phần này làm dịch vụ thật, trả lời đúng các hợp đồng đang có, nên trang mua vé, bảng nhân viên và cổng API gần như không phải sửa.

Dịch vụ thật làm bốn việc mà bản giả chưa làm:

1. Lưu đơn, tiền, vé, ca làm, đơn mua thêm vào cơ sở dữ liệu. Tắt máy bật lại vẫn còn đủ.
2. Khớp tin báo tiền về với đơn, kể cả khi tiền về trễ, chuyển trùng hay sai số tiền.
3. Mã vé 6 số dùng một lần: buồng đổi mã lấy phiên chụp, đổi rồi thì mã hết tác dụng.
4. Chặn dò mã vé: nhập sai nhiều lần thì khóa tạm buồng đó.

## 2. Những gì đã chốt (lấy từ docx)

- **Đã chốt** (4.1): chia nhiều dịch vụ nhỏ; đang có phiên thì dữ liệu nằm trên máy chủ trong tiệm, phiên xong thì đẩy lên cloud. Riêng đơn thu tiền xong là đẩy bản sao lên cloud ngay (PO, 23/12); phần đẩy này chưa làm.
- **Đã chốt tạm** (4.1): mọi thứ gắn mã tiệm; mã đơn khách đọc không trùng giữa các tiệm; bảng giá chung nhưng từng tiệm sửa giá riêng được; mỗi tiệm một máy chủ, rớt mạng vẫn bán.
- **Đã chốt** (8.2): làm dần; giấy phép kinh doanh và cổng thanh toán để sau khi app chạy được.
- **Đã chốt** (8.5): đối soát theo ca, lệch từ 10.000đ thì báo cả quản lý khu vực lẫn chủ tiệm, đầu ca đếm két.
- **Đã chốt** (8.4): phần trong gói in ngay, chỉ phần mua thêm mới chờ thu tiền.
- Theo docx (7.1, 8.3): mã vé 6 số, dùng một lần, hết hạn sau 30 tới 60 phút; số thứ tự và mã vé là hai mã khác nhau.
- Theo docx (7.6): không nuốt tiền khách; tiền trễ, trùng hay sai số tiền thì cấp vé hoặc báo nhân viên.
- Theo docx (4.2): cơ sở dữ liệu là PostgreSQL chạy trong Docker.
- **Đã chốt** (PO, 22/12): viết bằng Node.js.

## 3. Chưa làm trong phần này, và vì sao

| Việc | Vì sao chưa |
|---|---|
| Nối với payOS (chính) và SePay (dự phòng), PO chốt 23/12 | Cần tài khoản của PO ở hai bên và chốt tiền về tài khoản nào (8.2). Phần này làm sẵn chỗ cắm cho nhiều bên và một ngân hàng giả để thử. Đã làm tiếp ở [kế hoạch 11](11-noi-payos-sepay.md) |
| Gửi mã vé qua Zalo | Phần zalo-zns chưa làm (mục 9) |
| Lệnh in thật | Phần print-worker chưa bàn (12.7). Đơn mua thêm chỉ ghi "chờ in" như bây giờ |
| Đẩy dữ liệu lên cloud | Làm khi dựng phần cloud: Cloudflare và Supabase (PO chốt 23/12) |
| Nhân viên đăng nhập bằng mã riêng | PO chưa chốt; giữ cách gõ tên như bảng nhân viên phần 2 |
| Hoàn tiền tự động | Nhân viên hoàn tay rồi ghi chú vào đơn, máy chỉ nhắc và lưu lại |

## 4. Đơn và tiền về (đề xuất chi tiết)

Mỗi đơn chuyển khoản có hai mốc giờ, đúng như hợp đồng đang ghi: giờ mã QR hết hạn, và giờ đơn thôi được giữ. Tiền về được khớp bằng mã đơn trong nội dung chuyển khoản. Mã QR điền sẵn nội dung `DL1-417 Cumulus`.

| Tiền về thế nào | Máy làm gì |
|---|---|
| Đúng số tiền, đơn còn được giữ (kể cả khi mã QR đã hết hạn) | Ghi đã trả, cấp vé ngay |
| Đúng số tiền, đơn đã hết giờ giữ | Máy tự cấp vé (**đã chốt**, PO 25/12). Đơn vẫn ghi "tiền về trễ" để nhân viên biết. Khách rời iPad rồi thì nhân viên bấm "Hiện mã PIN" |
| Sai số tiền | Ghi "sai số tiền", nhân viên xử lý |
| Đơn đã trả rồi mà tiền về thêm lần nữa | Ghi "chuyển trùng", vé cũ vẫn dùng được, nhân viên hoàn tiền tay |
| Khách đã đổi sang tiền mặt nhưng chuyển khoản vẫn về, nhân viên chưa bấm thu | Coi như đã trả bằng chuyển khoản, cấp vé, không tính vào két |
| Đơn đã hủy mà tiền vẫn về, hoặc tiền về qua ngày khác | Ghi "tiền về trễ", hiện ở cột "Cần xử lý"; nhân viên cấp vé hoặc hoàn tiền tay. Qua ngày khác thì khách thường không còn ở tiệm, tự ra vé là vé hết hạn mà không ai biết |
| Không tìm ra đơn nào khớp, hoặc nội dung có hai mã đơn khác nhau | Lưu vào danh sách "tiền chưa rõ đơn" để nhân viên tra, không bỏ qua |

- Cổng thanh toán có thể gửi cùng một tin nhiều lần. Mỗi tin có mã giao dịch riêng; mã đã ghi rồi thì trả lời "đã nhận" và không cộng tiền lần nữa.
- Ghi tiền, đổi trạng thái đơn và cấp vé nằm chung một lần ghi: hoặc xong hết, hoặc không có gì thay đổi. Mất điện giữa chừng không để lại đơn nửa vời.
- Hai người cùng bấm "Đã thu" một đơn thì chỉ người đầu được, người sau nhận báo "Đơn vừa thay đổi". Két chỉ cộng một lần.
- Tính trễ hay không theo **giờ khách chuyển**, không theo giờ tin báo tới. Ngân hàng báo chậm 20 phút thì khách vẫn được vé.
- Ngân hàng hay bỏ dấu gạch và thêm chữ vào nội dung, nên `CT DEN DL1417 CUMULUS` vẫn khớp với `DL1-417`.
- Đơn tiền mặt cũng hết giờ giữ. Khách đổi từ chuyển khoản sang tiền mặt thì đếm lại từ đầu 30 phút.
- Đơn mua thêm từ buồng trả ở quầy (PO chốt 27/12). Khách muốn quét thì nhân viên bấm hiện mã QR, tiền đi chung đường này, mã kiểu `DL1-M001`. Mã quá 30 phút thì hết dùng được, đơn quay lại chờ ở quầy.
- Bảng nhân viên hôm nay vẫn hiện những đơn và khoản tiền của hôm trước chưa xử lý xong. Mỗi iPad chỉ thấy đơn của chính nó.

## 5. Vé và mã 6 số (đề xuất chi tiết)

- Cấp vé thì sinh mã 6 số ngẫu nhiên, không trùng với mã nào đang còn dùng được ở tiệm đó. Mã được phép bắt đầu bằng số 0.
- Buồng gửi mã lên, máy chủ trả về gói, số người và mã phiên chụp, rồi đánh dấu vé đã dùng. Hai buồng gửi cùng một mã cùng lúc thì chỉ một buồng được.
- Buồng rớt mạng đúng lúc đổi mã thì gửi lại được: cùng một buồng gửi lại cùng mã trong 2 phút thì nhận lại đúng phiên cũ.
- Mã sai, mã hết hạn, mã đã dùng đều trả lời giống nhau để người dò mã không biết mình gần trúng. Nhân viên mở chi tiết đơn thì thấy vé đã vào chụp chưa, lúc mấy giờ, ở buồng nào.
- Một buồng nhập sai 5 lần liền thì khóa 5 phút, và hiện một thẻ trên bảng nhân viên.
- Mã vé không được ghi vào nhật ký. Vé hết hạn, hoặc dùng xong quá 2 phút (hết lúc được gửi lại), thì xóa mã khỏi cơ sở dữ liệu, chỉ giữ lịch sử. Riêng mã của vé giá thường đã chụp thì chép qua một cột khác, giữ tới hết ngày để khách dùng mã đó mua lượt nữa rẻ hơn; mã ở cột này không mở được buồng.
- **Giảm 20% cho lượt nữa trong ngày** (PO chốt 25/12): máy chủ tự tính giá, không tin giá từ iPad. Mỗi vé cũ giữ tên đơn đang được giảm; tạo đơn mới bằng cùng mã thì đơn trước chưa trả tiền bị hủy. Đơn trước đã trả tiền thì mã hết dùng được. Tiền về cho đơn đã hủy thì nhân viên xử lý như mọi đơn hủy. Phần trăm giảm nằm ở `repeatPercentOff` trong bảng giá gói, để 0 là tắt.
- iPad nhập sai mã vé cũ 5 lần liền thì ô giảm giá trên iPad đó khóa 5 phút, bán vé giá thường vẫn chạy.
- Số thứ tự đếm lại từ A001 mỗi ngày.

## 6. Hợp đồng API

Giữ nguyên mọi đường gọi đang có của `pos.md`, `staff.md`, `booth.md`. Thêm:

| Ai gọi | Đường gọi | Trả về |
|---|---|---|
| Buồng | `POST /api/payment/booth/tickets/redeem` | Gửi mã 6 số. 200 gói, số người, mã phiên; 404 `ticket_not_usable`; 429 `too_many_attempts` kèm số giây phải chờ |
| Bảng nhân viên | `GET /api/payment/staff/unmatched-payments?day=YYYY-MM-DD` | 200 danh sách tiền chưa rõ đơn |
| Bảng nhân viên | `POST /api/payment/staff/unmatched-payments/{id}/resolve` | Gửi ghi chú, có thể kèm mã đơn để gắn vào. 200 |
| Cổng thanh toán | `POST /webhooks/{nhà cung cấp}` | 200 khi đã lưu; 401 khi chữ ký sai |

Đường nhận tin của cổng thanh toán chạy ở **cổng mạng riêng**, không đi chung với phần còn lại. Đường hầm Cloudflare chỉ trỏ vào cổng này, nên từ internet không gọi được bảng nhân viên hay buồng. Mỗi tin phải có chữ ký đúng mới được nhận, và phần kiểm chữ ký viết riêng cho từng nhà cung cấp.

## 7. Dữ liệu lưu những gì

| Bảng | Giữ gì |
|---|---|
| Đơn vé | Mã, tiệm, iPad, gói, số người, giá lúc mua, cách trả, trạng thái, các mốc giờ, số Zalo và lúc khách đồng ý |
| Tiền về | Nhà cung cấp, mã giao dịch (không được trùng), số tiền, nội dung, giờ, đơn được gắn |
| Vé | Đơn, số thứ tự, mã 6 số khi còn dùng được, giờ hết hạn, giờ dùng, buồng nào dùng |
| Phiên chụp | Mã phiên ngẫu nhiên, vé, buồng, giờ bắt đầu |
| Ca làm và khoản thu | Như bảng nhân viên phần 2 |
| Đơn mua thêm | Như bảng nhân viên phần 2 |
| Báo lệch và lịch sử | Chỉ thêm, không sửa, không xóa |

- Giá được chép vào đơn lúc mua, nên đổi bảng giá không làm sai đơn cũ.
- Bảng nào cũng có mã tiệm. Mã đơn có thêm phần của tiệm để không trùng khi mở chuỗi, ví dụ tiệm DL01 có đơn `DL1-417`. Số cứ tăng mãi, không đếm lại mỗi ngày. Phần của tiệm phải dài bằng nhau ở mọi tiệm.
- Số Zalo hiện trên bảng bị che bớt, và khách không đồng ý thì không lưu.
- Thay đổi cấu trúc bảng ghi bằng tệp SQL đánh số thứ tự (đề xuất ở docx 12.7).
- Chốt ca xong thì chép một bản sao lưu ra ổ khác của máy chủ, giữ 14 ngày.

## 8. Con số tạm (nằm hết trong cài đặt)

| Con số | Giá trị | Lấy từ đâu |
|---|---|---|
| Mã QR sống | 10 phút | Theo máy chủ giả đang chạy |
| Giữ đơn để khớp tiền | 30 phút | Theo máy chủ giả đang chạy |
| Mã vé sống | 45 phút | Trong khoảng 30 tới 60 phút của docx 8.3 |
| Nhập sai thì khóa | 5 lần liền, khóa 5 phút | Đề xuất |
| Buồng gửi lại cùng mã | trong 2 phút | Đề xuất |
| Giữ bản sao lưu | 14 ngày | Đề xuất |
| iPad không đặt tên tắt máy bao lâu thì bảng thôi hiện | 10 phút | Đề xuất |

## 9. Bài kiểm

- Bộ bài kiểm hợp đồng đang có của máy chủ giả phải chạy qua trên cả hai: bản giả và bản thật.
- Từng dòng của bảng ở mục 4, cộng thêm: cùng một tin gửi 3 lần chỉ ghi một lần; chữ ký sai bị từ chối; hai tin tới cùng lúc.
- Vé: hai buồng đổi cùng mã cùng lúc chỉ một buồng được; gửi lại trong 2 phút; hết hạn; khóa sau 5 lần sai.
- Tắt dịch vụ giữa ca rồi bật lại: đơn, vé, ca và số tiền phải có trong két vẫn đúng.
- Bài kiểm trọn luồng qua cổng chạy với bản thật: mua vé, tiền giả về, đổi mã ở buồng giả, mua thêm, chốt ca.
- GitHub chạy bài kiểm với PostgreSQL thật, không giả cơ sở dữ liệu.

## 10. PO sẽ thấy gì

Nhìn bên ngoài thì hai trang vẫn như cũ. Khác ở chỗ: mua một vé, tắt hết rồi bật lại, đơn vẫn còn nguyên trên bảng. Có một lệnh "ngân hàng giả" để thử tiền về đúng, trễ, trùng và sai số tiền, bảng nhân viên hiện đúng từng trường hợp. Buồng giả nhập mã vé được, nhập lại lần hai thì bị từ chối. Máy PO cần cài Docker Desktop hoặc OrbStack để chạy cơ sở dữ liệu; cách chạy bằng máy chủ giả vẫn giữ, không cần Docker.

## 11. Câu hỏi còn chờ PO

1. ~~Viết bằng Go hay Node.js?~~ Đã chốt ngày 22/12: Node.js.
2. ~~Tiền về trễ sau khi đơn hết giờ giữ: nhân viên bấm cấp vé, hay máy tự cấp?~~ Đã chốt ngày 25/12: máy tự cấp.
3. Mã đơn kiểu `DL1-417` có dễ đọc cho nhân viên không, hay muốn kiểu khác?
4. Khi có chuỗi thì tiền về một tài khoản chung hay mỗi tiệm một tài khoản (docx 8.2)? Chưa cần trả lời để làm phần này, chỉ cần trước khi nối cổng thanh toán thật.
