# Trang gửi ảnh nền

Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

Khách quét mã QR trên màn hình buồng chụp, chọn tối đa 3 ảnh trong điện thoại, gửi lên để làm nền cho phiên chụp. Trang đặt trên cloud; khách dùng Wi-Fi tiệm hay 4G đều được.

## Chạy thử

Cần Node 22.17 trở lên.

```bash
npm install
npm run dev          # mở http://localhost:4321/?t=demo
npm run build        # xuất trang tĩnh ra thư mục dist/
npm run check        # kiểm tra kiểu (SvelteKit + svelte-check), build, ngân sách kích thước gzip
npm run e2e          # Playwright (build + preview, dữ liệu giả và API giả)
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

### Kiểm tra (`npm run check` và `npm run e2e`)

`npm run check` chạy `svelte-check`, `vite build` (SvelteKit) và `npm run size`. Script `size` đo HTML và JS sau gzip (CSS nằm trong HTML). So với mức ghi ở mục "Trang làm gì" (~3,23 KB HTML, ~5,92 KB JS), build thất bại nếu HTML vượt 6 KB hoặc JS vượt 6,21 KB.

`npm run e2e` chạy Playwright trên WebKit (iPhone 15) và Chromium (Pixel 7): SvelteKit build rồi máy chủ tĩnh `scripts/serve-dist.mjs` phục vụ `dist/` (tiến trình foreground). Lần build đầu không có `PUBLIC_UPLOAD_API`, nên trang chạy bằng dữ liệu giả với các mã `?t=` trong bảng trên. Lần build thứ hai đặt `PUBLIC_UPLOAD_API` và giả API theo hợp đồng (404, 410, 413, 429, lỗi mạng khi PUT). Ảnh mẫu nằm trong `e2e/fixtures/`.

## Trang làm gì

- Ảnh được xoay đúng chiều, thu nhỏ còn cạnh dài tối đa 3840 điểm ảnh và nén JPEG ngay trên điện thoại. Nén lại cũng bỏ luôn thông tin vị trí trong ảnh.
- Ảnh gửi thẳng lên kho lưu trữ qua link do API cấp, không đi qua máy chủ.
- Lỗi mạng thì tự thử lại 3 lần; vẫn lỗi thì hiện nút Gửi lại.
- Tiếng Việt và tiếng Anh, tự chọn theo ngôn ngữ của máy, có nút đổi.
- Không có biểu tượng hay emoji. Màu và kiểu Roomio (viền đen, đổ bóng cứng) nằm ở `src/app.css` và `src/styles/roomio-layout-upload.css` (sao chép từ trang vé POS, không Tailwind). Giao diện dùng SvelteKit: `npm run dev` chạy logic gửi ảnh qua client Kit (`onMount` → `#lib/upload`, CSR khi `import.meta.env.DEV`). `npm run preview` (sau build) và `dist/` dùng shell tĩnh kèm `./upload.js` (preview phục vụ từ `.svelte-kit/output/client/`).
- HTML khoảng 3,23KB và JS khoảng 5,92KB sau khi nén (HTML tối đa 6KB, JS tối đa 6,21KB).

## Hợp đồng API

Ghi ở [`shared-contracts/api/upload.md`](../../../shared-contracts/api/upload.md) (bản tiếng Anh [`upload.en.md`](../../../shared-contracts/api/upload.en.md), bản OpenAPI [`upload.openapi.yaml`](../../../shared-contracts/api/upload.openapi.yaml), kiểu dữ liệu ở [`shared-contracts/schemas/upload.schema.json`](../../../shared-contracts/schemas/upload.schema.json)). Phần chạy trên cloud (chưa làm) phải trả đúng như vậy.

## Việc app buồng chụp (Swift) phải khớp

- Mã QR mở địa chỉ `https://<tên miền>/?t=<mã tạm của phiên>`. Mã tạm do máy chủ cấp, hết hạn sau 5 tới 10 phút.
- Nút trên màn hình buồng tên là **“Gửi ảnh nền”** (tiếng Anh: **“Send a background”**), vì trang nhắc khách bấm đúng nút này khi mã hết hạn.
- Ảnh khách gửi phải qua bước lọc ảnh nhạy cảm trên máy buồng trước khi hiện lên màn.
