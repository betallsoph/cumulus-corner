# Trang gửi ảnh nền

Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

Khách quét mã QR trên màn hình buồng chụp, chọn tối đa 3 ảnh trong điện thoại, gửi lên để làm nền cho phiên chụp. Trang đặt trên mây; khách dùng Wi-Fi tiệm hay 4G đều được.

## Chạy thử

Cần Node 22.12 trở lên.

```bash
npm install
npm run dev          # mở http://localhost:4321/?t=demo
npm run build        # xuất trang tĩnh ra thư mục dist/
npm run check        # kiểm tra kiểu (astro check), build, ngân sách kích thước gzip
npm run e2e          # Playwright (build + preview, mock và API giả)
```

### Kiểm tra (`npm run check` và `npm run e2e`)

`npm run check` chạy `astro check`, `astro build` và `npm run size`. Script `size` đo HTML và JS sau gzip (CSS nằm trong HTML). So với mức trong mục trên (~2,7 KB HTML, ~5,4 KB JS), build thất bại nếu vượt quá 15%.

`npm run e2e` chạy Playwright trên WebKit (iPhone 15) và Chromium (Pixel 7): `astro build` rồi `astro preview`. Lần build đầu không có `PUBLIC_UPLOAD_API` — dữ liệu giả và các mã `?t=` trong bảng trên. Lần build thứ hai đặt `PUBLIC_UPLOAD_API` và mô phỏng API theo `src/scripts/api.ts` (404, 410, 413, 429, lỗi mạng PUT). Fixture ảnh nằm trong `e2e/fixtures/`.
```

Chưa cấu hình `PUBLIC_UPLOAD_API` (xem `.env.example`) thì trang tự chạy bằng dữ liệu giả. Đổi mã sau `?t=` để thử từng trạng thái:

| Mã | Tình huống |
|---|---|
| `demo` | Bình thường, phiên còn 10 phút, tối đa 3 ảnh |
| `soon` | Phiên hết hạn sau 25 giây |
| `flaky` | Lần gửi đầu bị lỗi mạng, trang tự thử lại |
| `offline` | Lần nào gửi cũng lỗi, hiện nút Gửi lại |
| `expired` | Mã đã hết hạn |
| `closed` | Phiên chụp đã kết thúc |
| `invalid` | Mã không tồn tại |

## Trang làm gì

- Ảnh được xoay đúng chiều, thu nhỏ còn cạnh dài tối đa 3840 điểm ảnh và nén JPEG ngay trên điện thoại. Nén lại cũng bỏ luôn thông tin vị trí trong ảnh.
- Ảnh gửi thẳng lên kho lưu trữ qua link do API cấp, không đi qua máy chủ.
- Lỗi mạng thì tự thử lại 3 lần; vẫn lỗi thì hiện nút Gửi lại.
- Tiếng Việt và tiếng Anh, tự chọn theo ngôn ngữ của máy, có nút đổi.
- Không có biểu tượng hay emoji. Màu và chữ gom ở đầu `src/styles/global.css`.
- HTML khoảng 2,7KB và JS khoảng 5,4KB sau khi nén.

## Hợp đồng API

Ghi ở đầu `src/scripts/api.ts`. Phần chạy trên mây (chưa làm) phải trả đúng như vậy.

## Việc app buồng chụp (Swift) phải khớp

- Mã QR mở địa chỉ `https://<tên miền>/?t=<mã tạm của phiên>`. Mã tạm do máy chủ cấp, hết hạn sau 5 tới 10 phút.
- Nút trên màn hình buồng tên là **“Gửi ảnh nền”** (tiếng Anh: **“Send a background”**), vì trang nhắc khách bấm đúng nút này khi mã hết hạn.
- Ảnh khách gửi phải qua bước lọc ảnh nhạy cảm trên máy buồng trước khi hiện lên màn.
