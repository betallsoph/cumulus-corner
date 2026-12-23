# Trang tải ảnh

Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

Khách mở liên kết in trên ảnh (hoặc mã QR trên ảnh) để xem trước và tải file chụp tại buồng. Trang đặt trên cloud; khách dùng Wi-Fi tiệm hay 4G đều được.

Liên kết chia sẻ có dạng `https://<tên miền>/s/<mã>`. `<mã>` là chuỗi ngẫu nhiên khó đoán (ít nhất 22 ký tự, base64url).

## Chạy thử

Cần Node 22.17 trở lên.

```bash
npm install
npm run dev          # mở http://localhost:4322/s/ready
npm run build        # xuất shell tĩnh ra thư mục dist/
npm run preview      # xem dist/ tại http://127.0.0.1:4322
npm run check        # kiểm tra kiểu, unit test, build, ngân sách kích thước gzip JS
npm run e2e          # Playwright (build + scripts/serve-dist.mjs; dữ liệu giả rồi API giả)
```

Máy dev và preview dùng cổng **4322** (xem `vite.config.ts`).

Không đặt `PUBLIC_DOWNLOAD_API` lúc `npm run build` thì trang dùng **dữ liệu giả trong trình duyệt**. Đổi `<mã>` trong đường dẫn `/s/<mã>` để thử từng trạng thái:

| Mã | Tình huống |
|---|---|
| `ready` | Phiên sẵn sàng, có file và gói “Tải tất cả” |
| `processing` | Đang xử lý; sau khoảng **8 giây** chuyển sang `ready` |
| `locked` | Xem trước có watermark, cần thanh toán mở khóa; sau khoảng **5 giây** kể từ khi mở sheet thanh toán, trạng thái chuyển sang đã trả. Trong kiểm thử có thể gọi `window.__downloadMock.pay()` |
| `expired` | Liên kết hoặc phiên đã hết hạn |
| `toomany` | API trả **429** (thử quá nhiều) |
| (mã khác) | Coi như không có phiên — **404** |

Khi có backend thật, đặt `PUBLIC_DOWNLOAD_API` lúc build (ví dụ `https://api.example.com/download`). Giá trị được nhúng vào bundle; đổi API thì build lại.

## Kết quả build

`npm run build` tạo thư mục **`dist/`**: HTML shell, JS/CSS client và `robots.txt`. SvelteKit `adapter-static` dùng `index.html` làm fallback cho mọi đường dẫn không khớp file (ví dụ `/s/<mã>`), giống `scripts/serve-dist.mjs` trong e2e. `npm run preview` và máy chủ production phải phục vụ **cùng một shell** cho `/` và `/s/*`, không chỉ file tĩnh theo từng đường dẫn.

## Phục vụ trên cloud

- **Shell cho `/s/<mã>`:** CDN hoặc máy chủ tĩnh trả `index.html` (hoặc equivalent) cho mọi request dưới `/s/` để client đọc mã từ `location.pathname` (xem `#lib/download-session-code`).
- **Không lập chỉ mục:** Gửi header **`X-Robots-Tag: noindex`** (trang còn có `<meta name="robots" content="noindex, nofollow">` trong `src/app.html`). `static/robots.txt` chặn toàn bộ crawler.
- **CORS trên storage:** Bucket object storage phục vụ `url`, `thumbUrl` và `zip.url` từ API phải cho phép **CORS `GET`** từ origin trang tải xuống để trình duyệt tải xem trước và tải file.

## Kiểm tra (`npm run check` và `npm run e2e`)

`npm run check` chạy `svelte-check`, Vitest (`tests/`), `vite build` và `npm run size`. Script `size` đo tổng gzip của các file JS được shell HTML tham chiếu; vượt 35 KB thì build thất bại.

`npm run e2e` chạy `playwright test` rồi `playwright test -c playwright.fake.config.ts` trên WebKit (iPhone 15) và Chromium (Pixel 7). Cả hai lần đều `npm run build` và `node scripts/serve-dist.mjs` phục vụ `dist/` (tiến trình foreground). Lần đầu không đặt `PUBLIC_DOWNLOAD_API`, nên trang dùng dữ liệu giả trong trình duyệt với các mã `/s/<mã>` trong bảng trên. Lần hai đặt **`PUBLIC_DOWNLOAD_API`** (xem **`playwright.fake.config.ts`**) trỏ tới máy chủ giả theo hợp đồng `scripts/fake-download-api.mjs`, không dùng dữ liệu giả trong trình duyệt. Hiện cả hai lần chỉ kiểm tra shell tại `/s/<mã>`.

## Hợp đồng API

Ghi ở [`shared-contracts/api/download.md`](../../shared-contracts/api/download.md) (bản tiếng Anh [`download.en.md`](../../shared-contracts/api/download.en.md), bản OpenAPI [`download.openapi.yaml`](../../shared-contracts/api/download.openapi.yaml), kiểu dữ liệu ở [`shared-contracts/schemas/download.schema.json`](../../shared-contracts/schemas/download.schema.json)). Phần chạy trên cloud (chưa làm) phải trả đúng như vậy.