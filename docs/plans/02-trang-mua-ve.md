# Kế hoạch: Trang mua vé trên iPad ở cửa

Tệp này là kế hoạch của riêng trang mua vé. Các bước làm cụ thể cho agent nằm ở tệp đi kèm: [`02-trang-mua-ve-implement.md`](02-trang-mua-ve-implement.md).

Bản tiếng Anh: [`02-trang-mua-ve.en.md`](02-trang-mua-ve.en.md) và [`02-trang-mua-ve-implement.en.md`](02-trang-mua-ve-implement.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit. Hai bản lệch nhau thì theo bản tiếng Việt (đề xuất).

- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`, các mục 7.1, 7.6, 8, 9.3, 13.1, 13.2, 13.5, 13.6, 13.7.
- Số 01 để dành cho trang gửi ảnh nền (đã làm bản đầu trước khi có tệp kế hoạch), đúng như ví dụ ở mục 0.3.
- Tình trạng: agent đã làm trên nhánh `pos-page`, đã áp giao diện roomio (mục 4, phần "Giao diện chung") và sửa các lỗi Claude tìm thấy; ngày 17/12 Claude kiểm rồi gộp vào `main`, kèm phần chạy bài kiểm bằng lõi Safari. Còn chờ PO chạy thử trên iPad thật bằng Safari.

**Cách đọc tệp này**

- **Đã chốt**: PO đã quyết, có ghi trong docx. Agent không được đổi.
- **Đề xuất**: Claude đề nghị, PO chưa chốt. Agent làm theo đề xuất nhưng mọi con số tạm phải nằm trong `src/config.ts`, mọi câu chữ phải nằm trong `src/i18n.ts`, để PO đổi ở một chỗ.
- Chỗ nào tệp này không nói tới thì agent không tự nghĩ ra tính năng mới. Ghi lại thành câu hỏi trong phần bàn giao (xem tệp implement).

---

## 1. Trang này làm gì

Khách đứng trước cửa tiệm, tự mua vé trên iPad:

1. Chọn gói chụp và số người trong nhóm.
2. Nhập số Zalo để nhận mã vé và ảnh (gói không có ảnh số thì bỏ qua bước này).
3. Trả tiền bằng mã VietQR, hoặc bấm "Trả tiền mặt ở quầy".
4. Nhận số thứ tự (công khai, TV gọi số này) và mã PIN 6 số (bí mật, nhập trên iPad trong buồng).

Trang này **không** làm phần chạy phía sau (payment, api-gateway), bảng nhân viên, TV gọi số. Giống trang gửi ảnh nền: trang chạy được ngay bằng dữ liệu giả, đúng theo hợp đồng API ở mục 8. Sau này phần chạy phía sau làm đúng hợp đồng đó là ráp vào chạy được.

## 2. Những gì đã chốt (trích docx)

| Chuyện | Đã chốt | Mục docx |
|---|---|---|
| Làm bằng gì | Trang web (React, TypeScript, dựng bằng Vite). Không làm app Swift riêng | 13.1, 13.2 |
| Đặt ở đâu | Máy chủ trong tiệm, iPad mở qua mạng nội bộ. Lý do: nhanh, rớt internet vẫn mở được và vẫn bán vé tiền mặt được | 13.1 |
| Thư mục | `web/customer-portal/pos/` | 13.1 |
| Số màn | 5 màn (tạm chốt): Màn chờ, Chọn gói, Thông tin, Thanh toán, Xong | 7.1, 13.2 |
| Màn chờ | Chạy ảnh mẫu; "Chạm để bắt đầu"; chọn tiếng Việt hoặc tiếng Anh; dòng tình trạng hàng chờ, ví dụ "Đang chờ: 2 nhóm, khoảng 15 phút" | 13.2 |
| Chọn gói | 5 thẻ gói lấy từ dữ liệu chung (đổi giá khỏi sửa code); làm nổi gói VIP Đêm; có hỏi số người trong nhóm | 13.2 |
| Thông tin | Số Zalo để nhận ảnh, ô đồng ý nhận tin. Gói Học Sinh không có bản số thì bỏ qua màn này | 13.2, 9.3 |
| Thanh toán | Mã VietQR có sẵn số tiền và nội dung đơn; đồng hồ đếm ngược; dòng "đang chờ tiền về"; nút "Trả tiền mặt ở quầy". Trả tiền mặt thì đơn hiện lên bảng nhân viên chờ bấm xác nhận | 13.2 |
| Xong | Số thứ tự (ví dụ A023) và mã PIN 6 số; có số Zalo thì gửi luôn mã qua Zalo; khoảng 30 giây sau tự về màn chờ | 7.1, 13.2 |
| Mã PIN | 6 số, dùng một lần, hết hạn sau 30 tới 60 phút. Số thứ tự và mã PIN là hai mã khác nhau | 7.1, 8.3 |
| Bỏ dở | Không ai chạm 60 tới 90 giây thì tự về màn chờ. Nhân viên bấm được "Đưa iPad về màn chờ" trên bảng nhân viên | 13.2, 13.5 |
| Đơn đang chờ tiền | Về màn chờ chỉ đưa màn hình về; đơn vẫn giữ tới khi hết hạn, khách chuyển khoản trễ vẫn khớp được | 13.5 |
| Tiền về trễ, chuyển trùng, sai số tiền | Không được nuốt tiền khách: cấp vé hoặc báo nhân viên xử lý | 7.6, 13.2 |
| iPad tải lại trang khi đang chờ tiền | Trạng thái đơn nằm ở máy chủ, mở lại vẫn thấy đơn cũ | 13.2 |
| Rớt internet | Ẩn mã QR ngân hàng, chỉ còn trả tiền mặt | 13.2 |
| Khách bấm lung tung | Khóa iPad chỉ chạy đúng trang này bằng Truy cập được hướng dẫn của iPadOS | 13.2 |
| iPad báo trạng thái | Báo về máy chủ đều đặn (ví dụ vài giây một lần): đang ở màn nào, còn kết nối không | 13.5 |
| Ngôn ngữ | Chỉ tiếng Việt và tiếng Anh; khách Hàn dùng tiếng Anh | 13.1 |
| Ô đồng ý chiếu TV, làm mosaic | Không hỏi ở iPad cửa; hỏi ở cuối phiên trong buồng | 13.2 |
| Giao diện | Lấy **chính xác** giao diện của roomio: màu, phông, viền, bóng, bo góc, hiệu ứng bấm (lún rồi nảy khi chạm), hover, kiểu nút, kiểu thẻ. Chép từ code gốc của roomio, không nhìn ảnh rồi đoán | 13.7 |
| Hình thức | Không emoji, không biểu tượng (roomio có dùng biểu tượng, trang này thì không) | 13.7 |
| Gửi kèm khóa thiết bị | Mỗi máy (iPad ở cửa...) có một khóa riêng; gateway từ chối máy lạ | 4.8 |
| Kênh báo trạng thái liền tay | Gateway có kênh này để iPad biết tiền đã về mà đổi màn | 4.8 |

## 3. Luồng tổng quát

```
Màn chờ
  └─ chạm ─> Chọn gói + số người
               └─ gói có ảnh số ─> Thông tin (Zalo) ─┐
               └─ gói không có ảnh số ───────────────┤
                                                     v
                                              Thanh toán
                     ┌──────────────┬───────────┼────────────────┐
                 tiền về,       bấm trả       tiền sai số,     ngân hàng
                 có vé          tiền mặt      về trễ không vé   gián đoạn
                     v              v              v                v
                    Xong      Mời ra quầy     Mời ra quầy      chỉ còn nút
                     │       trả tiền mặt    nhờ nhân viên     trả tiền mặt
                     └──────── tự về Màn chờ ──────┘

Ở bất kỳ màn nào:
  - mất liên lạc với máy chủ  -> Tạm ngưng bán vé (tự hồi lại khi có kết nối)
  - nhân viên bấm "Đưa iPad về màn chờ" -> Màn chờ
  - không ai chạm quá lâu (màn 2, 3) -> nhắc "Bạn còn đó không?" -> Màn chờ
```

5 màn chính là đã chốt. Ba màn phụ (Mời ra quầy trả tiền mặt, Mời ra quầy nhờ nhân viên, Tạm ngưng bán vé) và lớp nhắc là **đề xuất**: chúng không thêm bước cho khách, chỉ là cách trang hiện các tình huống mà docx bắt phải tính trước.

## 4. Từng màn

Kích thước: iPad ở cửa đứng yên một chỗ, nên trang chỉ làm **nằm ngang** (PO chốt 25/12), không còn bản dọc. **Đề xuất** (25/12): dùng iPad 13 inch (1366×1024). Trang vẽ theo cỡ 11 inch (1180×820), lên 13 inch thì mọi thứ to thêm một phần năm; nhờ vậy lỡ hư máy lớn thì mượn iPad 11 inch thế tạm.

Nút bấm cao tối thiểu 64px, chữ thường 20px trở lên. Không có ô nhập chữ nào gọi bàn phím của iPad lên (xem màn 3).

Mọi màn phải nằm gọn trong một màn hình iPad, không phải cuộn, ở cả cỡ 13 inch và 11 inch, kể cả khi đang hiện dải chữ chạy thử. Khách đứng ở máy bán vé thường không biết cuộn.

### Giao diện chung (theo roomio)

**Đã chốt** (PO, 14/12): lấy chính xác giao diện của roomio (repo `betallsoph/roomio`, trên máy PO ở `~/Desktop/xxx/roomio`). Mọi giá trị chép từ code gốc, không nhìn ảnh rồi đoán.

Các tệp gốc trong roomio:

| Tệp | Lấy gì |
|---|---|
| `apps/web/src/routes/layout.css` | Token trong `@theme`, bóng `--shadow-primary` / `--shadow-secondary`, màu nút chính, `.roomio-button`, `.roomio-button-white`, `.roomio-card`, `.roomio-blue-card`, `.roomio-window*`, `.roomio-tabs` / `.roomio-tab*`, `.segmented-control*`, `.roomio-grid-bg`, quy tắc lúc bấm (lún 1px, mất bóng), `.tap-sink`, `.tap-bounce` và `@keyframes tap-bounce`, hover vệt trắng loang tròn, các chuyển động nhỏ của chữ, chặn chớp khi chạm |
| `apps/web/src/routes/+layout.svelte` | Ba hàm chạy toàn trang: chạm thì lún (`tap-sink`), 100ms sau đổi sang nảy (`tap-bounce`), chỉ với chạm; đặt điểm loang hover theo chỗ con trỏ vào; gỡ lớp nảy khi chạy xong |
| `apps/web/src/lib/tap-target.ts` | Phần tử nào được lún nảy |
| `apps/web/src/lib/roomio-button-classes.ts`, `RoomioButton.svelte` | Các kiểu nút (chính, phụ, nguy hiểm, chữ, đường dẫn) và lúc đang bận |
| `packages/ui/src/button-feedback.core.ts`, `button-feedback.css` | Hiệu ứng nút lúc đang bận và lúc xong |
| `apps/web/src/lib/showcase/`, `apps/web/src/routes/showcase/+page.svelte` | Mẫu chuẩn của chữ, màu, nút, thẻ, ô nhập, tab, trạng thái, khung cửa sổ |
| `apps/web/static/fonts/GoogleSansOTF/` | Phông Google Sans 400, 500, 700 |

Cách áp (**đề xuất**, ghi trong prompt giao agent ngày 14/12):

- **Đã chốt** (PO để Claude quyết, 15/12): dùng `tailwindcss` và `@tailwindcss/vite` 4.3.3, đúng số bản roomio đang khóa, để các lớp như `bg-blue-200`, `rounded-lg`, `shadow-secondary` ra y giá trị bên roomio. Tailwind 4 tính màu theo kiểu riêng, chép mã màu bằng tay sẽ lệch.
- Chép nguyên văn các quy tắc CSS, giữ nguyên tên lớp; viết lại ba hàm toàn trang thành một hook React chạy y hệt.
- Nút chính dùng kiểu nút chính của roomio, nút phụ dùng kiểu phụ. Thẻ gói dùng `roomio-card`, mỗi gói một màu nền (xem màn 2); gói đang chọn lún xuống như lúc bấm của roomio, kèm nhãn "Đang chọn"; gói VIP Đêm có nhãn chữ xanh "Gợi ý của tiệm". Thanh bước dùng `roomio-tabs`. Chọn số người dùng `segmented-control`. Ảnh mẫu, mã QR, số thứ tự, mã PIN đặt trong `roomio-window`. Nền dùng `roomio-grid-bg`.
- **Đã chốt** (PO, 15/12): chỗ duy nhất khác roomio là **kích thước**: roomio làm cho máy tính (chữ nút 14px), trang này đứng ở cửa trên iPad nên giữ nút cao tối thiểu 64px, chữ thường 20px trở lên. Màu, viền, bóng, bo góc, độ đậm chữ, thời gian hiệu ứng thì y hệt.

### Màn 1. Màn chờ

- Ảnh mẫu chạy nối nhau, mỗi ảnh khoảng 6 giây, chuyển mờ dần. Chưa có ảnh thật: dùng 4 ô màu tạm có chữ "Ảnh mẫu 1"... đặt trong `public/samples/`, PO thay sau. Máy đặt chế độ giảm chuyển động thì đứng yên ở ảnh đầu.
- Tên tiệm "Cumulus Corner".
- Dòng hàng chờ, lấy từ máy chủ:
  - Có nhóm chờ: "Đang chờ: {n} nhóm, khoảng {m} phút".
  - Không có ai: "Không phải chờ, vào chụp liền" (**đề xuất** câu chữ).
  - Không lấy được số: ẩn dòng này, không hiện số cũ.
- **Đề xuất** cách gộp "Chạm để bắt đầu" với chọn ngôn ngữ: hai nút to đặt cạnh nhau, "Tiếng Việt · Chạm để bắt đầu" và "English · Touch to start". Bấm nút nào thì vào màn 2 bằng tiếng đó. Bớt được một lần chạm.
- Mỗi lần về màn chờ: trang quay về tiếng Việt, xóa mọi lựa chọn cũ, tải lại danh sách gói.

### Màn 2. Chọn gói

- Thanh bước ở trên: "Chọn gói · Zalo · Thanh toán", bước hiện tại in đậm. Gói không có ảnh số thì thanh bước bỏ chữ "Zalo". Chỉ là chữ, không biểu tượng; kiểu tab của roomio.
- Nút đổi ngôn ngữ nhỏ ở góc (có trên mọi màn trừ màn chờ), đổi tại chỗ, không mất lựa chọn.
- 5 thẻ gói, thứ tự theo bậc, một hàng. PO chê thẻ toàn chữ (25/12), nên thẻ còn ít chữ và có hình. Mỗi thẻ có:
  - Hình vẽ những gì khách cầm về: đúng số tờ ảnh của gói (dải dọc hay tấm lớn), gói có ảnh số thì thêm cái điện thoại. Số tờ và kiểu tờ lấy từ `prints` trong dữ liệu gói. Hình vẽ là tạm, có ảnh mẫu thật thì thay.
  - Tên gói, giá ("99.000đ" / "99,000 VND").
  - Mấy tờ ảnh ("2 dải ảnh", "5 tấm ảnh lớn"), mấy phút.
- Một dòng dưới hàng thẻ ghi đủ chi tiết của gói đang chọn: phút trong buồng, số kiểu chụp, thành phẩm. Chưa chọn thì ghi "Chạm vào một gói để coi gói đó có gì."
- **Mỗi gói một màu nền** (ý PO, 15/12; Claude chọn màu). Dùng màu mức 100 của Tailwind, cùng độ nhạt với thẻ xanh của roomio (`blue-100`), giữ nguyên viền đen 2px và bóng cứng của `roomio-card`. Màu gắn theo bậc gói (`tier`), để thêm hay đổi gói khỏi sửa nhiều:

  | Bậc | Gói | Màu nền |
  |---|---|---|
  | 1 | Học Sinh Đà Lạt | `bg-yellow-100` |
  | 2 | Đà Lạt Cặp Đôi | `bg-pink-100` |
  | 3 | Nhóm Bạn Du Hí | `bg-green-100` |
  | 4 | Combo VIP Đêm | `bg-violet-100` |
  | 5 | Gói Thượng Lưu | `bg-orange-100` |
  | khác | gói mới chưa có màu | nền trắng như `roomio-card` |

- **Gói đang chọn** (Claude chọn, 15/12): vì gói nào cũng có màu, thẻ đang chọn không đổi màu nữa mà đứng ở dáng "đang bấm" của roomio (lún 1px, mất bóng, đúng quy tắc lúc bấm trong `layout.css`), kèm nhãn chữ "Đang chọn" (kiểu nhãn của roomio: chữ nhỏ, đậm, xanh `blue-600`).
- Gói VIP Đêm làm nổi bằng nhãn chữ xanh "Gợi ý của tiệm" (cùng kiểu nhãn). **Đề xuất**: chữ trên nhãn.
- Câu hỏi số người đặt **ngay trên màn này**, dưới các thẻ gói. **Đề xuất**, lý do: gói Học Sinh bỏ qua màn Thông tin, nên nếu đặt câu hỏi ở màn đó thì khách Học Sinh sẽ không bao giờ được hỏi.
  - Một hàng nút số 1, 2, 3... tới số tối đa, kiểu bộ chọn liền khối của roomio (`segmented-control`). Số tối đa lấy từ `maxPeople` của gói; gói chưa có số này (hiện tại cả 5 gói đều chưa có) thì dùng `defaultMaxPeople` trong config, tạm là 8.
  - Chưa chọn sẵn số nào; khách phải bấm.
  - Đổi sang gói có số tối đa nhỏ hơn số đã chọn thì bỏ chọn số người.
- **Đã chốt** (PO, 25/12): khách đã chụp hôm nay mà mua thêm một lượt thì được **giảm 20%**. Cạnh ô chọn số người có nút "Có mã vé cũ? Giảm 20%". Bấm vào thì hiện bàn phím số, khách nhập mã 6 số của vé cũ; đủ 6 số là trang tự hỏi máy chủ. Đúng thì mọi thẻ gói hiện giá đã giảm, giá cũ gạch ngang.
  - Vé cũ phải là vé giá thường, đã vào buồng trong hôm nay, và mỗi vé chỉ được giảm một lần. Vé đã giảm thì không giảm tiếp.
  - Giảm xong thì làm tròn xuống hàng nghìn: 39.000đ còn 31.000đ, 79.000đ còn 63.000đ, 99.000đ còn 79.000đ, 149.000đ còn 119.000đ, 169.000đ còn 135.000đ.
  - Khách đổi gói rồi tạo đơn mới thì đơn cũ chưa trả tiền bị hủy, để một mã không giảm cho hai đơn.
  - Vé nhân viên bán tay ở quầy chưa có phần giảm này; khách muốn giảm thì mua trên iPad, trả tiền mặt vẫn được.
- Nút "Tiếp tục" chỉ bấm được khi đã chọn gói và số người. Bấm khi chưa đủ thì hiện chữ nhắc "Chọn số người để tiếp tục".
- Nút "Quay lại" về màn chờ.

### Màn 3. Thông tin (Zalo)

Chỉ hiện khi gói có `digital = true`. Gói Học Sinh đi thẳng từ màn 2 sang màn 4.

- Tiêu đề "Nhận ảnh qua Zalo", một câu giải thích ngắn.
- Ô hiện số điện thoại đang gõ, dạng "0912 345 678".
- **Bàn phím số tự vẽ** (0 tới 9, "Xóa", "Xóa hết"), nút to. **Đề xuất**, lý do: không gọi bàn phím của iPad lên thì màn hình không bị đẩy, khách không gõ chữ lung tung, và trang không có ô nhập nào để bấm ra ngoài.
- Kiểm tra số: số di động Việt Nam 10 số, bắt đầu bằng 0, số thứ hai là 3, 5, 7, 8 hoặc 9. Chưa đúng thì hiện câu báo dưới ô số, không chặn khách gõ tiếp. Gửi lên máy chủ thì đổi sang dạng `84xxxxxxxxx` (mục 9.4: Zalo cần số dạng 84 ở đầu).
- Ô đồng ý nhận tin: **mặc định chưa tick**, khách phải tự tick. Câu chữ **đề xuất**: "Tôi đồng ý để Cumulus Corner gửi mã vé và ảnh của tôi qua Zalo tới số này." PO nên kiểm lại câu này theo luật bảo vệ dữ liệu cá nhân (mục 7.1).
- Nút "Tiếp tục" bấm được khi số đúng và đã tick đồng ý.
- Nút "Bỏ qua, không dùng Zalo": đi tiếp mà không gửi số. Dưới nút có chữ "Không nhập số thì bạn vẫn tải ảnh được bằng mã QR in trên ảnh." Lý do phải có nút này: khách nước ngoài và khách không dùng Zalo vẫn phải mua được (mục 9.3 nói mã QR trên ảnh là đường lui cho họ).
- Nút "Quay lại" về màn 2, giữ nguyên gói và số người đã chọn.

### Màn 4. Thanh toán

Vừa vào màn này, trang tạo đơn trên máy chủ (mục 8). Trong lúc chờ hiện "Đang tạo mã thanh toán". Tạo lỗi thì hiện "Chưa tạo được mã thanh toán." kèm nút "Thử lại" và nút "Trả tiền mặt ở quầy".

**Trạng thái 4a: đang chờ tiền** (ngân hàng chạy bình thường)

- Mã VietQR to (cạnh tối thiểu 320px), vẽ ngay trên iPad từ chuỗi `bank.qrPayload` máy chủ trả về.
- Bên cạnh: tên gói, số người, số tiền thật to; nội dung chuyển khoản (`bank.transferNote`), phòng khi khách phải gõ tay.
- Câu hướng dẫn: "Mở app ngân hàng, quét mã này. Số tiền và nội dung đã điền sẵn."
- Đồng hồ "Mã còn dùng được 04:52", đếm theo `bank.expiresAt`, dùng giờ của máy chủ (mục 8.6).
- Dòng "Đang chờ tiền về". Chỉ chữ, có thể nhấp nháy nhẹ; không biểu tượng.
- Nút "Trả tiền mặt ở quầy": chuyển đơn này sang trả tiền mặt rồi sang màn phụ A.
- Nút "Đổi gói": báo máy chủ khách đã rời (đơn vẫn giữ tới khi hết hạn, đúng mục 13.5), về màn 2 với lựa chọn cũ. Quay lại màn 4 thì tạo đơn mới.
- Ở màn này **không** đếm giờ "không ai chạm", vì khách đang cầm điện thoại chuyển khoản. Mã hết hạn mới tính.
- Tiền về và đơn có vé: sang màn 5.

**Trạng thái 4b: mã hết hạn**

- Thay mã QR bằng tiêu đề "Mã thanh toán đã hết hạn" và câu "Nếu bạn đã chuyển khoản, chờ một chút, tiền về là trang tự đổi. Chưa chuyển thì tạo mã mới."
- Nút "Tạo mã mới" (gọi gia hạn đơn, vẫn là đơn cũ), "Trả tiền mặt ở quầy", "Về màn đầu".
- Vẫn nghe tiền về: tiền về trễ mà máy chủ cấp vé thì sang màn 5; không cấp vé thì sang màn phụ B.
- Không ai chạm 60 giây (`qrExpiredReturnSec`) thì về màn chờ. **Đề xuất** con số.

**Trạng thái 4c: chỉ nhận tiền mặt**

- Khi máy chủ báo `paymentOnline = false` ngay lúc vào màn: không tạo mã QR. Hiện "Hiện chỉ nhận tiền mặt" kèm câu "Mạng ngân hàng đang gián đoạn. Mời bạn trả tiền mặt ở quầy." và nút "Trả tiền mặt ở quầy". Bấm nút thì mới tạo đơn tiền mặt.
- Ngân hàng gián đoạn khi mã QR đang hiện: ẩn mã, hiện câu "Mạng ngân hàng vừa gián đoạn. Nếu bạn đã chuyển khoản, báo nhân viên mã đơn {mã}." cùng nút "Trả tiền mặt ở quầy". Đơn vẫn giữ để khớp tiền về trễ.
- Ngân hàng có lại khi đang ở 4c: **đề xuất** không tự hiện lại mã cũ; khách bấm "Tạo mã mới" nếu muốn.

**Trạng thái 4d: mất liên lạc với máy chủ trong lúc chờ tiền**

- Giữ nguyên mã QR (tiền vẫn chuyển vào ngân hàng được), hiện dải chữ "Đang mất kết nối, chờ chút".
- Quá 60 giây (`hubLostOnPaymentGraceSec`) vẫn mất thì sang màn phụ C, kèm mã đơn. **Đề xuất** con số.

### Màn 5. Xong

- Tiêu đề "Xong rồi, cảm ơn bạn".
- Hai khối thật to, cách nhau rõ:
  - "Số thứ tự" và `ticket.queueNumber` (ví dụ A023).
  - "Mã vào buồng" và `ticket.pin`, hiện tách đôi cho dễ đọc: "482 913". Dùng chữ số đều nhau.
- Các dòng hướng dẫn:
  - "Chờ TV gọi số A023 rồi vào buồng."
  - "Nhập mã này trên iPad trong buồng. Mã dùng một lần, hết hạn lúc 15:40." Giờ hết hạn lấy từ `ticket.expiresAt`.
  - "Chụp lại màn hình này để khỏi quên mã." (**đề xuất**)
  - Có số Zalo: "Mã vé cũng được gửi qua Zalo tới 0912 *** 678." (che giữa số).
- Nút "Xong" về màn chờ ngay. Dòng nhỏ "Tự về màn chờ sau 25 giây", đếm từ 30 (`doneReturnSec`, docx: khoảng 30 giây).
- Trang không lưu PIN vào bộ nhớ của trình duyệt, chỉ giữ trong bộ nhớ lúc đang chạy.

### Màn phụ A. Mời ra quầy trả tiền mặt (đề xuất)

Docx chỉ chốt: trả tiền mặt thì đơn hiện lên bảng nhân viên chờ bấm xác nhận. Docx chưa nói iPad làm gì trong lúc đó. Đề xuất:

- Tiêu đề "Mời bạn ra quầy trả tiền mặt".
- "Mã đơn" (`order.code`) thật to, số tiền.
- Câu "Đưa mã đơn này cho nhân viên và trả {số tiền}. Nhân viên sẽ đưa bạn số thứ tự và mã vào buồng."
- Nút "Xong", tự về màn chờ sau 30 giây (`cashReturnSec`). Để iPad rảnh cho nhóm sau, không bắt iPad đứng chờ nhân viên.
- Nếu nhân viên bấm "Đã thu" lúc iPad còn đang hiện màn này: đơn có vé, iPad chuyển sang màn 5 như trả bằng QR.
- Nếu iPad đã về màn chờ: bảng nhân viên phải hiện số thứ tự và PIN cho nhân viên đưa khách (mục 12).

### Màn phụ B. Mời ra quầy nhờ nhân viên (đề xuất)

Dùng khi tiền đã về nhưng máy chủ không cấp vé tự động: chuyển sai số tiền (`wrong_amount`), tiền về trễ mà máy chủ để nhân viên xử lý (`paid_late` không có vé), hoặc nhân viên hủy đơn (`cancelled`).

- Tiêu đề "Mời bạn ra quầy".
- Một câu theo lý do:
  - Sai số tiền: "Số tiền chuyển chưa khớp với đơn. Nhân viên sẽ xử lý giúp bạn."
  - Về trễ: "Tiền về sau khi mã đã hết hạn. Nhân viên sẽ xử lý giúp bạn."
  - Nhân viên hủy: "Đơn đã được nhân viên hủy."
- Mã đơn thật to. Nút "Xong", tự về màn chờ sau 45 giây (`counterReturnSec`).

### Màn phụ C. Tạm ngưng bán vé (đề xuất)

- Tiêu đề "Tạm ngưng bán vé ở đây", câu "Mời bạn ra quầy mua vé. Xin lỗi vì bất tiện."
- Đang có đơn chờ tiền thì thêm "Nếu bạn đã chuyển khoản, báo nhân viên mã đơn {mã}."
- Máy chủ báo iPad chưa được cấp quyền (lỗi 401): "iPad này chưa được cấp quyền. Nhân viên kiểm tra giúp."
- Cứ 5 giây thử nối lại (`pausedRetrySec`). Nối được thì chạy bước khôi phục (mục 6.3) rồi về đúng màn.

### Lớp nhắc "Bạn còn đó không?" (đề xuất)

- Chỉ chạy ở màn 2 và màn 3.
- Không ai chạm 60 giây thì hiện lớp phủ: "Bạn còn đó không? Tự về màn chờ sau 15 giây." kèm nút "Tôi vẫn đang chọn".
- Tổng cộng 75 giây không chạm thì về màn chờ (`idleTimeoutSec` = 75, `idleWarnSec` = 15). Docx chốt khoảng 60 tới 90 giây, con số đúng còn mở; 75 là giữa khoảng.
- Chạm bất kỳ đâu thì tính lại từ đầu.

## 5. Con số tạm (gom ở `src/config.ts`)

| Tên | Giá trị tạm | Nguồn |
|---|---|---|
| `idleTimeoutSec` | 75 | Docx: 60 tới 90 giây, chưa chốt con số |
| `idleWarnSec` | 15 | Đề xuất |
| `doneReturnSec` | 30 | Docx: khoảng 30 giây |
| `cashReturnSec` | 30 | Đề xuất |
| `counterReturnSec` | 45 | Đề xuất |
| `qrExpiredReturnSec` | 60 | Đề xuất |
| `heartbeatSec` | 5 | Docx: ví dụ vài giây một lần |
| `statusPollSec` | 20 | Đề xuất; chỉ dùng khi kênh báo liền tay bị đứt |
| `orderPollSec` | 3 | Đề xuất; chỉ dùng khi kênh báo liền tay bị đứt |
| `hubLostAfterFails` | 3 | Đề xuất: 3 lần gọi liền nhau lỗi mạng thì coi là mất máy chủ |
| `hubLostOnPaymentGraceSec` | 60 | Đề xuất |
| `pausedRetrySec` | 5 | Đề xuất |
| `streamSilenceSec` | 35 | Đề xuất: kênh im quá 35 giây thì nối lại (máy chủ gửi tín hiệu giữ kết nối mỗi 15 giây) |
| `defaultMaxPeople` | 8 | Đề xuất; số người tối đa mỗi gói còn mở |
| `slideSec` | 6 | Đề xuất |
| `catalogRefreshMin` | 10 | Đề xuất |

Thời gian sống của mã QR và hạn của mã PIN do **máy chủ** quyết, trang chỉ hiện theo `expiresAt`. Dữ liệu giả để mã QR sống 5 phút, PIN hết hạn sau 45 phút.

## 6. Tình huống và cách xử lý

### 6.1 Bảng tình huống

| Tình huống | Trang làm gì | Nguồn |
|---|---|---|
| Khách bỏ dở ở màn 2, 3 | Lớp nhắc, rồi về màn chờ | Docx 13.2; cách nhắc là đề xuất |
| Khách bỏ đi khi đang hiện mã QR | Không đếm giờ "không chạm". Mã hết hạn rồi 60 giây không ai chạm thì về màn chờ, báo máy chủ khách đã rời | Đề xuất |
| Tiền về đúng | Sang màn 5 | Docx 13.2 |
| Tiền về trễ, máy chủ cấp vé | Sang màn 5 (kể cả đang ở trạng thái 4b) | Docx 13.2 |
| Tiền về trễ, máy chủ không cấp vé | Màn phụ B | Docx 13.2; màn là đề xuất |
| Chuyển sai số tiền | Màn phụ B | Docx 13.2 |
| Chuyển trùng hai lần | Thường xảy ra sau khi đã có vé: trang giữ nguyên màn 5, việc trả lại tiền là của nhân viên | Docx 13.2 |
| Bấm trả tiền mặt | Màn phụ A | Docx 13.2; màn là đề xuất |
| iPad tải lại trang | Khôi phục theo mục 6.3 | Docx 13.2 |
| Rớt internet (ngân hàng gián đoạn) | Trạng thái 4c | Docx 13.2 |
| Mất máy chủ trong tiệm | Trạng thái 4d hoặc màn phụ C | Đề xuất |
| Nhân viên bấm "Đưa iPad về màn chờ" | Về màn chờ; đang có đơn chờ tiền thì báo máy chủ khách đã rời; đơn vẫn giữ | Docx 13.5 |
| Nhân viên hủy đơn | Màn phụ B với câu "Đơn đã được nhân viên hủy." | Đề xuất |
| Kênh báo liền tay bị đứt | Tự nối lại; trong lúc đứt thì hỏi định kỳ (mục 8.5) | Đề xuất |
| Máy chủ báo iPad lạ (401) | Màn phụ C, câu riêng | Docx 4.8; màn là đề xuất |
| Khách vuốt, phóng to, bấm giữ | Chặn bằng cài đặt trang (mục 10) và Truy cập được hướng dẫn | Docx 13.2 |

### 6.2 Trang phản ứng theo trạng thái đơn

Trạng thái đơn lấy đúng danh sách bảng nhân viên phải hiện ở mục 13.5 docx.

| `order.status` | Nghĩa | Trang làm gì |
|---|---|---|
| `awaiting_payment` | Đang chờ tiền | 4a (hoặc 4b nếu `bank.expiresAt` đã qua) |
| `awaiting_cash` | Chờ thu tiền mặt | Màn phụ A |
| `paid` | Đã trả | Có `ticket` thì màn 5 |
| `paid_late` | Tiền về trễ sau khi hết hạn | Có `ticket` thì màn 5, không có thì màn phụ B |
| `duplicate` | Chuyển trùng | Có `ticket` thì màn 5 (giữ nguyên nếu đang ở màn 5) |
| `wrong_amount` | Chuyển sai số tiền | Có `ticket` thì màn 5, không có thì màn phụ B |
| `expired` | Đơn hết hạn | Đang ở màn 4 thì trạng thái 4b; nơi khác bỏ qua |
| `cancelled` | Nhân viên đã hủy | Màn phụ B (câu hủy) |

Quy tắc chung: **đơn có `ticket` là sang màn 5**, bất kể trạng thái. Như vậy máy chủ quyết khi nào cấp vé, trang không tự đoán.

### 6.3 Khôi phục khi mở trang hoặc nối lại máy chủ

Trang lưu đúng một thứ trong bộ nhớ trình duyệt: `pos.currentOrderId` (mã đơn đang làm, không lưu PIN). Khi trang mở lên, hoặc vừa nối lại máy chủ:

1. Lấy danh sách gói và tình trạng chung. Lỗi thì sang màn phụ C, cứ 5 giây thử lại.
2. Không có `pos.currentOrderId` thì về màn chờ.
3. Có thì hỏi máy chủ đơn đó:
   - `awaiting_payment` và mã QR chưa hết hạn: về màn 4 (4a).
   - Có `ticket` và vé cấp chưa quá 30 giây (`ticket.issuedAt`): về màn 5 với số giây còn lại.
   - `awaiting_cash` và tạo chưa quá 30 giây: về màn phụ A.
   - Còn lại (hoặc máy chủ báo không có đơn): xóa `pos.currentOrderId`, về màn chờ.

Xóa `pos.currentOrderId` mỗi khi về màn chờ.

## 7. iPad báo trạng thái về máy chủ

- Cứ 5 giây gửi một lần (mục 8.4): đang ở màn nào, tiếng gì, mã đơn đang làm, bản dựng của trang.
- Tên màn gửi lên: `idle`, `package`, `info`, `payment`, `done`, `cash`, `counter`, `paused`.
- Gửi lỗi thì không đổi màn ngay; chỉ tính vào số lần lỗi liên tiếp để biết mất máy chủ.

## 8. Hợp đồng API giữa trang và máy chủ

Hợp đồng này là **đề xuất**, docx chưa có (13.2 ghi còn mở). Theo mục 12.2 docx, hợp đồng được đặt trong `shared-contracts` (agent làm ở giai đoạn 1 của tệp implement). Đường gọi thật đi qua api-gateway vào payment; trang chỉ biết một địa chỉ gốc.

Có thêm bản Swagger của cùng hợp đồng: `shared-contracts/api/pos.openapi.yaml` (PO bảo làm, giữ). Kiểu dữ liệu chỉ có một gốc là các tệp JSON Schema trong `shared-contracts/schemas/`; **đề xuất**: file OpenAPI dẫn tới các schema đó chứ không chép lại, và có bài kiểm giữ cho các đường gọi trong `pos.md` và trong file OpenAPI khớp nhau.

### 8.1 Chung

- Địa chỉ gốc lấy từ biến `VITE_POS_API` lúc dựng, ví dụ `/api/payment/pos`. Để trống thì trang chạy bằng dữ liệu giả.
- Mọi lời gọi gửi kèm `Authorization: Device <khóa>` nếu iPad đã có khóa. Khóa đọc từ bộ nhớ trình duyệt, khóa `pos.deviceKey`. Cách đưa khóa vào iPad làm khi làm gateway (mục 13); bây giờ chỉ chừa chỗ.
- Dữ liệu đi và về là JSON, giờ theo dạng ISO 8601 có múi giờ.
- Lỗi trả về dạng `{ "error": { "code": "...", "message": "..." } }`. Các mã trang phải xử lý:

| HTTP | `code` | Trang làm gì |
|---|---|---|
| 400 | `invalid_request` | Báo "Chưa tạo được mã thanh toán", cho thử lại |
| 401 | `unauthorized_device` | Màn phụ C, câu iPad chưa được cấp quyền |
| 404 | `order_not_found` | Khi khôi phục: xóa mã đơn, về màn chờ |
| 404 | `repeat_code_not_usable` | Mã vé cũ không được giảm: báo lý do ở màn nhập mã, về lại giá thường |
| 429 | `too_many_attempts` | iPad này nhập sai mã vé cũ 5 lần liền: báo chờ 5 phút. Mua vé giá thường vẫn được |
| 503 | `payment_offline` | Khi tạo đơn trả QR: chuyển sang trạng thái 4c |
| khác, hoặc lỗi mạng | | Tính là một lần lỗi mạng |

### 8.2 Kiểu dữ liệu

```ts
type Lang = "vi" | "en";
type Text = { vi: string; en: string };

interface Package {
  id: string;                 // "hoc-sinh", "cap-doi", "nhom-ban", "vip-dem", "thuong-luu"
  tier: number;               // 1..5, thứ tự hiện
  name: Text;
  priceVnd: number;           // số nguyên, đồng
  minutes: { total: number; shoot: number; select: number };
  poses: number | null;       // null = không giới hạn kiểu
  outputs: Text;              // một dòng thành phẩm hiện trên thẻ
  digital: boolean;           // có bản số -> có màn Thông tin
  highlight: boolean;         // true = làm nổi (VIP Đêm)
  maxPeople: number | null;   // null = chưa chốt, trang dùng defaultMaxPeople
}

interface Catalog {
  repeatPercentOff: number;   // chụp thêm lượt nữa trong ngày thì giảm bao nhiêu phần trăm; 0 = không giảm
  packages: Package[];
}

interface RepeatOffer {
  percentOff: number;
  prices: Record<string, number>; // giá đã giảm của từng gói, theo id gói
}

interface PosStatus {
  queue: { groupsWaiting: number; estimatedMinutes: number } | null; // null = chưa tính được
  paymentOnline: boolean;     // false = ngân hàng gián đoạn, chỉ nhận tiền mặt
  serverTime: string;         // giờ của máy chủ, để đồng hồ trên iPad đếm cho đúng
}

type OrderStatus =
  | "awaiting_payment" | "awaiting_cash" | "paid" | "paid_late"
  | "duplicate" | "wrong_amount" | "expired" | "cancelled";

interface Order {
  id: string;                 // mã nội bộ, khó đoán
  code: string;               // mã đơn ngắn để khách đọc cho nhân viên, ví dụ "D417"
  status: OrderStatus;
  method: "bank" | "cash";
  packageId: string;
  people: number;
  amountVnd: number;
  discountVnd?: number;       // số tiền đã trừ sẵn trong amountVnd
  lang: Lang;
  zaloPhone: string | null;   // dạng 84xxxxxxxxx
  createdAt: string;
  expiresAt: string;          // hết hạn giữ đơn để khớp tiền
  bank: {
    qrPayload: string;        // chuỗi VietQR, trang tự vẽ ra mã
    transferNote: string;     // nội dung chuyển khoản
    expiresAt: string;        // mã QR hết hạn lúc này
  } | null;
  ticket: {
    queueNumber: string;      // "A023"
    pin: string;              // 6 chữ số
    issuedAt: string;
    expiresAt: string;
  } | null;
}

interface CreateOrderRequest {
  packageId: string;
  people: number;
  zaloPhone: string | null;   // null khi bỏ qua hoặc gói không có bản số
  zaloConsent: boolean;       // true chỉ khi có số và khách đã tick
  lang: Lang;
  method: "bank" | "cash";
  repeatCode?: string;        // mã 6 số của vé đã chụp hôm nay, để được giảm
}

type Screen = "idle" | "package" | "info" | "payment" | "done" | "cash" | "counter" | "paused";

interface Heartbeat {
  screen: Screen;
  lang: Lang;
  orderId: string | null;
  build: string;              // bản dựng của trang, ví dụ "pos-0.1.0+abc1234"
  at: string;
}
```

### 8.3 Các đường gọi

| Gọi | Gửi | Trả về |
|---|---|---|
| `GET {API}/catalog` | | 200 `Catalog` |
| `GET {API}/status` | | 200 `PosStatus` |
| `POST {API}/repeat-offers` | `{ "code": "482913" }` | 200 `RepeatOffer`; 404 `repeat_code_not_usable`; 429 `too_many_attempts`, kèm `Retry-After` |
| `POST {API}/orders` | `CreateOrderRequest` | 201 `Order`. 503 `payment_offline` nếu `method = bank` mà ngân hàng gián đoạn. Có `repeatCode` thì còn có 404 và 429 như dòng trên |
| `GET {API}/orders/{id}` | | 200 `Order`; 404 `order_not_found` |
| `POST {API}/orders/{id}/cash` | | 200 `Order` (chuyển sang `awaiting_cash`; máy chủ vẫn khớp tiền chuyển khoản tới trễ nếu có) |
| `POST {API}/orders/{id}/renew` | | 200 `Order` với `bank` mới; đơn đã có vé thì trả đơn như cũ |
| `POST {API}/orders/{id}/leave` | | 204. Ghi nhận khách đã rời màn hình. Đơn vẫn giữ tới `expiresAt` để khớp tiền về trễ |
| `POST {API}/device/heartbeat` | `Heartbeat` | 204 |
| `GET {API}/events` | | Kênh báo liền tay, mục 8.4 |

### 8.4 Kênh báo liền tay

**Đề xuất**: dùng kiểu Server-Sent Events (máy chủ đẩy chữ xuống liên tục trên một kết nối HTTP), vì iPad chỉ cần nghe, còn gửi lên thì đã có các đường gọi thường. Trang đọc kênh bằng `fetch` (không dùng `EventSource`), vì `EventSource` không gửi kèm được `Authorization`.

```
event: order
data: {Order}

event: status
data: {PosStatus}

event: catalog
data: {}

event: reset
data: {"reason":"staff"}

: ping
```

- `order`: đơn của iPad này vừa đổi. Trang bỏ qua đơn không phải đơn đang làm.
- `status`: hàng chờ hoặc tình trạng ngân hàng vừa đổi.
- `catalog`: danh sách gói vừa đổi, trang tải lại khi về màn chờ.
- `reset`: nhân viên bấm "Đưa iPad về màn chờ".
- `: ping`: máy chủ gửi mỗi 15 giây để giữ kết nối.

### 8.5 Khi kênh báo liền tay bị đứt

- Tự nối lại, chờ lần lượt 1, 2, 5, 10 giây, sau đó cứ 10 giây thử một lần.
- Kênh im quá 35 giây (không cả ping) thì coi như đứt, nối lại.
- Trong lúc đứt: 20 giây hỏi `GET /status` một lần; đang có đơn chờ tiền thì 3 giây hỏi `GET /orders/{id}` một lần. Nhờ vậy tiền về vẫn đổi màn được, chỉ chậm hơn chút.

### 8.6 Giờ của máy chủ

Mỗi lần nhận `PosStatus`, trang tính độ lệch `serverTime - giờ iPad` và dùng nó cho mọi đồng hồ đếm ngược. Đồng hồ iPad lệch vài phút thì mã QR vẫn đếm đúng.

### 8.7 Dữ liệu 5 gói

Theo mục 4.5 docx, bảng giá để thành dữ liệu trong `shared-contracts` cho đổi giá khỏi sửa code. Đặt ở `shared-contracts/data/packages.json`. Dữ liệu giả của trang đọc thẳng tệp này.

Số liệu lấy đúng bảng 6.1 docx. Chữ thành phẩm là chữ tạm viết lại cho khách đọc; tên gói tiếng Anh PO chưa đặt nên tạm giữ tên tiếng Việt ở cả hai tiếng.

| id | tier | Tên | Giá | Tổng / Chụp / Chọn | Kiểu | Thành phẩm (vi, tạm) | Thành phẩm (en, tạm) | digital | highlight |
|---|---|---|---|---|---|---|---|---|---|
| `hoc-sinh` | 1 | Học Sinh Đà Lạt | 39000 | 12 / 5 / 7 | 6 | 2 dải ảnh dọc 2x6. Không kèm ảnh số | 2 photo strips (2x6). No digital copies | false | false |
| `cap-doi` | 2 | Đà Lạt Cặp Đôi | 79000 | 12 / 5 / 7 | 8 | 2 dải ảnh dọc 2x6. Quét QR tải ảnh gốc | 2 photo strips (2x6). Scan the QR code for the originals | true | false |
| `nhom-ban` | 3 | Nhóm Bạn Du Hí | 99000 | 15 / 6 / 9 | 10 | 2 tấm ảnh lớn 4x6. Ảnh gốc và GIF | 2 large 4x6 prints. Original photos and a GIF | true | false |
| `vip-dem` | 4 | Combo VIP Đêm | 149000 | 18 / 7 / 11 | không giới hạn (`null`) | 5 tấm ảnh lớn. Toàn bộ ảnh và video tua nhanh | 5 large prints. All photos and a time-lapse video | true | true |
| `thuong-luu` | 5 | Gói Thượng Lưu | 169000 | 22 / 8 / 14 | không giới hạn (`null`) | 6 tấm ảnh lớn. Toàn bộ ảnh và video tua nhanh | 6 large prints. All photos and a time-lapse video | true | false |

`maxPeople` của cả 5 gói để `null` (còn mở).

## 9. Dữ liệu giả và kịch bản thử

Chưa đặt `VITE_POS_API` thì trang chạy bằng một máy chủ giả nằm ngay trong trang, làm đúng hợp đồng ở mục 8, kể cả kênh báo liền tay. Chọn kịch bản bằng `?demo=<tên>` trên địa chỉ (mặc định `demo`). Thêm `&panel=1` thì hiện bảng giả lập ở cạnh màn hình để PO tự bấm thử.

Muốn thử giảm giá lượt sau thì nhập mã vé cũ `246810`, mọi kịch bản đều nhận.

Mã QR giả **không phải chuỗi VietQR thật**: là chuỗi `MAU THU - KHONG CHUYEN TIEN`, và đè chữ "MÃ THỬ, KHÔNG CHUYỂN TIỀN" lên trên mã. Có ai lỡ quét bằng app ngân hàng thì app báo mã không hợp lệ.

| Kịch bản | Máy chủ giả làm gì |
|---|---|
| `demo` | Hàng chờ 2 nhóm, khoảng 15 phút. Mã QR sống 5 phút. Tiền về 8 giây sau khi hiện mã |
| `empty` | Hàng chờ 0 nhóm |
| `busy` | Hàng chờ 6 nhóm, khoảng 45 phút |
| `slow` | Tiền về sau 50 giây |
| `cash` | Khách bấm trả tiền mặt; 10 giây sau nhân viên bấm "Đã thu" (iPad còn đang hiện màn phụ A) |
| `cash-late` | Như `cash` nhưng 60 giây sau mới bấm "Đã thu" (iPad đã tự về màn chờ) |
| `expire` | Không có tiền về; mã QR hết hạn sau 20 giây |
| `late` | Mã hết hạn sau 20 giây; 10 giây sau tiền về; máy chủ vẫn cấp vé (`paid_late` có vé) |
| `late-counter` | Như `late` nhưng máy chủ không cấp vé (`paid_late` không vé) |
| `wrong` | 8 giây sau tiền về sai số tiền (`wrong_amount`, không vé) |
| `duplicate` | Tiền về, có vé; 5 giây sau chuyển trùng (`duplicate`, vé giữ nguyên) |
| `bank-off` | Ngân hàng gián đoạn ngay từ đầu (`paymentOnline = false`) |
| `bank-drop` | Ngân hàng gián đoạn 5 giây sau khi hiện mã QR |
| `hub-down` | Máy chủ không trả lời ngay từ đầu, 30 giây sau có lại |
| `hub-drop` | Máy chủ mất 5 giây sau khi hiện mã QR, 40 giây sau có lại; tiền về lúc 20 giây |
| `stream-down` | Kênh báo liền tay không nối được; tiền về sau 8 giây, trang vẫn đổi màn nhờ hỏi định kỳ |
| `reset` | 15 giây sau khi rời màn chờ, nhân viên bấm "Đưa iPad về màn chờ" |
| `staff-cancel` | 10 giây sau khi hiện mã QR, nhân viên hủy đơn |
| `unauthorized` | Mọi lời gọi trả 401 `unauthorized_device` |

Bảng giả lập (`&panel=1`) có các nút: Tiền về đúng; Tiền về sai số; Tiền về trễ (có vé / không vé); Nhân viên thu tiền mặt; Nhân viên đưa iPad về màn chờ; Nhân viên hủy đơn; Ngân hàng gián đoạn / có lại; Máy chủ mất / có lại; Kênh báo liền tay đứt / có lại; Hàng chờ thêm / bớt một nhóm. Có thêm dòng hiện nhịp báo trạng thái gần nhất iPad gửi lên.

## 10. Khóa iPad và chạy như máy bán vé

Phía trang (agent làm):

- Chặn phóng to, chặn chạm hai lần để phóng, chặn kéo trang nảy, chặn bôi chọn chữ, chặn menu khi bấm giữ ảnh.
- Không có đường dẫn nào ra trang khác.
- Có tệp khai báo để PO "Thêm vào màn hình chính" trên iPad: mở lên toàn màn hình, không có thanh địa chỉ. **Đề xuất**.
- Bản dựng dùng đường dẫn tương đối, để máy chủ đặt trang ở đường nào cũng chạy.

Phía cài đặt iPad (PO hoặc nhân viên làm, ghi vào README của trang):

- Thêm trang vào màn hình chính, mở từ biểu tượng đó.
- Bật Truy cập được hướng dẫn (đã chốt), khóa vào trang.
- Tự khóa màn hình: Không bao giờ. Độ sáng vừa đủ nhìn.
- **Đề xuất**: nếu đời iPad có giới hạn sạc 80% thì bật lên, vì iPad cắm sạc cả ngày.

## 11. Câu chữ trên trang (bản tạm)

Mọi câu chữ đặt trong `src/i18n.ts`, theo cách của trang gửi ảnh nền: hai bộ `vi` và `en` có đúng cùng các khóa, chỗ trống viết `{tên}`. Toàn bộ là **chữ tạm**, PO sửa thẳng trong tệp đó.

| Khóa | Tiếng Việt | English |
|---|---|---|
| `shopName` | Cumulus Corner | Cumulus Corner |
| `idle.startVi` | Tiếng Việt · Chạm để bắt đầu | (giữ tiếng Việt) |
| `idle.startEn` | (giữ tiếng Anh) | English · Touch to start |
| `idle.queue` | Đang chờ: {n} nhóm, khoảng {m} phút | Waiting: {n} groups, about {m} minutes |
| `idle.queueOne` | Đang chờ: 1 nhóm, khoảng {m} phút | Waiting: 1 group, about {m} minutes |
| `idle.queueEmpty` | Không phải chờ, vào chụp liền | No wait, you can go in right away |
| `lang.switch` | English | Tiếng Việt |
| `steps.package` | Chọn gói | Package |
| `steps.info` | Zalo | Zalo |
| `steps.pay` | Thanh toán | Payment |
| `common.back` | Quay lại | Back |
| `common.next` | Tiếp tục | Continue |
| `common.done` | Xong | Done |
| `common.autoReturn` | Tự về màn chờ sau {s} giây | Returning to the start in {s} seconds |
| `common.codeLabel` | Mã đơn | Order code |
| `money` | {n}đ | {n} VND |
| `pkg.title` | Chọn gói chụp | Choose a package |
| `pkg.minutes` | {t} phút trong buồng | {t} minutes in the booth |
| `pkg.poses` | {n} kiểu chụp | {n} poses |
| `pkg.posesUnlimited` | Chụp không giới hạn kiểu | Unlimited poses |
| `pkg.highlight` | Gợi ý của tiệm | Our pick |
| `pkg.selected` | Đang chọn | Selected |
| `pkg.people` | Nhóm bạn có mấy người? | How many people? |
| `pkg.needPeople` | Chọn số người để tiếp tục | Choose the number of people to continue |
| `repeat.open` | Có mã vé cũ? Giảm {n}% | Have an old ticket code? {n}% off |
| `repeat.applied` | Đã giảm {n}% nhờ mã vé cũ | {n}% off with your old ticket |
| `repeat.title` | Nhập mã vé cũ | Enter your old ticket code |
| `repeat.body` | Bạn vừa chụp hôm nay? Nhập mã 6 số của vé đó, lượt này giảm {n}%. Mỗi vé cũ được giảm một lần. | Took photos here today? Enter the 6-digit code of that ticket and get {n}% off this round. Each old ticket works once. |
| `repeat.checking` | Đang kiểm tra mã | Checking your code |
| `repeat.refused` | Mã này không được giảm. Mã phải của vé giá thường, đã chụp hôm nay và chưa dùng để giảm lần nào. | This code brings no discount. It must come from a full-price ticket used today, and it works only once. |
| `repeat.locked` | Nhập sai nhiều lần quá. Bạn chờ 5 phút rồi thử lại, hoặc quay lại mua giá thường. | Too many wrong codes. Please try again in 5 minutes, or go back and pay the regular price. |
| `repeat.network` | Chưa kiểm tra được mã. Bạn nhập lại giúp. | We couldn't check your code. Please enter it again. |
| `info.title` | Nhận ảnh qua Zalo | Get your photos on Zalo |
| `info.body` | Nhập số điện thoại có Zalo. Tiệm gửi mã vé và ảnh của bạn qua Zalo. | Enter a phone number that uses Zalo. We will send your ticket code and photos there. |
| `info.invalid` | Số chưa đúng. Số di động Việt Nam có 10 số, bắt đầu bằng 0. | This number doesn't look right. Vietnamese mobile numbers have 10 digits and start with 0. |
| `info.consent` | Tôi đồng ý để Cumulus Corner gửi mã vé và ảnh của tôi qua Zalo tới số này. | I agree that Cumulus Corner may send my ticket code and photos to this number on Zalo. |
| `info.skip` | Bỏ qua, không dùng Zalo | Skip, I don't use Zalo |
| `info.skipNote` | Không nhập số thì bạn vẫn tải ảnh được bằng mã QR in trên ảnh. | Without a number, you can still download your photos with the QR code printed on them. |
| `keypad.delete` | Xóa | Delete |
| `keypad.clear` | Xóa hết | Clear |
| `pay.title` | Quét mã để trả tiền | Scan to pay |
| `pay.creating` | Đang tạo mã thanh toán | Creating your payment code |
| `pay.createFailed` | Chưa tạo được mã thanh toán. | Couldn't create a payment code. |
| `pay.retry` | Thử lại | Try again |
| `pay.summary` | {package} · {people} người | {package} · {people} people |
| `pay.amount` | Số tiền | Amount |
| `pay.amountDiscounted` | Số tiền, đã giảm {amount} | Amount, {amount} off |
| `pay.note` | Nội dung chuyển khoản | Transfer note |
| `pay.howTo` | Mở app ngân hàng, quét mã này. Số tiền và nội dung đã điền sẵn. | Open your banking app and scan this code. The amount and note are filled in for you. |
| `pay.timeLeft` | Mã còn dùng được {t} | Code valid for {t} |
| `pay.waiting` | Đang chờ tiền về | Waiting for your payment |
| `pay.cash` | Trả tiền mặt ở quầy | Pay cash at the counter |
| `pay.changePackage` | Đổi gói | Change package |
| `pay.expiredTitle` | Mã thanh toán đã hết hạn | This payment code has expired |
| `pay.expiredBody` | Nếu bạn đã chuyển khoản, chờ một chút, tiền về là trang tự đổi. Chưa chuyển thì tạo mã mới. | If you already paid, please wait a moment. If not, create a new code. |
| `pay.renew` | Tạo mã mới | New code |
| `pay.toStart` | Về màn đầu | Back to start |
| `pay.bankOffTitle` | Hiện chỉ nhận tiền mặt | Cash only right now |
| `pay.bankOffBody` | Mạng ngân hàng đang gián đoạn. Mời bạn trả tiền mặt ở quầy. | Bank payments are unavailable right now. Please pay cash at the counter. |
| `pay.bankDropBody` | Mạng ngân hàng vừa gián đoạn. Nếu bạn đã chuyển khoản, báo nhân viên mã đơn {code}. | Bank payments just went down. If you already paid, show this order code to our staff: {code}. |
| `pay.hubLost` | Đang mất kết nối, chờ chút | Reconnecting, please wait |
| `pay.mockQr` | MÃ THỬ, KHÔNG CHUYỂN TIỀN | TEST CODE, DO NOT PAY |
| `done.title` | Xong rồi, cảm ơn bạn | All set, thank you |
| `done.queueLabel` | Số thứ tự | Your number |
| `done.pinLabel` | Mã vào buồng | Booth code |
| `done.queueHint` | Chờ TV gọi số {q} rồi vào buồng. | Wait for number {q} on the TV, then go to the booth. |
| `done.pinHint` | Nhập mã này trên iPad trong buồng. Mã dùng một lần, hết hạn lúc {time}. | Enter this code on the iPad in the booth. It works once and expires at {time}. |
| `done.photoHint` | Chụp lại màn hình này để khỏi quên mã. | Take a photo of this screen so you don't forget the code. |
| `done.zalo` | Mã vé cũng được gửi qua Zalo tới {phone}. | We also sent the code to {phone} on Zalo. |
| `cash.title` | Mời bạn ra quầy trả tiền mặt | Please pay cash at the counter |
| `cash.body` | Đưa mã đơn này cho nhân viên và trả {amount}. Nhân viên sẽ đưa bạn số thứ tự và mã vào buồng. | Show this order code to our staff and pay {amount}. They will give you your number and booth code. |
| `counter.title` | Mời bạn ra quầy | Please see our staff at the counter |
| `counter.wrongAmount` | Số tiền chuyển chưa khớp với đơn. Nhân viên sẽ xử lý giúp bạn. | The amount received doesn't match your order. Our staff will sort it out. |
| `counter.late` | Tiền về sau khi mã đã hết hạn. Nhân viên sẽ xử lý giúp bạn. | Your payment arrived after the code expired. Our staff will sort it out. |
| `counter.cancelled` | Đơn đã được nhân viên hủy. | Our staff cancelled this order. |
| `paused.title` | Tạm ngưng bán vé ở đây | Tickets are paused here |
| `paused.body` | Mời bạn ra quầy mua vé. Xin lỗi vì bất tiện. | Please buy your ticket at the counter. Sorry for the trouble. |
| `paused.order` | Nếu bạn đã chuyển khoản, báo nhân viên mã đơn {code}. | If you already paid, show this order code to our staff: {code}. |
| `paused.unauthorized` | iPad này chưa được cấp quyền. Nhân viên kiểm tra giúp. | This iPad is not authorized yet. Staff, please check. |
| `idleWarn.title` | Bạn còn đó không? | Are you still there? |
| `idleWarn.body` | Tự về màn chờ sau {s} giây. | Returning to the start in {s} seconds. |
| `idleWarn.stay` | Tôi vẫn đang chọn | I'm still here |
| `mock.banner` | Đang chạy thử bằng dữ liệu giả, kịch bản: {name}. Mã vé cũ để thử: {code} | Demo data, scenario: {name}. Old ticket code to try: {code} |

Cách viết số và giờ:

- Tiền: tiếng Việt `99.000đ`, tiếng Anh `99,000 VND`.
- Giờ: 24 giờ ở cả hai tiếng, ví dụ `15:40`.
- Đồng hồ đếm ngược: `04:52`.
- Số điện thoại: lúc gõ `0912 345 678`; trên màn Xong che giữa thành `0912 *** 678`.
- Mã PIN: `482 913`.

## 12. Việc phần chạy phía sau và bảng nhân viên phải khớp

Ghi lại để khi làm payment, api-gateway và bảng nhân viên thì làm đúng. Trang mua vé không làm mấy việc này.

- Làm đúng hợp đồng ở mục 8, kể cả kênh báo liền tay có ping mỗi 15 giây.
- Tạo chuỗi VietQR có sẵn số tiền và nội dung chuyển khoản. Cổng thanh toán nào còn chưa chọn (mục 8.2 docx).
- Giữ đơn tới `expiresAt` dù khách đã rời màn hình (`leave`), để tiền về trễ vẫn khớp được.
- Quyết định cấp vé: đơn nào được cấp vé thì điền `ticket`; trường hợp để nhân viên xử lý thì không điền.
- Có số Zalo và khách đồng ý thì gửi mã vé qua Zalo.
- Nhận nhịp báo trạng thái của iPad; bảng nhân viên hiện iPad đang ở màn nào, còn kết nối không (mục 13.5 docx).
- Nút "Đưa iPad về màn chờ" trên bảng nhân viên gửi sự kiện `reset` xuống iPad.
- Đơn tiền mặt: nhân viên bấm "Đã thu" thì máy chủ cấp vé, và **bảng nhân viên hiện số thứ tự và PIN** để nhân viên đưa khách, vì lúc đó iPad có thể đã về màn chờ (theo đề xuất màn phụ A).
- Mã đơn ngắn (`code`) phải tìm được trên bảng nhân viên.
- Mọi thứ gắn mã tiệm (docx 4.1, chốt tạm 16/12, để sẵn cho chuỗi): mã đơn ngắn và số thứ tự không được nhầm giữa các tiệm; giá gói có thể khác theo tiệm, trang chỉ hiện giá máy chủ trả về.
- Chặn dò mã, chặn bấm liên tục ở gateway (mục 4.8 docx).

## 13. Còn mở, chờ PO

1. Câu hỏi số người đặt ở màn nào. Kế hoạch đề xuất màn Chọn gói, vì gói Học Sinh bỏ qua màn Thông tin.
2. Mỗi gói tối đa mấy người. Trang đang để tạm 8 cho mọi gói.
3. Thời gian không chạm trước khi về màn chờ. Trang để tạm 75 giây, nhắc trước 15 giây.
4. Trả tiền mặt thì iPad làm gì. Đề xuất ở màn phụ A: iPad hiện mã đơn rồi tự về màn chờ; nhân viên bấm "Đã thu" thì bảng nhân viên hiện số thứ tự và PIN.
5. Mã QR sống bao lâu, mã PIN hết hạn sau bao lâu (docx: 30 tới 60 phút). Máy chủ quyết; dữ liệu giả để 5 phút và 45 phút.
6. Tên gói tiếng Anh và câu thành phẩm của từng gói.
7. Ảnh mẫu cho màn chờ.
8. Toàn bộ câu chữ ở mục 11, nhất là câu đồng ý nhận tin Zalo.
9. iPad ở cửa dùng đời nào. Nằm ngang thì đã chốt (25/12); **đề xuất** iPad Air 13 inch vì có giới hạn sạc 80%.
10. Cách đưa khóa thiết bị vào iPad: làm khi làm api-gateway.
11. Kênh báo liền tay dùng kiểu gì: đề xuất Server-Sent Events, chốt khi làm api-gateway.
12. Mã PIN hiện to trên iPad ở cửa, nhóm đứng sau có thể nhìn thấy. Có cần che bớt không.
