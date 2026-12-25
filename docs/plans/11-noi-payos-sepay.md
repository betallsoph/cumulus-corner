# Kế hoạch: Nối payOS và SePay vào phần thanh toán

Tệp này là kế hoạch nối hai bên thu tiền thật vào dịch vụ `payment` (`services/core-services/payment/`), tiếp theo kế hoạch 07. Các bước làm nằm ở [`11-noi-payos-sepay-implement.md`](11-noi-payos-sepay-implement.md).

Bản tiếng Anh: [`11-noi-payos-sepay.en.md`](11-noi-payos-sepay.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`, mục 8.1 tới 8.5.
- Tình trạng: viết ngày 25/12, code chạy qua hết bài kiểm với payOS giả và SePay giả. **Chưa thử với tài khoản thật**, vì PO chưa mở tài khoản.

**Cách đọc tệp này**

- **Đã chốt**: PO đã chốt và có trong docx. Agent không được đổi.
- **Đề xuất**: Claude gợi ý, PO chưa chốt. Con số nào cũng nằm trong cài đặt để đổi một chỗ.

---

## 1. Phần này làm gì

Trước phần này, dịch vụ chỉ biết một ngân hàng giả. Giờ nó làm thêm bốn việc:

1. Nhờ payOS tạo mã QR cho từng đơn. payOS không tạo được thì tự đổi qua mã QR của SePay, khách không phải làm gì.
2. Nhận tin báo tiền về của cả hai bên, kiểm chữ ký từng bên.
3. Hai bên cùng báo một khoản tiền thì chỉ tính một lần.
4. Lâu không thấy báo thì tự hỏi lại hai bên, phòng khi tin báo bị lạc.

## 2. Những gì đã chốt (lấy từ docx)

- **Đã chốt** (PO, 23/12): payOS là chính, SePay dự phòng.
- **Đã chốt** (PO, 23/12): tin báo tiền về tới gateway trên cloud trước, cloud lưu lại rồi đẩy xuống tiệm. Phần cloud này chưa làm.
- **Đã chốt** (PO, 22/12): dịch vụ viết bằng Node.js.

## 3. Chưa làm trong phần này, và vì sao

| Chưa làm | Vì sao |
|---|---|
| Thử với tài khoản thật | PO phải tự mở tài khoản payOS và SePay, rồi tự bỏ khóa vào máy chủ. payOS không có môi trường thử, nên phải thử bằng tiền thật, số nhỏ |
| Gateway trên cloud nhận tin báo rồi đẩy xuống tiệm | Là một phần riêng, chưa lên kế hoạch |
| Đăng ký địa chỉ nhận tin báo với hai bên | Cần địa chỉ trên cloud có trước |
| Hoàn tiền cho khách | Chưa tìm hiểu hai bên có giúp được gì không; nhân viên vẫn làm tay như kế hoạch 07 |

## 4. Tạo mã QR (đề xuất chi tiết)

- Thử theo thứ tự trong cài đặt `bank.order`, mặc định payOS rồi SePay. Chỉ bên nào có khóa trong biến môi trường mới tham gia.
- payOS có 4 giây để trả lời. Quá 4 giây, báo lỗi, hoặc trả về sai số tiền thì đổi qua SePay ngay trong lần bấm đó. iPad đợi tối đa 8 giây nên vẫn kịp.
- Bên nào vừa hỏng thì nghỉ 60 giây, để mấy khách sau khỏi phải đợi. Nếu bên nào cũng đang nghỉ thì vẫn thử lại, còn hơn từ chối khách.
- Không bên nào làm được: iPad hiện đúng màn "chuyển khoản đang trục trặc" đã có (`payment_offline`), khách trả tiền mặt.
- SePay không có đường gọi để tạo mã. Nó chỉ canh tài khoản, nên mã QR do mình tự vẽ bằng chuẩn VietQR với số tài khoản của tiệm. Vì vậy bước này không hỏng được.
- Đơn đã hiện mã của bên nào thì đợi tiền ở bên đó. Khách bấm lấy mã mới thì mã cũ vẫn còn tính nếu khách lỡ trả vào.

Nội dung chuyển khoản:

| Bên | Nội dung | Vì sao |
|---|---|---|
| payOS | `DL1417`, mua thêm là `DL1M012` | payOS chỉ cho 9 ký tự nếu tài khoản không liên kết qua họ. Vì vậy `shop.orderCodePrefix` dài tối đa 3 ký tự |
| SePay | `DL1-417 Cumulus` | Như kế hoạch 07 |

payOS còn đòi một con số riêng cho mỗi mã, không bao giờ trùng. Con số này ghép từ giờ (tới phần nghìn giây) với một số đếm, nên xóa dữ liệu làm lại vẫn không trùng.

## 5. Nhận tin báo và ghép tiền với đơn (đề xuất chi tiết)

- payOS: kiểm chữ ký HMAC-SHA256 trên phần `data`. Tìm đơn theo con số riêng ở mục 4, không cần đọc nội dung chuyển khoản. Tin mẫu mà payOS gửi lúc đăng ký địa chỉ thì bỏ qua.
- SePay: kiểm chữ ký HMAC-SHA256 trên giờ gửi và nguyên văn tin báo. Tìm đơn theo mã trong nội dung chuyển khoản. Tiền đi ra thì bỏ qua. Không từ chối tin cũ, vì tin đó có thể đã nằm chờ trên cloud lúc tiệm rớt mạng.
- Lưu xong mới trả lời `{"success": true}`. SePay đòi đúng câu này, sai một chữ là họ gửi lại.
- Tin gửi lại cùng mã giao dịch thì không tính lần hai.
- Ghép xong thì luật cũ giữ nguyên: mục 4 của kế hoạch 07 (đủ tiền, trễ, trùng, sai số tiền).

## 6. Hai bên báo cùng một khoản tiền (đề xuất chi tiết)

payOS với SePay có thể cùng canh một tài khoản, và khi tự hỏi lại SePay thì mã giao dịch trong danh sách khác với mã trong tin báo. Hai tin được coi là **cùng một khoản** khi:

- cùng tài khoản nhận, cùng số tiền, đến từ hai đường khác nhau, **và**
- cùng mã của ngân hàng, hoặc cùng một đơn và giờ trả cách nhau không quá 10 phút.

Mỗi tin chỉ ghép cặp với một tin của đường kia. Nhờ vậy khách lỡ chuyển hai lần thật thì bảng nhân viên vẫn hiện "chuyển trùng".

Nếu tin tới trước không rõ đơn, còn tin tới sau biết đơn nào, thì đơn nhận tiền và thẻ "tiền không rõ đơn" trên bảng tự đóng, có ghi chú.

## 7. Tự hỏi lại (đề xuất chi tiết)

- Đơn đang đợi tiền thì cứ 30 giây hỏi một lần, và hỏi thêm một lần cuối 5 phút sau khi thôi giữ đơn.
- payOS: hỏi từng mã. SePay: hỏi danh sách tiền vào từ lúc tạo đơn, một lần cho mọi đơn đang đợi.
- Danh sách của SePay có cả tiền không liên quan tới tiệm chụp. Khoản nào không có mã đơn trong nội dung thì bỏ qua, không tạo thẻ trên bảng nhân viên.
- Tiền tìm thấy đi đúng đường như tin báo, nên tin báo tới sau cũng không tính lần hai.

## 8. Khóa và an toàn

- Khóa chỉ nằm trong biến môi trường của máy chủ: `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `SEPAY_WEBHOOK_SECRET`, `SEPAY_API_TOKEN`. Không để trong repo, không để trong tệp cài đặt, không ghi vào nhật ký.
- Thiếu một khóa trong bộ thì dịch vụ không chịu chạy, để khỏi mở tiệm rồi mới biết.
- Có khóa thật thì không được bật ngân hàng giả.
- Có khóa SePay mà số tài khoản vẫn là số mẫu thì dịch vụ không chịu chạy, để tiền khách không đi lạc.

## 9. Con số tạm (nằm hết trong cài đặt)

| Mục | Số tạm |
|---|---|
| `bank.timeoutSeconds` | 4 giây |
| `bank.restSeconds` | 60 giây |
| `bank.askSeconds` | 30 giây |

Hai số nằm trong code vì không có lý do để đổi theo tiệm: 10 phút ở mục 6 và 5 phút ở mục 7.

## 10. Bài kiểm

Có một máy chủ payOS giả và một máy chủ SePay giả chạy ngay trong bài kiểm, làm theo tài liệu ngày 25/12. Kiểm: chữ ký mẫu in trong tài liệu payOS; payOS hỏng theo bốn kiểu; không bên nào chạy; mã mới, mã cũ; đơn mua thêm; hai bên báo trùng theo cả hai thứ tự và cùng một lúc; khách trả hai lần thật; tin báo bị lạc; tin giả chữ ký; khóa không lọt vào nhật ký.

Bài kiểm cũ của kế hoạch 07 giữ nguyên và vẫn qua hết.

## 11. Phải coi lại khi có tài khoản thật

Mấy điều này tài liệu không nói rõ, bản giả không trả lời được:

1. payOS và SePay có cùng canh một tài khoản ngân hàng được không. Được thì mục 6 dùng tới thật; không thì mỗi bên một tài khoản.
2. Mã ngân hàng và số tài khoản hai bên báo về có viết giống nhau không. Khác nhau thì mục 6 dựa vào đơn và giờ.
3. payOS gửi lại mấy lần khi mình không trả lời. Tài liệu không ghi, nên mục 7 lo phần này.
4. Từng loại tài khoản có giữ nguyên nội dung chuyển khoản không.

## 12. Câu hỏi còn chờ PO

1. Cả chuỗi dùng chung một tài khoản ngân hàng, hay mỗi tiệm một tài khoản? Một tiệm thì chưa cần trả lời; mở tiệm thứ hai thì phải chốt trước.
2. ~~Tiền tới sau khi đã thôi giữ đơn: nhân viên bấm mới ra vé, hay tự ra vé?~~ Đã chốt ngày 25/12: tự ra vé.
