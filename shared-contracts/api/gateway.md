Bản tiếng Anh: [`gateway.en.md`](gateway.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

Phiên bản đề xuất, chờ quyết định khi triển khai gateway tại shop.

# Hợp đồng API: cumulus-gateway (trình duyệt và dịch vụ)

Trang mua vé và bảng nhân viên gọi một địa chỉ máy chủ shop. Chương trình gateway kiểm tra khóa thiết bị, định tuyến tới dịch vụ đúng, giới hạn tần suất gọi, thêm header tin cậy cho dịch vụ phía sau, và trả lỗi cùng dạng JSON như hợp đồng trang.

Payment thật và dịch vụ khác nằm sau gateway; trang chỉ biết base API (ví dụ `/api/payment/pos` và `/api/payment/staff`).

## Khóa thiết bị (đề xuất)

- **Định dạng**: `ccd_` rồi 32 byte ngẫu nhiên mã hóa base64url không đệm (43 ký tự sau tiền tố). Mẫu: `^ccd_[A-Za-z0-9_-]{43}$`.
- **Lưu trên máy**: gateway chỉ lưu SHA-256 của khóa trong `devices.json` (ngoài repo). Trình duyệt lưu khóa rõ trong `pos.deviceKey` hoặc `staff.deviceKey`.
- **Cấp khóa**: chạy `cumulus-gateway keys add` trên server; mở link in ra một lần trên máy đó (`/pos/?key=...` hoặc `/staff/?key=...`). Trang lưu khóa và xóa khỏi thanh địa chỉ ngay.
- **Header HTTP**: `Authorization: Device <key>` trên mọi gọi API khi có khóa.
- **Loại thiết bị và tiền tố API được phép**:

| Loại | Được gọi đường dẫn bắt đầu bằng |
|---|---|
| `pos-ipad` | `/api/payment/pos/` |
| `staff-pc` | `/api/payment/staff/`, `/api/print/staff/` |
| `booth` | `/api/payment/booth/`, `/api/print/booth/`, `/api/media/booth/` |

Gateway cắt bỏ `/api/payment`, `/api/print` hoặc `/api/media` rồi gửi phần còn lại tới dịch vụ đó. Hợp đồng của các dịch vụ phía sau: [`booth.md`](booth.md), [`print.md`](print.md), [`media.md`](media.md).

Thiết bị lạ, thiếu khóa, hoặc khóa bị thu hồi → lỗi gateway `unauthorized_device`. Thiết bị hợp lệ nhưng sai tiền tố → `forbidden_route`.

## Header gateway đặt (đề xuất)

Gateway **gỡ** khỏi request đến trước khi chuyển tiếp: `Authorization` (sau khi kiểm tra), và mọi `X-Device-Id`, `X-Device-Kind`, `X-Shop-Id`, `X-Request-Id` do caller gửi.

Gateway **thêm** cho dịch vụ upstream:

| Header | Giá trị |
|---|---|
| `X-Device-Id` | id thiết bị trong file devices |
| `X-Device-Kind` | loại thiết bị |
| `X-Shop-Id` | mã shop của thiết bị |
| `X-Request-Id` | id ngẫu nhiên mới cho request |
| `X-Forwarded-For` | địa chỉ client từ kết nối vào |

Mọi phản hồi gateway có `X-Request-Id` để đối chiếu log.

Dịch vụ upstream không được tin danh tính thiết bị từ trình duyệt; chỉ tin các header gateway trên.

## Giới hạn gọi (đề xuất; số cụ thể nằm trong file cấu hình gateway)

| Phạm vi | Ý định mặc định |
|---|---|
| Mỗi thiết bị đã biết | giới hạn lưu lượng API theo máy |
| Mỗi địa chỉ client không có khóa hợp lệ | làm chậm đoán khóa |
| Mỗi thiết bị trên `POST .../reveal-pin` | giới hạn chặt hơn chống dò PIN |
| Kích thước body request | từ chối body vượt cấu hình: 1 MB, riêng `/api/print/` là 20 MB và `/api/media/` là 200 MB |

Khi gọi quá nhanh: HTTP 429, mã `rate_limited`, và `Retry-After` (giây). Khi body quá lớn: HTTP 413, `request_too_large`.

Mỗi route có thể có giới hạn body riêng và thời gian chờ trả lời riêng (`/api/media/`: 120 giây, còn lại: 10 giây). Gateway chuyển body đi từng phần, không giữ cả tấm ảnh hay video trong bộ nhớ. Thời gian chờ trả lời chỉ tính từ lúc đã gửi hết body cho dịch vụ, nên gửi file chậm không bị coi là dịch vụ chậm.

## Lỗi do gateway tạo

Dạng khớp hợp đồng trang:

```json
{ "error": { "code": "<code>", "message": "<thông báo tiếng Anh>" } }
```

| HTTP | `code` | Khi nào |
|---|---|---|
| 401 | `unauthorized_device` | không có khóa, khóa lạ, hoặc khóa bị thu hồi |
| 403 | `forbidden_route` | thiết bị hợp lệ, route không được phép theo loại |
| 404 | `route_not_found` | không khớp route nào |
| 413 | `request_too_large` | body vượt giới hạn cấu hình |
| 429 | `rate_limited` | vượt giới hạn cấu hình |
| 502 | `upstream_unavailable` | không kết nối được upstream |
| 504 | `upstream_timeout` | upstream không trả lời kịp (không áp cho SSE live) |

Hợp đồng trang mô tả cách xử lý `unauthorized_device`; các mã gateway khác được coi là lỗi mạng.

## Health (đề xuất)

`GET /healthz` không cần khóa thiết bị. Luôn HTTP 200 (kể cả upstream down). JSON có phiên bản gateway và từng upstream cấu hình là `up` hoặc `down` (kiểm tra với timeout ngắn, mặc định 1 giây).

## CORS (đề xuất)

Khi gateway cũng phục vụ trang build sẵn, các trang đó không cần CORS. Các origin bổ sung được liệt kê trong file cấu hình (rỗng ở production; có thể thêm dev local). Preflight `OPTIONS` do gateway trả lời, không gọi upstream. Header request được phép gồm `Authorization` và `Content-Type`.

## Kênh live (SSE)

`GET .../events` dưới mọi route (payment và print đều có) được proxy không giới hạn thời gian phản hồi; ghi được flush ngay. Gateway không chèn ping; dịch vụ phía sau làm (xem hợp đồng pos, staff và print).

## Gateway ghi gì vào log (đề xuất)

Mỗi lượt gọi một dòng: phương thức, đường dẫn, mã trả lời, thời gian, id thiết bị, id request. Không bao giờ ghi khóa thiết bị. Dưới `/api/media/`, đường dẫn có mã lượt chụp, là thứ mở được ảnh của khách, nên chỉ ghi 4 ký tự đầu.
