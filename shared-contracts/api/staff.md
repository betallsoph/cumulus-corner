Bản tiếng Anh: [`staff.en.md`](staff.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

Phiên bản đề xuất, chốt khi làm api-gateway và payment

# Hợp đồng API giữa bảng nhân viên và máy chủ

Hợp đồng này là **đề xuất**; đặt trong `shared-contracts` như hợp đồng trang mua vé. Lời gọi thật đi qua api-gateway tới payment; bảng chỉ biết một địa chỉ gốc.

OpenAPI: `shared-contracts/api/staff.openapi.yaml`. Kiểu dữ liệu: `shared-contracts/schemas/staff.schema.json`. Dùng lại `PosStatus`, `OrderStatus`, `Screen`, `ErrorBody` từ `pos.schema.json`, `Lang` từ `common.schema.json`, và `Catalog` từ `package.schema.json`.

## 8.1 Chung

- Địa chỉ gốc lấy từ biến `VITE_STAFF_API` lúc dựng, ví dụ `/api/payment/staff`. Để trống thì bảng chạy bằng dữ liệu giả.
- Mọi lời gọi gửi kèm `Authorization: Device <khóa>` nếu máy đã có khóa, đọc từ bộ nhớ trình duyệt, khóa `staff.deviceKey`. Cách đưa khóa vào máy làm khi làm gateway.
- JSON đi và về; giờ theo ISO 8601 có múi giờ; lỗi dạng `{ "error": { "code": "...", "message": "..." } }` giống trang mua vé.

| HTTP | `code` | Bảng làm gì |
|---|---|---|
| 400 | `invalid_request` | Báo lỗi trong hộp đang mở, không đóng hộp |
| 401 | `unauthorized_device` | Che cả bảng bằng dòng "Máy này chưa được cấp quyền. Báo quản lý." |
| 404 | `order_not_found` | Báo "Không tìm thấy đơn", tải lại danh sách |
| 409 | `invalid_state` | Đơn vừa đổi ở chỗ khác: báo "Đơn vừa thay đổi, xem lại rồi bấm lại", tải lại đơn đó |
| khác, hoặc lỗi mạng | | Báo "Chưa làm được, thử lại", không đổi gì trên bảng |

## 8.2 Kiểu dữ liệu

Dùng lại `Lang`, `Text`, `Package`, `Catalog`, `PosStatus`, `OrderStatus`, `Screen` của hợp đồng trang mua vé.

```ts
interface StaffStatus extends PosStatus {
  shop: { code: string; name: string };
}

interface Payment {
  amountVnd: number;
  at: string;
  ref: string;
}

type HistoryAction =
  | "created" | "payment" | "left" | "expired" | "ticket_issued"
  | "cash_confirmed" | "resolved" | "cancelled" | "pin_revealed"
  | "zalo_sent" | "zalo_failed";

interface HistoryEntry {
  at: string;
  action: HistoryAction;
  note: string | null;
  by: string | null;
}

interface StaffOrder {
  id: string;
  code: string;
  shopCode: string;
  source: "ipad" | "manual";
  deviceId: string | null;
  status: OrderStatus;
  method: "bank" | "cash";
  packageId: string;
  people: number;
  amountVnd: number;
  lang: Lang;
  zaloPhone: string | null;
  zalo: "none" | "queued" | "sent" | "failed";
  createdAt: string;
  expiresAt: string;
  payments: Payment[];
  ticket: { queueNumber: string; issuedAt: string; expiresAt: string } | null;
  needsAction: boolean;
  needsActionReason: "awaiting_cash" | "late_no_ticket" | "wrong_amount" | "duplicate" | null;
  history: HistoryEntry[];
}

interface Handover {
  orderId: string;
  code: string;
  queueNumber: string;
  pin: string;
  expiresAt: string;
}

interface DeviceStatus {
  id: string;
  name: string;
  online: boolean;
  lastSeenAt: string | null;
  screen: Screen | null;
  lang: Lang | null;
  orderId: string | null;
  orderCode: string | null;
  build: string | null;
  resetPending: boolean;
}

interface NoteRequest { note: string }
interface ManualTicketRequest { packageId: string; people: number; note: string | null }
```

Bảng không bao giờ nhận số Zalo đầy đủ: máy chủ che giữa sẵn.

## 8.3 Đường gọi

| Gọi | Gửi | Trả về |
|---|---|---|
| `GET {API}/status` | | 200 `StaffStatus` |
| `GET {API}/catalog` | | 200 `Catalog` |
| `GET {API}/orders?day=YYYY-MM-DD` | | 200 `{ orders: StaffOrder[] }` |
| `GET {API}/orders/{id}` | | 200 `StaffOrder`; 404 |
| `POST {API}/orders/{id}/confirm-cash` | | 200 `{ order, handover }`; 409 nếu không còn `awaiting_cash` |
| `POST {API}/orders/{id}/issue-ticket` | `NoteRequest` | 200 `{ order, handover }`; 409 nếu đơn không thuộc loại cấp vé được |
| `POST {API}/orders/{id}/resolve` | `NoteRequest` | 200 `StaffOrder`; 409 nếu không có gì để xử lý |
| `POST {API}/orders/{id}/cancel` | `NoteRequest` | 200 `StaffOrder`; 409 nếu đơn đã có vé |
| `POST {API}/orders/{id}/reveal-pin` | | 200 `Handover`; 409 nếu chưa có vé |
| `POST {API}/tickets` | `ManualTicketRequest` | 201 `{ order, handover }` |
| `GET {API}/devices` | | 200 `{ devices: DeviceStatus[] }` |
| `POST {API}/devices/{id}/reset` | | 204; máy chủ gửi `reset` xuống iPad đó |
| `GET {API}/events` | | Kênh liền tay, mục 8.4 |

## 8.4 Kênh liền tay

Server-Sent Events, đọc bằng `fetch` để gửi được khóa thiết bị:

```
event: order
data: {StaffOrder}

event: device
data: {DeviceStatus}

event: status
data: {StaffStatus}

event: catalog
data: {}

: ping
```

- Máy chủ gửi `: ping` mỗi 15 giây.
- Khi kênh rớt: kết nối lại sau 1, 2, 5, 10 giây, rồi mỗi 10 giây; im lặng hơn 35 giây coi như rớt. Lúc rớt: gọi `GET /orders`, `GET /devices`, `GET /status` mỗi 5 giây.