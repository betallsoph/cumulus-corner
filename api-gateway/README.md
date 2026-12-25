Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

# Cumulus API gateway

Một cửa vào trên Mac shop cho trang mua vé iPad cửa, bảng nhân viên quầy, và booth (đơn mua thêm qua `/api/payment/booth/`). Gateway kiểm tra khóa thiết bị theo loại (`pos-ipad`, `staff-pc`, `booth`), định tuyến tới payment, in ảnh (`/api/print/`) và file số (`/api/media/`), phục vụ trang đã build, giới hạn tần suất gọi, proxy kênh SSE live, và có `/healthz`.

## Chạy thử trên máy dev

Cần: Go **1.27** (bản vá mới nhất), Node **22.12+**.

```bash
./scripts/dev-up.sh
```

Script build hai trang với `VITE_POS_API=/api/payment/pos` và `VITE_STAFF_API=/api/payment/staff`, build gateway, **fake payment** và **fake-booth** (chỉ dev), tạo khóa `pos-ipad`, `staff-pc` và `booth` (“Booth 1”), ghi `payment-settings.json` (ngưỡng chênh lệch, người nhận báo cáo, map booth), chạy dịch vụ trên **127.0.0.1:8080**, in link trang và **một dòng lệnh booth giả** (khóa chỉ trong biến môi trường, không in khóa thật vào log khác).

Luồng thử phần 2: mở link bảng nhân viên → **Mở ca** → mua tiền mặt trên trang vé và **Đã thu** → chạy dòng booth giả → **Đã thu** trên thẻ mua thêm → **Đóng ca** (thử số đếm lệch ≥ 10.000 VND để thấy banner đỏ).

Ctrl+C dừng fake payment và gateway.

Muốn chạy với dịch vụ thanh toán thật (đơn còn nguyên sau khi tắt máy, có ngân hàng giả để thử): `PAYMENT=real ./scripts/dev-up.sh`, xem [`services/core-services/payment/README.md`](../services/core-services/payment/README.md).

Muốn chạy thêm dịch vụ in với máy in giả: `PRINT=fake ./scripts/dev-up.sh`, chạy riêng hoặc cùng `PAYMENT=real`. Cần PostgreSQL, dùng chung với `PAYMENT=real` (`DATABASE_URL`, hoặc Docker khi không đặt biến này). Script in ra một dòng lệnh gửi ảnh mẫu và một dòng lệnh làm kẹt giấy; tờ đã in là các file PNG trong `dist/printed/`. Xem [`services/core-services/print-worker/README.md`](../services/core-services/print-worker/README.md).

Muốn chạy thêm dịch vụ gửi ảnh với cloud giả: `MEDIA=fake ./scripts/dev-up.sh`, cũng cần PostgreSQL như trên. Muốn thử hai checklist của bảng nhân viên thì chạy cả ba: `PAYMENT=real PRINT=fake MEDIA=fake ./scripts/dev-up.sh`. Script in ra số PID của từng dịch vụ; tắt một dịch vụ bằng `kill <PID>` thì mục của nó trong checklist đỏ lên sau vài giây. Phần nào không chạy thì checklist ghi là chưa nối.

## Lệnh

```bash
cumulus-gateway serve -config <file>
cumulus-gateway keys add --config <file> --kind pos-ipad --name "iPad cửa"
cumulus-gateway keys add --config <file> --kind staff-pc --name "Máy nhân viên"
cumulus-gateway keys add --config <file> --kind booth --name "Booth 1"
cumulus-gateway keys list --config <file>
cumulus-gateway keys revoke --config <file> <device-id>
cumulus-gateway --version

fake-payment -listen 127.0.0.1:7001 -settings <file.json>
fake-booth -gateway http://127.0.0.1:8080 -prints 1 -pay cash   # cần CUMULUS_BOOTH_DEVICE_KEY
```

Khóa thiết bị dạng `ccd_…` (xem [`shared-contracts/api/gateway.md`](../shared-contracts/api/gateway.md)). Loại `booth` chỉ được gọi `/api/payment/booth/`, `/api/print/booth/` và `/api/media/booth/`; gọi staff hoặc POS bị 403.

## Booth giả (`fake-booth`)

Thay booth thật khi phát triển: tạo đơn mua thêm qua gateway với khóa booth.

| Cờ / biến | Ý nghĩa |
|---|---|
| `CUMULUS_GATEWAY_URL` hoặc `-gateway` | URL gốc gateway (không dấu `/` cuối) |
| `CUMULUS_BOOTH_DEVICE_KEY` hoặc `-key` | Khóa booth (không ghi khóa thật vào README) |
| `-prints N` | Số bản in thêm (0 nếu không đặt) |
| `-digital` | Thêm nâng cấp ảnh số và video |
| `-reshoot N` | Chụp thêm 1 hoặc 3 tấm; đi một mình trong đơn và cần `-session` |
| `-session ID` | `sessionId` mà `-redeem` trả về, phiên mà đơn thuộc về |
| `-pay cash` hoặc `qr` | Tiền mặt tại quầy hoặc quét mã tại booth |
| `-redeem 123456` | Đổi mã vé 6 số lấy phiên chụp, không đi cùng các cờ mua thêm |

In JSON đơn hoặc phiên chụp ra stdout; lỗi ra stderr.

## Cấu hình gateway

Sao chép [`config.example.json`](config.example.json). Trường quan trọng:

| Trường | Vai trò |
|---|---|
| `listen` | Địa chỉ bind gateway (mặc định kế hoạch `0.0.0.0:8080`) |
| `shopId` | Mã shop trên header gateway |
| `deviceFile` | Đường dẫn `devices.json` (mount ngoài image khi Docker) |
| `services.payment` / `print` / `media` | URL gốc các dịch vụ (cổng mặc định 7001, 7004 và 7003; 7002 là của dịch vụ thanh toán, nơi nhận tin từ ngân hàng) |
| `routes` | Tiền tố → upstream, tùy chọn `stripPrefix`; `maxBodyBytes` và `responseSec` thay giá trị chung cho route đó |
| `static.posDir` / `staffDir` | Thư mục trang build cho `/pos/` và `/staff/` |
| `deviceKinds.*.allowedPrefixes` | Mỗi loại được gọi gì; booth chỉ được phần `booth` của payment, print và media |
| `limits.*` | Giới hạn gọi và kích thước body (mục 8 kế hoạch) |
| `timeouts.*` | Giây kết nối, phản hồi, và health probe |
| `corsAllowedOrigins` | Origin trình duyệt thêm (rỗng tại shop) |

## Fake payment — cấu hình (dev)

File mẫu: [`devtools/fakepay/settings.json`](devtools/fakepay/settings.json). Truyền bản sao qua `-settings` khi chạy `fake-payment` (như `dev-up.sh`).

| Trường | Vai trò |
|---|---|
| `discrepancyThresholdVnd` | Ngưỡng \|chênh lệch\| (VND) để báo cáo quản lý vùng và chủ shop (mặc định **10.000**) |
| `reportRecipients` | Danh sách người nhận báo cáo (tên mẫu) |
| `addonAutoPaySeconds` | Giây chờ trước khi coi đơn mua thêm quét mã là đã trả |
| `boothDevices` | Map `device-id` → số booth (số booth từ khóa, không từ body) |
| `deviceNames` | Map `device-id` → tên iPad, checklist mở cửa chờ các iPad này |
| `checklists.opensAt`, `closesAt`, `closingMinutesBefore`, `newDayAt` | Giờ mở cửa, giờ đóng cửa, nhắc trước bao nhiêu phút, giờ bắt đầu ngày làm việc mới |
| `checklists.printers` | Tên các máy in có trong hai checklist |
| `checklists.silent` | Các mục không có câu trả lời, để thử mục đỏ, ví dụ `["internet", "bank"]` |

Ca làm việc, đơn mua thêm, báo cáo chênh lệch và hộp thư giả (outbox) do fake payment phục vụ trên upstream staff/booth.

Giá mua thêm: [`shared-contracts/data/addons.json`](../shared-contracts/data/addons.json).

## Giới hạn (mặc định trong `config.example.json`)

Theo thiết bị 20/s (burst 40); theo IP không khóa hợp lệ 5/s (burst 10); `reveal-pin` 10/phút; body 1 MiB (print 20 MiB, media 200 MiB); kết nối upstream 2s; phản hồi 10s (media 120s, không áp SSE). Body được chuyển đi từng phần, không giữ trong bộ nhớ.

## Lỗi

Lỗi JSON của gateway: [`shared-contracts/api/gateway.md`](../shared-contracts/api/gateway.md).

## Kế hoạch

Gateway: `docs/plans/04-cong-api.en.md`. Bảng nhân viên phần 2 (ca, mua thêm, booth giả): `docs/plans/06-bang-nhan-vien-phan-2.en.md`.

## Phiên bản

- Module Go 1.27 `github.com/betallsoph/cumulus-corner/api-gateway`
- Fake payment lắng nghe `127.0.0.1:7001` khi chạy local (không có trong image Docker)
- Log không bao giờ có khóa thiết bị, và chỉ có 4 ký tự đầu của mã lượt chụp dưới `/api/media/`
- `fake-booth` build cùng `build-dist.sh` vào `dist/fake-booth`

## Kiểm thử end-to-end

```bash
cd e2e && npm install && npm run e2e
DATABASE_URL=postgres://... npm run e2e:real   # với dịch vụ thanh toán thật
```

Playwright khởi động fake payment (kèm settings), gateway và khóa thiết bị; chạy luồng phần 1 (mua tiền mặt/chuyển khoản, reset, khóa thu hồi) và phần 2 (mở ca, booth giả tạo đơn mua thêm tiền mặt, thu tại quầy, đóng ca với chênh lệch báo cáo, banner đỏ, hai người nhận; khóa booth không gọi được route staff).