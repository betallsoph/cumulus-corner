# Bảng nhân viên tại quầy

Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

**Phần 1** — đơn mua vé từ iPad cửa: bảng đơn trực tiếp, cột cần xử lý, xác nhận tiền mặt và đưa vé, vé tay, trạng thái iPad, tìm mã đơn.

**Phần 2** — ca làm việc và đối soát tiền mặt; đơn mua thêm từ booth (in thêm, nâng cấp ảnh số và video): mở và đóng ca, thu tiền mặt gắn với ca mở, thẻ đơn mua thêm trong cột cần xử lý, banner đỏ khi chênh lệch đủ ngưỡng báo cáo.

**Phần in**: các máy in trong tiệm, một thẻ cho mỗi lệnh in bị dừng, và danh sách in hôm nay để in lại.

**Checklist mở cửa, đóng cửa**: hai danh sách ở thanh ngay dưới thanh ca, máy tự kiểm những gì máy thấy được, nhân viên chỉ bấm phần còn lại.

Chạy bằng dữ liệu giả cho đến khi cấu hình `VITE_STAFF_API` trỏ tới api-gateway. `VITE_PRINT_API` là địa chỉ của máy chủ in, ví dụ `/api/print/staff`. Để trống cả hai thì máy in cũng là máy giả; chỉ có `VITE_STAFF_API` thì bảng không hiện phần in.

Chữ trên bảng nằm ở `src/copy.ts` (tiếng Việt). Số tạm ở `src/config.ts` (gồm `addonWaitingWarnMin`: phút nhắc màu thẻ đơn mua thêm chờ thu).

## Chạy thử

Cần Node 22.17 trở lên (yêu cầu của `@sveltejs/kit` 3.5.x).

```bash
npm install
npm run dev          # mở http://localhost:5174/?demo=demo&panel=1
npm run check        # typecheck, lint, test, build, ngân sách kích thước
npm run e2e          # Playwright (build + preview cổng 4174)
```

Không đặt `VITE_STAFF_API` (xem `.env.example`) thì dùng mock trong trang. Đổi `?demo=` để chọn kịch bản; thêm `&panel=1` để mở bảng mô phỏng.

Qua gateway: chạy `api-gateway/scripts/dev-up.sh`, mở link bảng nhân viên, **Mở ca**, thu đơn tiền mặt; tạo đơn mua thêm bằng lệnh booth giả (xem README api-gateway).

## Ca làm việc và đối soát tiền mặt

- Một shop một ca mở tại một thời điểm. **Mở ca**: tên người trực và số tiền đếm trong ngăn kéo; nếu ca trước có số đóng ca, hệ thống so với số mở ca (chênh lệch giữa hai ca).
- Trong ca: mọi tiền mặt thu qua **Đã thu** (đơn vé, vé tay, đơn mua thêm trả tiền mặt) cộng vào ca tại thời điểm bấm. Không có ca mở → máy chủ trả 409 `no_open_shift`; bảng báo mở ca trước khi thu tiền mặt.
- **Đóng ca**: hiển thị tiền kỳ vọng = số mở ca + tiền mặt đã thu, kèm từng dòng; nhân viên nhập số đếm và ghi chú tùy chọn.
  - Khớp; hoặc chênh nhỏ dưới ngưỡng (chỉ lưu); hoặc |chênh| ≥ ngưỡng → báo cáo tới quản lý vùng và chủ shop (tên mẫu trong cấu hình máy chủ giả), banner đỏ trên bảng.

Ngưỡng chênh lệch (mặc định 10.000 VND) và danh sách người nhận báo cáo nằm ở cấu hình fake payment (`discrepancyThresholdVnd`, `reportRecipients`); không cố định trong mã bảng.

## Vé tay

- **Tạo vé tay** hỏi gói, số người và khách trả bằng gì. Tiền mặt cần mở ca; chuyển khoản thì không.
- Chuyển khoản: mã QR lớn cho khách quét, kèm số tiền, tài khoản và nội dung. Tiền về thì mã vé tự hiện. Đóng hộp thì đơn vẫn còn: chọn đơn trong danh sách rồi bấm **Hiện mã QR**, hoặc **Hủy**.
- Mã vé cũ trong ngày giảm giá 20%, mỗi vé cũ một lần. Trong mock, mã vé cũ là `246810`.
- Mock: khách trả tiền sau 10 giây. Mã QR giả cố ý có mã kiểm sai, nên không app ngân hàng nào nhận.

## Máy in

- Cột phải hiện từng máy in: trạng thái, còn bao nhiêu tờ, sắp hết giấy, mực nếu biết, số lệnh đang chờ. **Đã nạp giấy** hỏi trong khay đang có mấy tờ.
- Lệnh in bị dừng là một thẻ ở đầu cột cần xử lý: đang bị gì, cần làm gì, và các nút **Thử lại**, **In lại** (lý do, 1 tới 12 bản), **Hủy in** (lý do). Sửa xong máy in thì lệnh đó tự in tiếp.
- **Danh sách in hôm nay** mở danh sách trong ngày.
- Máy chủ in không trả lời thì có một dòng đỏ báo, những gì đã biết vẫn còn trên màn hình, phần còn lại của bảng vẫn chạy.

## Checklist mở cửa, đóng cửa

- Thanh dưới thanh ca nhắc khi hôm nay chưa làm checklist mở cửa, và khi tới giờ làm checklist đóng cửa. Giờ do máy chủ gửi (cài đặt của tiệm), bảng không giữ con số nào.
- Mỗi danh sách có hai phần: **Máy tự kiểm tra** và **Nhân viên làm rồi bấm**. Đang mở thì cứ 5 giây bảng hỏi lại một lần (`checklistCheckSec`). Mục đỏ có một câu nói cần làm gì, kèm nút **Mở ca**, **Đóng ca** hay **Đã nạp giấy** khi có hộp sẵn cho việc đó.
- Mục được phép bỏ qua có nút riêng, ví dụ **Để sáng mai**. Ai bấm thì nhập tên; tên đó giữ lại trong danh sách và báo cho quản lý khu vực, chủ tiệm, hiện thành một dải đỏ như báo lệch két.
- Xong hết thì nhập tên rồi bấm **Xong, mở cửa** hoặc **Xong, đóng cửa**. Danh sách chỉ nhắc và ghi lại, chưa khóa việc bán vé.
- Máy chủ chỉ gửi mã, chữ nằm ở `src/copy.ts`, cách chọn chữ ở `src/checklists.ts`.

## Đơn mua thêm từ booth

- Booth tạo đơn (in thêm 15.000 VND/tấm, nâng cấp ảnh số và video 10.000 VND, chụp lại 1 tấm 15.000 VND hoặc 3 tấm 20.000 VND — từ `shared-contracts/data/addons.json` trên máy chủ).
- Khách chọn món và coi giá trong buồng, rồi ra quầy trả tiền. Đơn hiện thành thẻ trong cột cần xử lý, ví dụ `[Buồng 1] In thêm 1 tấm, đợi thu 15.000đ`.
- Tiền mặt: nút **Đã thu tiền mặt**, cần có ca mở và cộng vào ngăn kéo.
- Quét mã: nút **Hiện mã QR** mở hộp có mã lớn cho khách quét, không cần ca mở, không cộng vào ngăn kéo. Tiền về thì đơn tự chuyển sang đã thu. Đóng hộp thì đơn vẫn còn, bấm lại ra đúng mã cũ. Mã hết hạn thì đơn quay lại chờ, bấm lại là có mã mới. Đang hiện mã mà khách đổi sang tiền mặt thì vẫn thu được.
- **Hủy** cần lý do.
- Sau khi thu hoặc thanh toán xong: nếu đơn có in thêm → trạng thái in “chờ in” (phiên bản giả); nếu đơn có nâng cấp ảnh số và video → cờ mở tải ảnh số (phiên bản giả).

## Kịch bản giả (`?demo=`)

| Mã | Tình huống |
|---|---|
| `demo` | Giữa ngày bình thường; đơn tự thêm theo timer |
| `quiet` | Bảng trống, iPad chờ |
| `rush` | Giờ đông, cột cần xử lý dài |
| `ipad-offline` | iPad mất kết nối rồi lên lại |
| `two-ipads` | Hai iPad cửa |
| `bank-off` | Ngân hàng gián đoạn |
| `stream-down` | Kênh liền tay tắt, chỉ polling |
| `hub-down` | Máy chủ im rồi hồi |
| `conflict` | Bấm Đã thu bị 409 |
| `zalo-fail` | Gửi Zalo lỗi trên vài đơn |
| `unauthorized` | Máy chưa được cấp quyền (401) |

## Máy in giả (`?print=`, dùng cùng `?demo=`)

| Mã | Tình huống |
|---|---|
| `ok` | Máy in sẵn sàng, còn 14 trên 20 tờ (mặc định) |
| `low` | Còn 2 tờ |
| `busy` | Một lệnh đang in, một lệnh chờ |
| `paper-empty`, `paper-jam`, `cover-open`, `ink-empty`, `printer-offline`, `too-slow`, `unknown` | Một lệnh bị dừng vì lý do đó |
| `all-stuck` | Mỗi lý do một lệnh bị dừng, để đọc đủ các thẻ |
| `down` | Máy chủ in không trả lời |
| `none` | Tiệm chưa có máy in |

## Checklist giả (`?checklist=`, dùng cùng `?demo=` và `?print=`)

| Mã | Tình huống |
|---|---|
| `ok` | Tiệm một buồng, một máy in, chưa làm checklist mở cửa (mặc định) |
| `opened` | Checklist mở cửa hôm nay đã xong |
| `offline` | Mất internet, còn ảnh của 3 lượt khách hôm qua |
| `services-down` | Phần gửi ảnh không trả lời. Muốn phần in cũng vậy thì thêm `&print=down` |
| `low-disk` | Ổ đĩa sắp đầy, tiệm chưa nối ngân hàng |
| `big-shop` | Ba buồng |
| `closing` | Đúng giờ làm checklist đóng cửa |
| `closing-busy` | Như trên, buồng 2 còn khách và còn ảnh đang gửi |

## Bảng mô phỏng (`&panel=1`)

Cùng các nút phần 1 (thêm đơn, iPad, ngân hàng, kênh…). Thêm:

| Nút | Việc |
|---|---|
| Khách mua in thêm | Một đơn in thêm từ buồng, chờ trả ở quầy. Bấm Hiện mã QR thì mock tự “đã trả” sau vài giây |
| Khách mua ảnh số | Một đơn nâng cấp ảnh số từ buồng, chờ trả ở quầy |
| Vé tay: tiền về đủ, Vé tay: tiền về thiếu | Đơn vé tay chuyển khoản mới nhất nhận đủ tiền, hoặc thiếu tiền |
| Máy in: (9 nút), Phần in bật/tắt | Thêm lệnh in, dừng máy in vì từng lý do, cho chạy lại, tắt hoặc bật máy chủ in |
| Checklist: (4 nút) | Tắt hoặc bật internet và phần gửi ảnh, có ảnh chờ gửi, có khách trong buồng |

Cần **mở ca** trên bảng (hoặc qua API) trước khi thu tiền mặt hoặc tạo vé tay trả tiền mặt.

## Hợp đồng API

Nhân viên: [`shared-contracts/api/staff.md`](../../shared-contracts/api/staff.md), OpenAPI [`staff.openapi.yaml`](../../shared-contracts/api/staff.openapi.yaml), schema trong [`shared-contracts/schemas/staff.schema.json`](../../shared-contracts/schemas/staff.schema.json) — thêm `shift`, `addons`, `alerts` và sự kiện live `shift`, `addon`, `alert`. Checklist: mục 8.5 của hợp đồng đó, sự kiện live `checklists`.

Phần in: [`shared-contracts/api/print.md`](../../shared-contracts/api/print.md), mục 4.

Booth (tạo đơn mua thêm qua gateway): [`shared-contracts/api/booth.md`](../../shared-contracts/api/booth.md), [`booth.openapi.yaml`](../../shared-contracts/api/booth.openapi.yaml).

Giá mua thêm: [`shared-contracts/data/addons.json`](../../shared-contracts/data/addons.json).

## Phím tắt

| Phím | Việc |
|---|---|
| `/` | Tìm mã đơn |
| `N` | Tạo vé tay |
| `↑` `↓` | Chọn thẻ cần xử lý |
| `Enter` | Thao tác chính (qua hộp xác nhận) |
| `Esc` | Đóng hộp |

## Ngân sách kích thước

`npm run size` dựng bảng với `VITE_STAFF_API=/api/payment/staff` và `VITE_PRINT_API=/api/print/staff`, và kiểm luôn rằng không có dữ liệu giả trong bản dựng. Trần: 120 KB JS, 20 KB CSS gzip. Hiện nay: 74,2 KB JS và 7,7 KB CSS.

## Phiên bản thư viện (`package.json`)

| Gói | Phiên bản |
|---|---|
| svelte | 5.61.1 |
| qrcode-generator | ^2.0.4 |
| @sveltejs/kit | ^3.5.3 |
| vite | ^8.4.0 |
| typescript | ~6.0.3 |
| tailwindcss / @tailwindcss/vite | 4.3.3 |
| vitest | ^4.0.8 |
| @playwright/test | ^1.57.0 |

## Kế hoạch

Phần 1: [`docs/plans/03-bang-nhan-vien.md`](../../docs/plans/03-bang-nhan-vien.md) mục 12–13; khớp trang mua vé trong [`docs/plans/02-trang-mua-ve.md`](../../docs/plans/02-trang-mua-ve.md) mục 12.

Phần 2: [`docs/plans/06-bang-nhan-vien-phan-2.md`](../../docs/plans/06-bang-nhan-vien-phan-2.md).

Checklist mở cửa và đóng cửa: [`docs/plans/16-checklist-mo-dong-cua.md`](../../docs/plans/16-checklist-mo-dong-cua.md).