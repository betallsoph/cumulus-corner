Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

# Cumulus API gateway (phần 1)

Một cửa vào trên Mac shop cho trang mua vé iPad cửa và bảng nhân viên quầy. Gateway kiểm tra khóa thiết bị, định tuyến tới payment, phục vụ trang đã build, giới hạn tần suất gọi, proxy kênh SSE live, và có `/healthz`.

## Chạy thử trên máy dev

Cần: Go **1.27** (bản vá mới nhất), Node **22.12+**.

```bash
./scripts/dev-up.sh
```

Script build hai trang với `VITE_POS_API=/api/payment/pos` và `VITE_STAFF_API=/api/payment/staff`, build gateway và **fake payment** (chỉ dev), tạo một khóa `pos-ipad` và một `staff-pc`, chạy dịch vụ trên **127.0.0.1:8080**, in hai link. Mở link trang mua vé, mua tiền mặt, xác nhận trên bảng nhân viên.

Ctrl+C dừng fake payment và gateway.

## Lệnh

```bash
cumulus-gateway serve -config <file>
cumulus-gateway keys add --config <file> --kind pos-ipad --name "iPad cửa"
cumulus-gateway keys list --config <file>
cumulus-gateway keys revoke --config <file> <device-id>
cumulus-gateway --version
```

Khóa thiết bị dạng `ccd_…` (xem [`shared-contracts/api/gateway.md`](../shared-contracts/api/gateway.md)).

## Cấu hình

Sao chép [`config.example.json`](config.example.json). Trường quan trọng:

| Trường | Vai trò |
|---|---|
| `listen` | Địa chỉ bind gateway (mặc định kế hoạch `0.0.0.0:8080`) |
| `shopId` | Mã shop trên header gateway |
| `deviceFile` | Đường dẫn `devices.json` (mount ngoài image khi Docker) |
| `services.payment` | URL gốc payment upstream |
| `routes` | Tiền tố → upstream, tùy chọn `stripPrefix` |
| `static.posDir` / `staffDir` | Thư mục trang build cho `/pos/` và `/staff/` |
| `limits.*` | Giới hạn gọi và kích thước body (mục 8 kế hoạch) |
| `timeouts.*` | Giây kết nối, phản hồi, và health probe |
| `corsAllowedOrigins` | Origin trình duyệt thêm (rỗng tại shop) |

## Giới hạn (mặc định trong `config.example.json`)

Theo thiết bị 20/s (burst 40); theo IP không khóa hợp lệ 5/s (burst 10); `reveal-pin` 10/phút; body 1 MiB; kết nối upstream 2s; phản hồi 10s (không áp SSE).

## Lỗi

Lỗi JSON của gateway: [`shared-contracts/api/gateway.md`](../shared-contracts/api/gateway.md).

## Kế hoạch

Ngữ cảnh sản phẩm: `docs/plans/04-cong-api.en.md` (trên `main`; không có trên mọi nhánh).

## Phiên bản

- Module Go 1.27 `github.com/betallsoph/cumulus-corner/api-gateway`
- Fake payment lắng nghe `127.0.0.1:7001` khi chạy local (không có trong image Docker)

## Kiểm thử end-to-end

```bash
cd e2e && npm install && npm run e2e
```

Playwright khởi động fake payment và gateway, chạy mua tiền mặt và chuyển khoản qua hai trang, reset, và khóa bị thu hồi.