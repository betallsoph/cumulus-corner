Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

# Thanh toán (payment)

Dịch vụ giữ đơn mua vé, tiền về, vé, ca làm và đơn mua thêm của một tiệm. Mọi thứ nằm trong PostgreSQL nên tắt máy bật lại vẫn còn. Nó trả lời đúng ba hợp đồng `pos`, `staff`, `booth` trong `shared-contracts/api/`, y như máy chủ giả `api-gateway/devtools/fakepay/`.

Node.js 22.18 trở lên, chạy thẳng TypeScript, không cần dựng. Kế hoạch và lý do: `docs/plans/07-thanh-toan-that.md`.

## Chạy thử cả tiệm trên một máy

Cần Go, Node 22.18 trở lên, Docker Desktop hoặc OrbStack đang mở. Từ thư mục gốc của repo:

```bash
(cd web/customer-portal/pos && npm ci)
(cd web/staff-portal && npm ci)
PAYMENT=real ./api-gateway/scripts/dev-up.sh
```

Lệnh này bật PostgreSQL, dịch vụ thanh toán, cổng API, rồi in ra link hai trang và các lệnh thử: ngân hàng giả báo tiền về, buồng giả mua thêm, buồng giả nhập mã vé. Đã có PostgreSQL riêng thì đặt `DATABASE_URL`, khỏi cần Docker. Bỏ `PAYMENT=real` thì chạy bằng máy chủ giả như trước.

Muốn xóa sạch dữ liệu thử: `docker compose -f services/core-services/payment/compose.yaml down -v`.

## Ngân hàng giả

```bash
FAKE_BANK_SECRET=dev-only npm run fake-bank -- --amount 39000 --note "DL1-001 Cumulus"
```

| Muốn thử | Thêm vào lệnh |
|---|---|
| Sai số tiền | đổi `--amount` |
| Chuyển trùng | chạy lại lệnh lần nữa |
| Một tin báo gửi 3 lần | `--ref ABC --times 3` |
| Tin báo tới trễ | `--minutes-ago 20` |
| Tiền không rõ đơn | `--note "tien chup hinh"` |

`FAKE_BANK_SECRET` chỉ dùng lúc phát triển. Có biến này mà `NODE_ENV=production` thì dịch vụ không chịu chạy, vì ai biết khóa đó là in được vé miễn phí.

## Cài đặt

Biến môi trường ghi trong [`.env.example`](.env.example). Cài đặt của tiệm là một tệp JSON, đường dẫn để trong `PAYMENT_SETTINGS`, mẫu ở [`settings.example.json`](settings.example.json). Gõ sai tên mục là dịch vụ báo lỗi và không chạy.

| Mục | Để làm gì |
|---|---|
| `shop.orderCodePrefix` | Phần đầu của mã đơn, mỗi tiệm một cái, dài bằng nhau: `DL1` cho ra `DL1-417` |
| `bank` | Tài khoản nhận tiền in trong mã QR; `enabled: false` thì tiệm chỉ nhận tiền mặt |
| `times` | Mã QR 10 phút, giữ đơn 30 phút, mã vé 45 phút, giữ đơn mua thêm 30 phút |
| `codeGuard` | Sai 5 mã liền thì khóa buồng 5 phút |
| `boothDevices` | Id thiết bị của buồng là buồng số mấy |
| `deviceNames` | Tên iPad hiện trên bảng nhân viên. iPad không đặt tên thì tắt 10 phút là bảng bỏ ra |
| `backup.dir` | Thư mục chép bản dự phòng sau mỗi lần đóng ca, giữ `keepDays` ngày. Để `null` là không chép |

Số tài khoản trong mẫu là số giả. Trước khi mở tiệm phải đổi.

## Hai cổng mạng

- `PAYMENT_LISTEN` (7001): chỉ cổng API gọi vào. Dịch vụ tin các dòng `X-Device-Id`, `X-Device-Kind`, `X-Shop-Id` mà cổng API đóng dấu, nên không được mở cổng này ra ngoài.
- `PAYMENT_WEBHOOK_LISTEN` (7002): chỉ có `POST /webhooks/{nhà cung cấp}`. Đường hầm ra internet chỉ được trỏ vào cổng này.

## Mã nằm ở đâu

| Tệp | Lo việc gì |
|---|---|
| `src/orders.ts` | Đơn mua vé và các nút của nhân viên |
| `src/bank.ts` | Ghép tiền về với đơn; mục 4 của kế hoạch nằm ở đây |
| `src/tickets.ts` | Mã 6 số, đổi mã lấy phiên chụp, khóa buồng |
| `src/shifts.ts`, `src/addons.ts` | Ca làm, két, đơn mua thêm |
| `src/providers/` | Mỗi nhà cung cấp thanh toán một tệp: kiểm chữ ký, đọc tin báo |
| `src/http/` | Đường gọi, kiểm dữ liệu gửi lên, kênh liền tay |
| `migrations/` | Cấu trúc bảng, đánh số. Tệp đã chạy rồi thì không sửa, chỉ thêm tệp mới |

Nối một nhà cung cấp thật: thêm một tệp trong `src/providers/` theo `provider.ts`, rồi khai nó trong `src/app.ts`. Phần ghép tiền với đơn không phải đổi.

## Kiểm

```bash
TEST_DATABASE_URL=postgres://postgres:cumulus-dev@127.0.0.1:5433/postgres npm run check
```

Mỗi bài kiểm tự tạo một cơ sở dữ liệu tạm rồi xóa. Cần `pg_dump` bản 16 trở lên (đặt đường dẫn vào `PG_DUMP` nếu máy không tự thấy). `npm run test:fake` chạy cùng bài kiểm hợp đồng trên máy chủ giả, để hai bên không lệch nhau. Bài kiểm trọn luồng qua cổng API: `npm run e2e:real` trong `api-gateway/e2e`, cần `DATABASE_URL`.
