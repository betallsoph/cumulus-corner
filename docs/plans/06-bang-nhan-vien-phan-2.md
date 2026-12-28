# Kế hoạch: Bảng nhân viên, phần 2 (đối soát tiền mặt theo ca, đơn mua thêm từ buồng)

Tệp này là kế hoạch phần 2 của bảng nhân viên (`web/staff-portal/`), kèm phần việc ở máy chủ thanh toán giả và cổng API. Các bước làm cụ thể cho agent nằm ở tệp đi kèm: [`06-bang-nhan-vien-phan-2-implement.md`](06-bang-nhan-vien-phan-2-implement.md). Phần 1 ở [`03-bang-nhan-vien.md`](03-bang-nhan-vien.md).

Bản tiếng Anh: [`06-bang-nhan-vien-phan-2.en.md`](06-bang-nhan-vien-phan-2.en.md) và [`06-bang-nhan-vien-phan-2-implement.en.md`](06-bang-nhan-vien-phan-2-implement.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`, các mục 4.8, 6.2, 7.4, 8.4, 8.5, 13.5; hợp đồng hiện có [`shared-contracts/api/staff.md`](../../shared-contracts/api/staff.md) và [`shared-contracts/api/gateway.md`](../../shared-contracts/api/gateway.md).
- Tình trạng: **bản đề xuất**, Claude viết ngày 20/12 ngay sau khi PO chốt ba câu về đối soát. Phần 2 chạy bằng máy chủ thanh toán giả như phần 1. Mọi chỗ không ghi "Đã chốt" là đề xuất, chờ PO duyệt. Agent dựng xong bản đầu chiều 20/12, Claude rà rồi gộp vào main cùng ngày; PO chưa chạy thử trên máy.

**Cách đọc tệp này**

- **Đã chốt**: PO đã quyết, có ghi trong docx. Agent không được đổi.
- **Đề xuất**: Claude đề nghị, PO chưa chốt. Agent làm theo đề xuất nhưng mọi con số tạm phải nằm trong tệp cấu hình, để PO đổi ở một chỗ.
- Chỗ nào tệp này không nói tới thì agent không tự nghĩ ra tính năng mới. Ghi lại thành câu hỏi trong báo cáo.

---

## 1. Phần 2 làm gì

Hai việc. Một là **ca làm và đối soát tiền mặt**: đầu ca nhân viên đếm két rồi nhập số; trong ca, mọi khoản tiền mặt nhân viên bấm "Đã thu" được tính vào ca đang mở; cuối ca hệ thống tính ra số tiền phải có trong két, nhân viên đếm rồi nhập số đếm được, lệch nhiều thì báo quản lý khu vực và chủ tiệm. Hai là **đơn mua thêm từ buồng**: khách mua in thêm hay bản số ở máy buồng, bảng nhân viên hiện thẻ "[Buồng 1] In thêm 1 tấm, đợi thu 15.000đ", nhân viên thu tiền rồi bấm "Đã thu" hoặc "Hủy".

App buồng chưa có, nên phần 2 có thêm một **máy buồng giả** (lệnh chạy trên máy) gọi qua cổng API bằng khóa của máy buồng, để tạo đơn mua thêm như buồng thật.

## 2. Những gì đã chốt (lấy từ docx)

- **Đã chốt** (8.5, PO dặn làm kỹ): cuối ca, từ các đơn tiền mặt đã xác nhận, hệ thống tính ra số tiền phải có trong két; nhân viên đếm rồi nhập số đếm được; lệch thì báo.
- **Đã chốt** (PO, 20/12): lệch từ 10.000đ trở lên thì báo; lệch dưới 10.000đ chỉ ghi lại để xem cuối tháng. Con số 10.000đ nằm trong cài đặt.
- **Đã chốt** (PO, 20/12): đầu ca nhân viên đếm két rồi nhập số đầu ca. Tiền phải có cuối ca bằng số đầu ca cộng tiền mặt thu trong ca.
- **Đã chốt** (PO, 20/12): két lệch thì báo cả quản lý khu vực lẫn chủ tiệm; quản lý khu vực xử lý, chủ tiệm được báo kèm.
- **Đã chốt** (7.4): bảng nhân viên hiện thẻ cho đơn mua thêm, ví dụ "[Buồng 1] In thêm 1 tấm, đợi thu 15k"; khách đưa tiền mặt hoặc quét mã; nhân viên bấm "Đã thu" hoặc "Hủy".
- **Đã chốt** (8.4): ảnh của gói in liền; chỉ phần mua thêm mới chờ nhân viên xác nhận. Mua thêm bản số thì mở quyền tải sau khi nhân viên bấm "Đã thu", hoặc khi cổng thanh toán báo tiền về nếu khách trả bằng mã trên máy buồng.
- **Đã chốt** (6.2): in thêm 15k mỗi tấm; nâng cấp bản số và video 10k.
- **Đã chốt** (13.5): bảng nhân viên hiện trạng thái đơn mua thêm: chờ thu, đã thu, hủy.
- **Đã chốt** (4.8): mỗi máy (iPad ở cửa, từng máy buồng, máy nhân viên) có một khóa riêng; cổng API từ chối máy lạ và chỉ cho mỗi loại máy gọi đúng phần của nó.

## 3. Chưa làm trong phần 2, và vì sao

| Việc | Vì sao chưa làm |
|---|---|
| So số lượt buồng chụp với số vé bán (8.5) | Cần app buồng ghi lượt chụp; app buồng chưa có |
| Lệnh in thật cho phần in thêm | print-worker chưa bàn (12.7). Bản này chỉ ghi trạng thái "chờ in" |
| Gửi báo lệch thật tới điện thoại quản lý và chủ tiệm | Chưa có app quản lý khu vực, chưa chốt kênh gửi. Bản này ghi vào hộp báo giả và hiện trên bảng |
| Mở khóa bản số thật trên trang tải ảnh số | Phần chạy phía sau trên cloud chưa làm (13.6). Bản này chỉ ghi cờ "đã mở bản số" |
| Đăng nhập nhân viên bằng mã riêng | Chưa bàn. Bản này dùng ô nhập tên người trực ca (đề xuất, mục 4) |

## 4. Ca làm và đối soát tiền mặt (đề xuất chi tiết)

- **Đề xuất**: mỗi tiệm có một két, nên mỗi tiệm chỉ có **một ca đang mở** cùng lúc.
- **Mở ca**: nhân viên nhập tên người trực ca và số tiền đếm được trong két. Nếu ca trước có số đếm cuối ca, hệ thống so với số đầu ca này: lệch từ ngưỡng trở lên thì báo "lệch giữa hai ca", lệch nhỏ hơn thì ghi lại. Có vậy mới biết tiền hụt ở ca nào.
- **Trong ca**: tiền mặt thu được tính vào ca đang mở **ngay lúc bấm**, gồm: đơn vé trả tiền mặt nhân viên bấm "Đã thu", vé tay trả tiền mặt (từ 26/12 vé tay còn trả được bằng chuyển khoản, mục 12), đơn mua thêm trả tiền mặt nhân viên bấm "Đã thu". Mỗi khoản ghi lại giờ, số tiền, mã ca.
- **Đề xuất**: chưa mở ca thì không bấm được "Đã thu" tiền mặt và không tạo được vé tay trả tiền mặt; máy chủ trả 409 `no_open_shift`, bảng hiện "Mở ca trước khi thu tiền mặt". Như vậy không khoản tiền mặt nào nằm ngoài ca.
- **Đóng ca**: bảng hiện tiền phải có = số đầu ca + tiền mặt thu trong ca, kèm danh sách từng khoản để nhân viên đếm lại. Nhân viên nhập số đếm được và ghi chú nếu có. Lệch = số đếm được − tiền phải có.
  - Lệch bằng 0: khớp.
  - Lệch khác 0 nhưng nhỏ hơn ngưỡng: ghi lại là "lệch nhỏ", không báo.
  - Lệch từ ngưỡng trở lên, thiếu hay dư đều tính: báo quản lý khu vực và chủ tiệm.
- **Đề xuất**: ca đã đóng thì không sửa được; muốn đính chính thì ghi chú ở ca sau. Bản báo lệch cũng không xóa được.
- **Báo lệch**: máy chủ tạo một bản báo (ca nào, tiệm nào, tiền phải có, số đếm, lệch, ghi chú, gửi cho ai) và gửi tới hai người nhận trong cài đặt (quản lý khu vực, chủ tiệm). Bản này "gửi" bằng hộp báo giả: lưu lại, ghi nhật ký, và bảng nhân viên hiện một dải đỏ cho tới hết ngày.

## 5. Đơn mua thêm từ buồng (đề xuất chi tiết)

> PO chốt 27/12: khách chọn món và coi giá **trong buồng**, bấm xác nhận, rồi ra **quầy** trả tiền mặt hoặc quét mã. Nhân viên xác nhận hay tiền về thì mới in thêm hoặc mở bản số. Buồng không còn mã QR.

- Máy buồng tạo đơn: các món (in thêm N tấm, bản số và video, hoặc chụp lại). Đơn nào cũng bắt đầu ở trạng thái chờ thu ở quầy. Số buồng lấy từ khóa của máy buồng, không lấy từ dữ liệu gửi lên. Giá lấy từ bảng giá của máy chủ, không lấy từ máy buồng.
- **Đề xuất**: bảng giá món mua thêm nằm ở `shared-contracts/data/addons.json` (in thêm 15.000đ/tấm, bản số và video 10.000đ), máy chủ đọc từ đó.
- Trả tiền mặt: đơn ở trạng thái **chờ thu**, hiện thẻ ở cột "Cần xử lý": "[Buồng 1] In thêm 1 tấm, đợi thu 15.000đ", có nút "Đã thu" và "Hủy". "Đã thu" chuyển sang **đã thu** và tính vào ca; "Hủy" chuyển sang **hủy**, phải ghi lý do.
- Quét mã: nhân viên bấm "Hiện mã QR" trên thẻ, khách quét ngay trên màn của quầy. Đơn chuyển sang chờ tiền, máy chủ giả tự coi như đã trả sau vài giây (giống đơn vé). Mã hết hạn sau 30 phút thì đơn quay về chờ thu. Khoản này không tính vào két.
- Sau khi đã thu hoặc đã trả: phần in thêm ghi "chờ in"; phần bản số ghi "đã mở bản số". Đơn có chụp lại thì ảnh của lượt đó chưa in: thu tiền xong máy mới in, bấm "Hủy" thì máy in bằng mấy tấm chụp lần đầu ([kế hoạch 18](18-giu-luot-chup.md)). Máy buồng xem được trạng thái đơn của mình.
- Đơn chờ thu quá lâu: **đề xuất** sau 30 phút thẻ chuyển màu nhắc, không tự hủy (số phút nằm trong cài đặt).

## 6. Hợp đồng API (tóm tắt, agent viết bản đầy đủ)

Thêm vào hợp đồng bảng nhân viên (`staff.md`, `staff.en.md`, `staff.openapi.yaml`, JSON Schema), địa chỉ gốc `/api/payment/staff`:

| Lần gọi | Trả về |
|---|---|
| `GET {API}/shift` | 200 ca đang mở (hoặc `null`) và tóm tắt ca vừa đóng |
| `POST {API}/shift/open` | Gửi tên người trực, số đầu ca. 201 ca mới; 409 `shift_already_open` |
| `POST {API}/shift/close` | Gửi số đếm được, ghi chú. 200 ca đã đóng kèm tiền phải có, lệch, mức lệch, bản báo nếu có; 409 `no_open_shift` |
| `GET {API}/shifts?day=YYYY-MM-DD` | 200 các ca trong ngày |
| `GET {API}/alerts?day=YYYY-MM-DD` | 200 các bản báo lệch trong ngày |
| `GET {API}/addons?day=YYYY-MM-DD` | 200 các đơn mua thêm trong ngày |
| `POST {API}/addons/{id}/confirm-cash` | 200 đơn; 409 nếu không còn chờ thu, hoặc `no_open_shift` |
| `POST {API}/addons/{id}/cancel` | Gửi lý do. 200 đơn; 409 nếu không còn chờ thu |

Đổi ở đường cũ: `POST {API}/orders/{id}/confirm-cash` và `POST {API}/tickets` trả 409 `no_open_shift` khi chưa mở ca. Kênh báo liền tay thêm các loại tin `shift`, `addon`, `alert`.

Hợp đồng mới cho máy buồng (`booth.md`, `booth.en.md`, `booth.openapi.yaml`), địa chỉ gốc `/api/payment/booth`:

| Lần gọi | Trả về |
|---|---|
| `GET {API}/catalog` | 200 bảng giá món mua thêm |
| `POST {API}/addons` | Gửi các món và cách trả. 201 đơn; 400 nếu món lạ hoặc số tấm không hợp lệ |
| `GET {API}/addons/{id}` | 200 đơn; 404 nếu không phải đơn của buồng này |

Cổng API: loại máy `booth` được gọi `/api/payment/booth/`; máy buồng không gọi được đường của nhân viên hay iPad, và ngược lại.

## 7. Màn hình (đề xuất)

- Thanh trên cùng hiện tình trạng ca: "Ca của Lan, mở 08:00, đầu ca 500.000đ, đã thu tiền mặt 1.250.000đ" và nút "Đóng ca". Chưa có ca thì hiện nút lớn "Mở ca".
- Hộp mở ca: ô tên, ô số tiền đầu ca (bàn phím số, định dạng tiền Việt).
- Hộp đóng ca: số đầu ca, danh sách từng khoản tiền mặt trong ca, tổng tiền phải có; ô số đếm được; ghi chú; bấm xác nhận thì hiện kết quả khớp, lệch nhỏ, hoặc lệch phải báo.
- Cột "Cần xử lý" có thêm thẻ đơn mua thêm chờ thu. Bảng đơn có thêm phần đơn mua thêm.
- Có lệch phải báo thì hiện dải đỏ ở đầu bảng: "Ca của Lan lệch −20.000đ, đã báo quản lý khu vực và chủ tiệm".
- Thêm mục "Ca hôm nay": danh sách ca, mỗi ca có đầu ca, tiền mặt thu, tiền phải có, số đếm, lệch.
- Giữ kiểu giao diện và cỡ chữ của bảng nhân viên phần 1. Không emoji, không biểu tượng.

## 8. Con số tạm (nằm hết trong cài đặt)

| Con số | Giá trị | Ở đâu |
|---|---|---|
| Ngưỡng lệch phải báo | 10.000đ (Đã chốt) | cài đặt máy chủ thanh toán giả |
| Người nhận báo | quản lý khu vực, chủ tiệm (Đã chốt), tên mẫu | cài đặt máy chủ thanh toán giả |
| Giá in thêm, bản số và video | 15.000đ/tấm, 10.000đ (Đã chốt) | `shared-contracts/data/addons.json` |
| Số tấm in thêm tối đa một đơn | 10 (đề xuất) | `addons.json` |
| Thẻ chờ thu chuyển màu nhắc | 30 phút (đề xuất) | `web/staff-portal/src/config.ts` |
| Đơn quét mã tự coi như đã trả | vài giây, như đơn vé | cài đặt máy chủ thanh toán giả |

## 9. Bài kiểm

- Máy chủ thanh toán giả (Go): mở ca, đóng ca, chỉ một ca mở mỗi tiệm, 409 khi chưa mở ca, tiền phải có đúng, mức lệch ở biên (9.999đ là lệch nhỏ, 10.000đ và −10.000đ là phải báo), lệch giữa hai ca, bản báo gửi đủ hai người nhận, ca đóng rồi không sửa được, đơn mua thêm tiền mặt và quét mã, hủy, giá lấy từ máy chủ, số buồng lấy từ khóa, tin trên kênh báo liền tay.
- Bảng nhân viên: bài kiểm nhỏ cho phép tính và định dạng; bài kiểm trên trình duyệt cho mở ca, thu tiền, đơn mua thêm, đóng ca khớp, lệch nhỏ, lệch phải báo (dải đỏ hiện).
- Bài kiểm trọn luồng qua cổng: máy buồng giả dùng khóa buồng tạo đơn mua thêm qua cổng, thẻ hiện trên bảng, bấm "Đã thu", đóng ca thấy khoản đó trong tiền phải có; khóa buồng gọi đường nhân viên bị chặn, khóa nhân viên gọi đường buồng bị chặn.
- Không bỏ qua, chạy lại hay nới bài kiểm cho qua.

## 10. PO sẽ thấy gì

Chạy `api-gateway/scripts/dev-up.sh`, mở bảng nhân viên, bấm "Mở ca" nhập 500.000đ. Mua một vé tiền mặt ở trang mua vé rồi bấm "Đã thu". Chạy lệnh máy buồng giả để tạo đơn "In thêm 1 tấm", thấy thẻ hiện lên, bấm "Đã thu". Bấm "Đóng ca": thấy tiền phải có, nhập số đếm thử lệch 20.000đ để thấy dải đỏ.

## 11. Câu hỏi còn chờ PO

1. Người trực ca: nhập tên như bản này, hay về sau mỗi nhân viên có mã đăng nhập riêng?
2. Báo lệch thật gửi qua đâu: Zalo của quản lý và chủ tiệm, hay app quản lý khu vực khi có?
3. Lệch giữa hai ca (số đếm cuối ca trước khác số đếm đầu ca sau) có cần báo như bản này đề xuất không?
4. Khách trả đơn mua thêm bằng mã QR (từ 27/12 là quét ở quầy): dùng chung cổng thanh toán với vé (8.2)?

## 12. Thêm ngày 26/12: vé tay trả bằng chuyển khoản, và thẻ máy in

Tiệm đầu tiên không có iPad ở cửa. Nhân viên bán mọi vé trên bảng này, khách trả tiền mặt hoặc quét mã chuyển khoản ở quầy. Bảng cũng cho thấy máy in, theo hợp đồng [`print.md`](../../shared-contracts/api/print.md).

### Vé tay trả bằng chuyển khoản

- "Tạo vé tay" hỏi khách trả bằng gì. **Tiền mặt** như trước và cần mở ca. **Chuyển khoản** không cần ca, vì không có tiền mặt nào vào két: máy chủ tạo đơn chờ tiền, đi qua đúng các cổng thanh toán và luật tiền của đơn iPad (payOS trước, SePay dự phòng).
- Hộp hiện mã QR lớn, kèm số tiền, tài khoản và nội dung chuyển khoản. Tiền về thì mã vé tự hiện ra.
- Đóng hộp không mất gì. Đơn vẫn nằm trong danh sách; "Hiện mã QR" mở lại khi đơn chưa trả, "Hủy" thì bỏ đơn.
- Giảm 20% cho lượt chụp nữa trong ngày cũng dùng được ở đây: nhân viên gõ mã vé cũ. Máy chủ đã có luật này cho iPad, nên chỉ thêm một ô nhỏ và một đường gọi mới cho nhân viên, `POST /repeat-offers`.

**Đề xuất**, chờ PO xác nhận:

- Mở hộp ra thì đang chọn sẵn tiền mặt.
- Muốn đổi từ chuyển khoản sang tiền mặt thì hủy đơn rồi bán lại.
- Mã QR dùng được suốt thời gian giữ đơn là 30 phút, như trên iPad.
- Gõ sai mã vé cũ năm lần liền thì ô giảm giá khóa 5 phút, cùng luật với iPad. Vé giá thường vẫn bán được.

### Thẻ máy in

- Cột phải hiện từng máy in: trạng thái, đang bị gì, còn bao nhiêu tờ trong khay, sắp hết giấy, những màu mực mà máy in có báo mức, và mấy lệnh đang chờ. "Đã nạp giấy" hỏi trong khay đang có mấy tờ, điền sẵn số đầy khay.
- Mỗi lệnh in bị dừng là một thẻ ở cột "Cần xử lý", ghi việc cần làm bằng lời dễ hiểu, cho từng lý do trong hợp đồng: hết giấy, kẹt giấy, nắp mở, hết mực, máy in mất kết nối, in lâu quá, lỗi lạ. Nút: thử lại, in lại (có lý do, 1 tới 12 bản) và hủy in (có lý do). Thẻ hiện cả ghi chú mà máy chủ in gửi kèm, ví dụ khi không chắc tờ giấy đã ra chưa.
- "Danh sách in hôm nay" liệt kê các lệnh in trong ngày, để in lại lệnh đã xong.
- Phần in có địa chỉ riêng là `VITE_PRINT_API`. Máy chủ in không trả lời thì có một dòng đỏ báo, phần còn lại của bảng vẫn chạy. Bảng có địa chỉ thanh toán thật mà không có địa chỉ in thì không hiện phần in, không bao giờ hiện máy in giả.

**Đề xuất**, chờ PO xác nhận:

- Lệnh in bị dừng đứng trên các đơn ở cột "Cần xử lý", vì máy in dừng thì mọi buồng đều phải chờ.
- In lại chọn sẵn 1 bản, không theo số bản của lệnh đầu.
- In lại một lệnh đang bị dừng không hủy lệnh đó: hộp có ghi rằng lệnh cũ vẫn sẽ in nếu không hủy.

Cổng đã cho máy nhân viên gọi `/api/print/staff/`, và `api-gateway/scripts/build-dist.sh` dựng bảng với đúng địa chỉ đó. Lệnh in lại không có mã riêng, nên gửi lại sau khi rớt mạng có thể in hai lần; bảng nhắc nhân viên xem danh sách hôm nay trước. Hợp đồng có thể thêm mã cho lệnh in lại, như lệnh in gửi từ buồng.
