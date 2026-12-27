Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

# Thanh toán (payment)

Dịch vụ giữ đơn mua vé, tiền về, vé, ca làm và đơn mua thêm của một tiệm. Mọi thứ nằm trong PostgreSQL nên tắt máy bật lại vẫn còn. Nó trả lời đúng ba hợp đồng `pos`, `staff`, `booth` trong `shared-contracts/api/`, y như máy chủ giả `api-gateway/devtools/fakepay/`.

Node.js 22.18 trở lên, chạy thẳng TypeScript, không cần dựng. Kế hoạch và lý do: `docs/plans/07-thanh-toan-that.md`; phần payOS và SePay: `docs/plans/11-noi-payos-sepay.md`; hai checklist: `docs/plans/16-checklist-mo-dong-cua.md`.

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
| `shop.orderCodePrefix` | Phần đầu của mã đơn, mỗi tiệm một cái, dài bằng nhau, tối đa 3 ký tự nếu dùng payOS: `DL1` cho ra `DL1-417` |
| `bank` | Tài khoản SePay canh và in trong mã QR của SePay; thử bên nào trước (`order`); đợi mỗi bên bao lâu. `enabled: false` thì tiệm chỉ nhận tiền mặt |
| `times` | Mã QR 10 phút, giữ đơn 30 phút, mã vé 45 phút, mã QR của đơn mua thêm 30 phút |
| `codeGuard` | Sai 5 mã liền thì khóa buồng 5 phút. iPad mua vé hoặc máy quầy nhập sai mã vé cũ 5 lần cũng khóa ô giảm giá 5 phút |
| `boothDevices` | Id thiết bị của buồng là buồng số mấy |
| `deviceNames` | Tên iPad hiện trên bảng nhân viên. iPad không đặt tên thì tắt 10 phút là bảng bỏ ra |
| `checklists` | Giờ mở cửa, giờ đóng cửa, nhắc trước mấy phút; ổ đĩa còn trống ít nhất bao nhiêu GB; mỗi mục chờ trả lời bao lâu (`timeoutSeconds`). Ngày mới bắt đầu lúc `newDayAt`, để đóng cửa sau nửa đêm vẫn tính là tối hôm trước |
| `services` | Địa chỉ của `print-worker` và `cloud-uploader` ngay trên máy chủ, để checklist hỏi. Tiệm không có phần nào thì để `null` |
| `backup.dir` | Thư mục chép bản dự phòng sau mỗi lần đóng ca, giữ `keepDays` ngày. Để `null` là không chép |

Số tài khoản trong mẫu là số giả. Trước khi mở tiệm phải đổi.

## payOS và SePay

Bỏ khóa vào biến môi trường là bên đó chạy, không có khóa thì bên đó đứng ngoài. Không bên nào có khóa thì tiệm chỉ nhận tiền mặt.

| Bên | Biến môi trường | Địa chỉ nhận tin báo |
|---|---|---|
| payOS (chính) | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | `POST /webhooks/payos` |
| SePay (dự phòng) | `SEPAY_WEBHOOK_SECRET`, `SEPAY_API_TOKEN` | `POST /webhooks/sepay`, chọn kiểu chứng thực HMAC-SHA256 |

payOS không tạo được mã QR thì đơn đó tự dùng mã của SePay. Hai bên báo cùng một khoản thì chỉ tính một lần. Lâu không thấy báo thì dịch vụ tự hỏi lại. Có khóa thật thì không được đặt `FAKE_BANK_SECRET`.

Vé bán tay trên bảng nhân viên đi cùng đường đó: `POST /tickets` với `"method": "bank"` tạo đơn có mã QR, không cần ca đang mở, rồi luật tiền về tự cấp vé. Không có `method` thì là vé tiền mặt, phải có ca đang mở.

Phần này mới chạy với bản giả, chưa thử tài khoản thật.

## Hai cổng mạng

- `PAYMENT_LISTEN` (7001): chỉ cổng API gọi vào. Dịch vụ tin các dòng `X-Device-Id`, `X-Device-Kind`, `X-Shop-Id` mà cổng API đóng dấu, nên không được mở cổng này ra ngoài.
- `PAYMENT_WEBHOOK_LISTEN` (7002): chỉ có `POST /webhooks/{nhà cung cấp}`. Đường hầm ra internet chỉ được trỏ vào cổng này.

## Mã nằm ở đâu

| Tệp | Lo việc gì |
|---|---|
| `src/orders.ts` | Đơn mua vé và các nút của nhân viên |
| `src/bank.ts` | Ghép tiền về với đơn; mục 4 của kế hoạch 07 và mục 6 của kế hoạch 11 nằm ở đây |
| `src/qr.ts` | Xin mã QR, bên này hỏng thì qua bên kia |
| `src/ask.ts` | Tự hỏi lại khi lâu không thấy báo tiền |
| `src/tickets.ts` | Mã 6 số, đổi mã lấy phiên chụp, khóa buồng |
| `src/shifts.ts`, `src/addons.ts` | Ca làm, két, đơn mua thêm |
| `src/checks.ts` | Checklist mở cửa và đóng cửa: những gì máy tự kiểm |
| `src/checklists.ts` | Checklist mở cửa và đóng cửa: tick, bỏ qua, làm xong, làm lại |
| `src/alerts.ts` | Báo quản lý khu vực: két lệch, mục checklist bị bỏ qua |
| `src/providers/` | Mỗi nhà cung cấp thanh toán một tệp: tạo mã QR, kiểm chữ ký, đọc tin báo, hỏi lại |
| `src/http/` | Đường gọi, kiểm dữ liệu gửi lên, kênh liền tay |
| `migrations/` | Cấu trúc bảng, đánh số. Tệp đã chạy rồi thì không sửa, chỉ thêm tệp mới |

Nối thêm một nhà cung cấp: thêm một tệp trong `src/providers/` theo `provider.ts`, rồi khai nó trong `src/providers/from-env.ts`. Phần ghép tiền với đơn không phải đổi.

## Kiểm

```bash
TEST_DATABASE_URL=postgres://postgres:cumulus-dev@127.0.0.1:5433/postgres npm run check
```

Mỗi bài kiểm tự tạo một cơ sở dữ liệu tạm rồi xóa. Cần `pg_dump` bản 16 trở lên (đặt đường dẫn vào `PG_DUMP` nếu máy không tự thấy). `npm run test:fake` chạy cùng bài kiểm hợp đồng trên máy chủ giả, để hai bên không lệch nhau. Bài kiểm trọn luồng qua cổng API: `npm run e2e:real` trong `api-gateway/e2e`, cần `DATABASE_URL`.
