Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

# API tải ảnh (download-api)

Một Cloudflare Worker đứng giữa tiệm, kho ảnh và trang của khách. Tiệm xin nó link để đẩy lên (`shared-contracts/api/media.md`, mục 3), trang xin nó link để hiện ảnh (`shared-contracts/api/download.md`). Mỗi ngày một lần nó xóa những gì quá 30 ngày. Bản thân ảnh không đi qua nó.

Viết bằng TypeScript, công cụ cần Node.js 22.19 trở lên. Kế hoạch, lý do và chi phí: `docs/plans/14-dua-anh-len-cloud.md`. Đầu bên tiệm: `services/media-offload-services/cloud-uploader`. Thư mục `../download-page` chứa cấu hình để phát trang `web/download-portal`.

**Chưa có gì ở đây chạy trên tài khoản thật.** Mọi bước dưới đây đều còn phải làm.

## Chủ tiệm phải tạo những gì

| Cái gì | Ở đâu | Ghi chú |
|---|---|---|
| Một tên miền | mua ở đâu cũng được, rồi thêm vào Cloudflare | Cần hai tên trong đó: một cho trang, in lên mọi tấm ảnh (`photos.example.com`), một cho API (`api.example.com`) |
| Tài khoản Cloudflare | dash.cloudflare.com | Lấy gói Workers Paid, 5 USD một tháng, và bật R2. Cả hai đều cần thẻ thanh toán |
| Kho ảnh | lệnh ở bước 2 | Một kho (bucket) đóng kín |
| Khóa của kho | trang quản lý Cloudflare, R2, API tokens | Quyền "Object Read & Write", chỉ cho đúng kho này. Nhận được một access key id và một secret |
| Dự án Supabase | supabase.com | Vùng Singapore, gói Pro (25 USD một tháng) để có bản sao lưu mỗi ngày. Kế hoạch 12 xài chung dự án này |

Bật đăng nhập hai bước cho cả hai tài khoản. Ai có hai tài khoản này là có ảnh của mọi khách.

## Cài đặt lần đầu

Các lệnh chạy trong thư mục này, trên máy của người cài. Thay `example.com` và mọi chỗ trong `<...>`.

**1. Đăng nhập.** Lệnh này mở trình duyệt.

```bash
npm ci
npx wrangler login
```

**2. Kho ảnh.** Lệnh đặt CORS cho phép trang đọc tệp trong kho. Lệnh cuối là lưới an toàn, xóa tệp sau 60 ngày phòng khi việc dọn mỗi ngày bị đứng; con số này phải lớn hơn hẳn `KEEP_DAYS`.

```bash
npx wrangler r2 bucket create cumulus-photos --location apac
echo '{"rules":[{"allowed":{"origins":["https://photos.example.com"],"methods":["GET"]}}]}' > /tmp/r2-cors.json
npx wrangler r2 bucket cors set cumulus-photos --file /tmp/r2-cors.json
npx wrangler r2 bucket lifecycle add cumulus-photos old-visits visits/ --expire-days 60
```

Không bao giờ bật chế độ công khai cho kho này.

**3. Database.** Trong Supabase, bấm "Connect" để lấy địa chỉ kết nối trực tiếp (direct connection). Dòng đầu đọc địa chỉ đó mà không hiện ra và không để lại trong lịch sử của cửa sổ lệnh. Mạng không có IPv6 thì không xài được địa chỉ trực tiếp; riêng bước này lấy địa chỉ tên "Session pooler".

```bash
read -rs DATABASE_URL && export DATABASE_URL
npm run migrate
```

**4. Chỗ đăng nhập cho Worker.** Nó có một vai trò chỉ đụng được bảng của mình, với một mật khẩu không ai cần thấy hay cất: mất thì làm lại bước này, đổi `create` thành `hyperdrive update <id>`.

```bash
MEDIA_PASSWORD=$(openssl rand -hex 24)
psql "$DATABASE_URL" -c "ALTER ROLE media_api LOGIN PASSWORD '$MEDIA_PASSWORD'"
npx wrangler hyperdrive create cumulus-media --caching-disabled \
  --connection-string="postgres://media_api:$MEDIA_PASSWORD@db.<project>.supabase.co:5432/postgres"
```

**5. Cài đặt.** Trong `wrangler.jsonc`: id ở bước 4 bỏ vào `hyperdrive`; `PAGE_ORIGIN` là `https://photos.example.com`; `STORAGE_ENDPOINT` là `https://<account id>.r2.cloudflarestorage.com`; `routes` điền `api.example.com`, và `workers_dev` đổi thành `false`. Mấy thứ này không phải bí mật, nên cứ commit.

**6. Đưa lên**, rồi giao cho nó hai nửa khóa của kho. Lệnh nào cũng hỏi giá trị.

```bash
npx wrangler deploy
npx wrangler secret put STORAGE_ACCESS_KEY_ID
npx wrangler secret put STORAGE_SECRET_ACCESS_KEY
```

**7. Trang.** Điền `routes` trong `../download-page/wrangler.jsonc` là `photos.example.com` và đổi `workers_dev` thành `false`. Địa chỉ của API được dựng thẳng vào trang: thiếu nó thì trang hiện ảnh giả.

```bash
(cd ../../../web/download-portal && npm ci && PUBLIC_DOWNLOAD_API=https://api.example.com/download npm run build)
npx wrangler deploy --config ../download-page/wrangler.jsonc
```

**8. Khóa cho tiệm.** Chỉ hiện một lần. Bỏ nó vào `CLOUD_SHOP_KEY` trên máy chủ của tiệm, còn `CLOUD_URL` là `https://api.example.com`. `DL01` là mã của tiệm bên đó.

```bash
npm run shop-key -- DL01
```

**9. Xem chạy được chưa.** Lời gọi này phải trả về 404 với `visit_not_found`, nghĩa là Worker và database đã nói chuyện được với nhau. Trả về 500 là thiếu một cài đặt; `npx wrangler tail` cho biết thiếu gì. Sau đó gửi thử một lần chụp từ tiệm và đi hết mục 13 của kế hoạch.

```bash
curl -i https://api.example.com/download/download-sessions/AAAAAAAAAAAAAAAAAAAAAA
```

## Về sau

- **Có bản mới**: `npm run migrate` nếu `migrations/` có tệp mới, rồi `npx wrangler deploy`.
- **Lộ hoặc mất khóa của tiệm**: chạy lại `npm run shop-key -- DL01`. Khóa cũ hết xài được ngay.
- **Lộ khóa của kho**: tạo khóa mới trên trang quản lý, `secret put` cả hai nửa, rồi xóa khóa cũ. Link ảnh ký bằng khóa cũ sẽ hỏng; khách mở lại trang là có link mới.
- **Thêm một tiệm**: `npm run shop-key -- DL02`.
- **Khách xin xóa một lần chụp**: chưa làm. Làm tay thì vào SQL editor của Supabase, lấy mã trong link của khách: `UPDATE media.visits SET expires_at = now() WHERE code_hash = sha256('<code>'::bytea)`. Trang báo "hết hạn" ngay và lần dọn kế tiếp xóa tệp. Bản gốc ở tiệm thì 14 ngày sau rời khỏi đĩa.

## Các cài đặt

Nằm trong `wrangler.jsonc`, trừ hai thứ bí mật.

| Khóa | Tạm lấy | Để làm gì |
|---|---|---|
| `PAGE_ORIGIN` | | Địa chỉ của trang. Trình duyệt chỉ gọi được API từ đó |
| `KEEP_DAYS` | 30 | Một lần chụp mở mấy ngày, tính từ lúc trang mở |
| `LINK_HOURS` | 24 | Link tới một tấm ảnh sống bao lâu |
| `STORAGE_ENDPOINT`, `STORAGE_REGION`, `STORAGE_BUCKET` | R2 | Kho nào nói được tiếng S3 cũng gắn vào đây được |
| `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY` | | Bí mật, xem bước 6 |
| `ratelimits` | 120 | Số lần gọi mỗi phút cho một địa chỉ mạng. Sai mã tính 20 lần |
| `triggers` | 20:00 UTC | Dọn mỗi ngày, 3 giờ sáng giờ Việt Nam |

## Mã nằm ở đâu

| Tệp | Lo việc gì |
|---|---|
| `src/index.ts` | Khởi động: cài đặt, việc dọn mỗi ngày |
| `src/app.ts` | Đường gọi, giới hạn, CORS, báo lỗi |
| `src/ingest.ts` | Phần tiệm gọi |
| `src/page.ts` | Phần trang gọi. Lần chụp còn khóa được nhận link nào là quyết ở đây |
| `src/visits.ts` | Lần chụp đang ở đâu, tên tệp trong kho, dọn dẹp |
| `src/storage.ts` | Cửa duy nhất đi vào kho |
| `src/check.ts` | Kiểm những gì tiệm gửi lên |
| `src/secrets.ts` | Băm, so khóa |
| `migrations/` | Cấu trúc bảng, đánh số. Tệp đã chạy rồi thì không sửa, chỉ thêm tệp mới |

## Kiểm

```bash
TEST_DATABASE_URL=postgres://postgres:cumulus-dev@127.0.0.1:5433/postgres npm run check
```

Cần PostgreSQL, không cần tài khoản nào. Mỗi bài kiểm tự tạo một database tạm rồi xóa; vai trò `media_api` thì ở lại trên PostgreSQL đó. Kho ảnh là một bản giả nhỏ trong `test/fake-s3.ts`. Đi hết đường cùng phần của tiệm và trang: `services/media-offload-services/cloud-uploader/e2e`.
