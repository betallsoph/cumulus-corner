Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

# Đẩy ảnh lên cloud (cloud-uploader)

Dịch vụ trên máy chủ của tiệm: nhận ảnh số từ các buồng, giữ cho khỏi mất, rồi đẩy lên cloud khi các buồng rảnh. Nó làm theo `shared-contracts/api/media.md`. Đầu bên kia là `infrastructure/cloudflare/download-api`.

Node.js 22.18 trở lên, chạy thẳng TypeScript, không cần dựng. Kế hoạch và lý do: `docs/plans/14-dua-anh-len-cloud.md`.

## Chạy thử trên một máy

Cần PostgreSQL. Xài luôn cái của dịch vụ thanh toán cũng được (`docker compose -f services/core-services/payment/compose.yaml up -d --wait`). Đứng trong thư mục này, trước hết bật một cloud giả, nó in ra địa chỉ và khóa của tiệm:

```bash
npm ci
node test/fake-cloud.ts 24090
```

Rồi bật dịch vụ ở cửa sổ thứ hai, với địa chỉ và khóa vừa in ra:

```bash
echo '{"boothDevices": {"booth-a": 1}}' > /tmp/media-settings.json
DATABASE_URL=postgres://postgres:cumulus-dev@127.0.0.1:5433/cumulus MEDIA_DIR=/tmp/media \
  MEDIA_SETTINGS=/tmp/media-settings.json CLOUD_URL=http://127.0.0.1:24090 CLOUD_SHOP_KEY=ccs_... npm start
```

Và một lần chụp có một tấm ảnh, gọi y như cổng API chuyển vào:

```bash
code=$(node -p 'require("crypto").randomBytes(16).toString("base64url")')
call() { curl -s -H 'X-Device-Id: booth-a' -H 'X-Device-Kind: booth' -H 'X-Shop-Id: DL01' "$@"; echo; }
visit=http://127.0.0.1:7003/booth/sessions/$code
call -X PUT $visit --json '{"sessionId":null,"packageId":"basic","digitalIncluded":true,"lang":"vi","shotAt":"2026-12-25T10:00:00Z"}'
call -X PUT $visit/files/photo-1.jpg -H 'Content-Type: image/jpeg' --data-binary @photo.jpg
call -X POST $visit/complete --json "{\"files\":[{\"name\":\"photo-1.jpg\",\"bytes\":$(wc -c < photo.jpg)}]}"
call $visit
```

Vài giây sau, lời gọi cuối trả về `uploaded`. Muốn đi hết đường với Worker thật và trang trong trình duyệt thì chạy bài kiểm trong `e2e/`, xem mục "Kiểm".

## Cài đặt

Biến môi trường ghi trong [`.env.example`](.env.example). Cài đặt của tiệm là một tệp JSON, đường dẫn để trong `MEDIA_SETTINGS`, mẫu ở [`settings.example.json`](settings.example.json). Gõ sai tên mục là dịch vụ báo lỗi và không chạy.

| Mục | Để làm gì |
|---|---|
| `shop.code` | Mã của tiệm, giống bên cổng API |
| `boothDevices` | Id thiết bị của buồng là buồng số mấy. Buồng không có trong này thì bị từ chối |
| `watermark.text` | Chữ chìm trên ảnh xem trước của khách chưa mua bản số |
| `upload.quietSeconds`, `upload.maxWaitSeconds` | Tệp kế tiếp đợi tới khi các buồng im 5 giây, nhưng không đợi quá 60 giây |
| `upload.retryFirstSeconds`, `upload.retryMaxSeconds` | Mất mạng thì nghỉ bao lâu giữa hai lần thử, từ 2 tới 60 giây |
| `upload.refusedMinutes` | Lần chụp bị cloud từ chối thì 60 phút sau thử lại |
| `upload.stallSeconds` | Đang đẩy mà 30 giây không nhúc nhích thì bỏ, làm lại |
| `keep.localDays` | Lên cloud xong thì bản gốc còn nằm trên đĩa của tiệm mấy ngày: 14 |
| `keep.unfinishedDays` | Lần chụp mà buồng không bao giờ báo xong thì giữ mấy ngày: 14 |
| `ffmpeg` | Chương trình lấy một tấm hình từ video. Để `null` thì hiện một tấm trơn |

`CLOUD_URL` và `CLOUD_SHOP_KEY` để trống thì dịch vụ chỉ lưu ảnh. Ảnh nằm đợi, khi nào có đủ hai thứ này thì tự đi lên.

## Trên máy chủ của tiệm

1. Cài `ffmpeg` (Ubuntu: `sudo apt-get install ffmpeg`, macOS: `brew install ffmpeg`).
2. Tạo thư mục chứa ảnh trên một đĩa còn trống ít nhất 60 GB cho mỗi buồng, chỉ người dùng chạy dịch vụ này đọc được, rồi để vào `MEDIA_DIR`.
3. `DATABASE_URL` xài chung database của tiệm. Dịch vụ này chỉ ở trong schema riêng tên `media` và tự tạo bảng.
4. Bỏ id thiết bị của các buồng vào cài đặt.
5. `CLOUD_URL` và `CLOUD_SHOP_KEY` lấy theo `infrastructure/cloudflare/download-api/README.md`.

`MEDIA_LISTEN` (7003) chỉ dành cho cổng API gọi vào. Dịch vụ tin các dòng `X-Device-Id`, `X-Device-Kind`, `X-Shop-Id` mà cổng API đóng dấu, nên không được mở cổng này ra ngoài. Cổng API phải cho tệp 200 MB đi qua và cho đủ thời gian.

`GET /healthz` trả về `{"ok": true, "waiting": 3}`: có ba lần chụp đã xong mà chưa lên cloud. Con số cứ tăng hoài là việc đẩy lên đã đứng; vì sao thì xem nhật ký.

`GET /shop/outbox` nói kỹ hơn cho checklist mở cửa và đóng cửa của tiệm: cloud có trả lời không, còn mấy lần chụp chưa lên, buồng nào đã gửi xong lần gần nhất. Xem `shared-contracts/api/media.md`, mục 2.1.

## Mã nằm ở đâu

| Tệp | Lo việc gì |
|---|---|
| `src/http/` | Đường gọi, kiểm dữ liệu gửi lên |
| `src/visits.ts` | Buồng được làm gì với một lần chụp, và lần chụp đang ở đâu |
| `src/disk.ts`, `src/files.ts` | Ghi tệp cho an toàn; có những loại tệp nào |
| `src/pictures.ts` | Ảnh nhỏ, chữ chìm, lấy hình từ video |
| `src/zip.ts` | Tệp nén |
| `src/upload.ts` | Đường lên cloud: báo gì, thứ tự nào, đứt mạng thì sao |
| `src/cloud.ts` | Các lời gọi tới cloud |
| `src/quiet.ts` | Biết lúc này có buồng nào đang gửi không |
| `src/clean.ts` | Dọn chỗ trên đĩa |
| `migrations/` | Cấu trúc bảng, đánh số. Tệp đã chạy rồi thì không sửa, chỉ thêm tệp mới |

## Kiểm

```bash
TEST_DATABASE_URL=postgres://postgres:cumulus-dev@127.0.0.1:5433/postgres npm run check
```

Mỗi bài kiểm tự tạo một database tạm rồi xóa. Cần `ffmpeg` và `unzip`.

Đi hết đường, từ lời gọi của buồng tới trang của khách trong Chromium, cần Node 22.19 trở lên:

```bash
(cd ../../../infrastructure/cloudflare/download-api && npm ci)
(cd ../../../web/download-portal && npm ci)
cd e2e && npm ci && npx playwright install chromium
TEST_DATABASE_URL=postgres://postgres:cumulus-dev@127.0.0.1:5433/postgres npm run e2e
```

Mọi thứ chạy ngay trên máy này, không cần tài khoản nào.
