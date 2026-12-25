# Bảng nhân viên tại quầy

Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

**Phần 1** — đơn mua vé từ iPad cửa: bảng đơn trực tiếp, cột cần xử lý, xác nhận tiền mặt và đưa vé, vé tay, trạng thái iPad, tìm mã đơn.

**Phần 2** — ca làm việc và đối soát tiền mặt; đơn mua thêm từ booth (in thêm, nâng cấp ảnh số và video): mở và đóng ca, thu tiền mặt gắn với ca mở, thẻ đơn mua thêm trong cột cần xử lý, banner đỏ khi chênh lệch đủ ngưỡng báo cáo.

Chạy bằng dữ liệu giả cho đến khi cấu hình `VITE_STAFF_API` trỏ tới api-gateway.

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
- Trong ca: mọi tiền mặt thu qua **Đã thu** (đơn vé, vé tay, đơn mua thêm tiền mặt) cộng vào ca tại thời điểm bấm. Không có ca mở → máy chủ trả 409 `no_open_shift`; bảng báo mở ca trước khi thu tiền mặt.
- **Đóng ca**: hiển thị tiền kỳ vọng = số mở ca + tiền mặt đã thu, kèm từng dòng; nhân viên nhập số đếm và ghi chú tùy chọn.
  - Khớp; hoặc chênh nhỏ dưới ngưỡng (chỉ lưu); hoặc |chênh| ≥ ngưỡng → báo cáo tới quản lý vùng và chủ shop (tên mẫu trong cấu hình máy chủ giả), banner đỏ trên bảng.

Ngưỡng chênh lệch (mặc định 10.000 VND) và danh sách người nhận báo cáo nằm ở cấu hình fake payment (`discrepancyThresholdVnd`, `reportRecipients`); không cố định trong mã bảng.

## Đơn mua thêm từ booth

- Booth tạo đơn (in thêm 15.000 VND/tấm, nâng cấp ảnh số và video 10.000 VND, chụp lại 1 tấm 15.000 VND hoặc 3 tấm 20.000 VND — từ `shared-contracts/data/addons.json` trên máy chủ).
- Tiền mặt tại quầy: thẻ trong cột cần xử lý, ví dụ `[Buồng 1] In thêm 1 tấm, đợi thu 15.000đ`, nút **Đã thu** / **Hủy** (hủy cần lý do).
- Quét mã tại booth: không cần thao tác quầy; không cộng vào ngăn kéo.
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

## Bảng mô phỏng (`&panel=1`)

Cùng các nút phần 1 (thêm đơn, iPad, ngân hàng, kênh…). Thêm:

| Nút | Việc |
|---|---|
| Thêm đơn mua thêm tiền mặt | Một đơn booth chờ thu tiền mặt |
| Thêm đơn mua thêm quét mã | Đơn chờ thanh toán mã (mock tự “đã trả” sau vài giây) |

Cần **mở ca** trên bảng (hoặc qua API) trước khi thu tiền mặt hoặc tạo vé tay.

## Hợp đồng API

Nhân viên: [`shared-contracts/api/staff.md`](../../../shared-contracts/api/staff.md), OpenAPI [`staff.openapi.yaml`](../../../shared-contracts/api/staff.openapi.yaml), schema trong [`shared-contracts/schemas/staff.schema.json`](../../../shared-contracts/schemas/staff.schema.json) — thêm `shift`, `addons`, `alerts` và sự kiện live `shift`, `addon`, `alert`.

Booth (tạo đơn mua thêm qua gateway): [`shared-contracts/api/booth.md`](../../../shared-contracts/api/booth.md), [`booth.openapi.yaml`](../../../shared-contracts/api/booth.openapi.yaml).

Giá mua thêm: [`shared-contracts/data/addons.json`](../../../shared-contracts/data/addons.json).

## Phím tắt

| Phím | Việc |
|---|---|
| `/` | Tìm mã đơn |
| `N` | Tạo vé tay |
| `↑` `↓` | Chọn thẻ cần xử lý |
| `Enter` | Thao tác chính (qua hộp xác nhận) |
| `Esc` | Đóng hộp |

## Ngân sách kích thước

`npm run size` với `VITE_STAFF_API=/api/payment/staff`. Trần: 120 KB JS, 20 KB CSS gzip. Chạy lại `npm run size` trên nhánh hiện tại để có số đo mới sau phần 2.

## Phiên bản thư viện (`package.json`)

| Gói | Phiên bản |
|---|---|
| svelte | 5.61.1 |
| @sveltejs/kit | ^3.5.3 |
| vite | ^8.4.0 |
| typescript | ~6.0.3 |
| tailwindcss / @tailwindcss/vite | 4.3.3 |
| vitest | ^4.0.8 |
| @playwright/test | ^1.57.0 |

## Kế hoạch

Phần 1: [`docs/plans/03-bang-nhan-vien.md`](../../../docs/plans/03-bang-nhan-vien.md) mục 12–13; khớp trang mua vé trong [`docs/plans/02-trang-mua-ve.md`](../../../docs/plans/02-trang-mua-ve.md) mục 12.

Phần 2: [`docs/plans/06-bang-nhan-vien-phan-2.md`](../../../docs/plans/06-bang-nhan-vien-phan-2.md).