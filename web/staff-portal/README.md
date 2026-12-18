# Bảng nhân viên tại quầy

Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

Phần 1 gồm đơn mua vé từ iPad cửa: bảng đơn trực tiếp, cột cần xử lý, xác nhận tiền mặt và đưa vé, vé tay, trạng thái iPad, tìm mã đơn. Chạy bằng dữ liệu giả cho đến khi cấu hình `VITE_STAFF_API` trỏ tới api-gateway.

Chữ trên bảng nằm ở `src/copy.ts` (tiếng Việt). Số tạm ở `src/config.ts`.

## Chạy thử

Cần Node 22.17 trở lên (yêu cầu của `@sveltejs/kit` 3.5.x).

```bash
npm install
npm run dev          # mở http://localhost:5174/?demo=demo&panel=1
npm run check
npm run e2e
```

Không đặt `VITE_STAFF_API` (xem `.env.example`) thì dùng mock trong trang. Đổi `?demo=` để chọn kịch bản; thêm `&panel=1` để mở bảng mô phỏng.

## Kịch bản giả (`?demo=`)

| Mã | Tình huống |
|---|---|
| `demo` | Giữa ngày bình thường |
| `quiet` | Chưa có đơn |
| `rush` | Giờ đông, cột cần xử lý dài |
| `ipad-offline` | iPad mất kết nối rồi lên lại |
| `two-ipads` | Hai iPad cửa |
| `bank-off` | Ngân hàng gián đoạn |
| `stream-down` | Kênh liền tay tắt, chỉ polling |
| `hub-down` | Máy chủ im rồi hồi |
| `conflict` | Bấm Đã thu bị 409 |
| `zalo-fail` | Gửi Zalo lỗi trên vài đơn |
| `unauthorized` | Máy chưa được cấp quyền |

## Hợp đồng API

[`shared-contracts/api/staff.md`](../../../shared-contracts/api/staff.md), OpenAPI [`staff.openapi.yaml`](../../../shared-contracts/api/staff.openapi.yaml).

## Phím tắt

| Phím | Việc |
|---|---|
| `/` | Tìm mã đơn |
| `N` | Tạo vé tay |
| `↑` `↓` | Chọn thẻ cần xử lý |
| `Enter` | Thao tác chính (qua hộp xác nhận) |
| `Esc` | Đóng hộp |

## Ngân sách kích thước

`npm run size` với `VITE_STAFF_API=/api/payment/staff` (đo trên nhánh này: **47,3 KB** JS gzip, **6,9 KB** CSS gzip). Trần: 120 KB JS, 20 KB CSS.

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

[`docs/plans/03-bang-nhan-vien.md`](../../../docs/plans/03-bang-nhan-vien.md) mục 12–13.