Bản tiếng Anh: [`pos.en.md`](pos.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

Bản đề xuất, chờ chốt khi làm api-gateway và payment.

# Hợp đồng API giữa trang và máy chủ

Hợp đồng này là **đề xuất**, docx chưa có (13.2 ghi còn mở). Theo mục 12.2 docx, hợp đồng được đặt trong `shared-contracts` (agent làm ở giai đoạn 1 của tệp implement). Đường gọi thật đi qua api-gateway vào payment; trang chỉ biết một địa chỉ gốc.

Có thêm bản Swagger của cùng hợp đồng: `shared-contracts/api/pos.openapi.yaml` (PO bảo làm, giữ). Kiểu dữ liệu chỉ có một gốc là các tệp JSON Schema trong `shared-contracts/schemas/`; **đề xuất**: file OpenAPI dẫn tới các schema đó chứ không chép lại, và có bài kiểm giữ cho các đường gọi trong `pos.md` và trong file OpenAPI khớp nhau.

## 8.1 Chung

- Địa chỉ gốc lấy từ biến `VITE_POS_API` lúc dựng, ví dụ `/api/payment/pos`. Để trống thì trang chạy bằng dữ liệu giả.
- Mọi lời gọi gửi kèm `Authorization: Device <khóa>` nếu iPad đã có khóa. Khóa đọc từ bộ nhớ trình duyệt, khóa `pos.deviceKey`. Cách đưa khóa vào iPad làm khi làm gateway (mục 13); bây giờ chỉ chừa chỗ.
- Dữ liệu đi và về là JSON, giờ theo dạng ISO 8601 có múi giờ.
- Lỗi trả về dạng `{ "error": { "code": "...", "message": "..." } }`. Các mã trang phải xử lý:

| HTTP | `code` | Trang làm gì |
|---|---|---|
| 400 | `invalid_request` | Báo "Chưa tạo được mã thanh toán", cho thử lại |
| 401 | `unauthorized_device` | Màn phụ C, câu iPad chưa được cấp quyền |
| 404 | `order_not_found` | Khi khôi phục: xóa mã đơn, về màn chờ |
| 404 | `repeat_code_not_usable` | Mã vé cũ không được giảm: báo lý do ở màn nhập mã, về lại giá thường |
| 429 | `too_many_attempts` | iPad này nhập sai mã vé cũ 5 lần liền: báo chờ 5 phút. Mua vé giá thường vẫn được |
| 503 | `payment_offline` | Khi tạo đơn trả QR: chuyển sang trạng thái 4c |
| khác, hoặc lỗi mạng | | Tính là một lần lỗi mạng |

## 8.2 Kiểu dữ liệu

```ts
type Lang = "vi" | "en";
type Text = { vi: string; en: string };

interface Package {
  id: string;                 // "hoc-sinh", "cap-doi", "nhom-ban", "vip-dem", "thuong-luu"
  tier: number;               // 1..5, thứ tự hiện
  name: Text;
  priceVnd: number;           // số nguyên, đồng
  minutes: { total: number; shoot: number; select: number };
  poses: number | null;       // null = không giới hạn kiểu
  prints: { shape: "strip" | "large"; count: number };  // giấy in kèm gói: dải 2x6 hoặc tấm lớn 4x6, mấy tờ; trang vẽ hình theo số này
  outputs: Text;              // một dòng thành phẩm, hiện khi khách chọn gói
  digital: boolean;           // có bản số -> có màn Thông tin
  highlight: boolean;         // true = làm nổi (VIP Đêm)
  maxPeople: number | null;   // null = chưa chốt, trang dùng defaultMaxPeople
}

interface Catalog {
  repeatPercentOff: number;   // chụp thêm lượt nữa trong ngày thì giảm bao nhiêu phần trăm; 0 = không giảm
  packages: Package[];
}

interface RepeatOffer {
  percentOff: number;
  prices: Record<string, number>; // giá đã giảm của từng gói, theo id gói
}

interface PosStatus {
  queue: { groupsWaiting: number; estimatedMinutes: number } | null; // null = chưa tính được
  paymentOnline: boolean;     // false = ngân hàng gián đoạn, chỉ nhận tiền mặt
  serverTime: string;         // giờ của máy chủ, để đồng hồ trên iPad đếm cho đúng
}

type OrderStatus =
  | "awaiting_payment" | "awaiting_cash" | "paid" | "paid_late"
  | "duplicate" | "wrong_amount" | "expired" | "cancelled";

interface Order {
  id: string;                 // mã nội bộ, khó đoán
  code: string;               // mã đơn ngắn để khách đọc cho nhân viên, ví dụ "DL1-417"
  status: OrderStatus;
  method: "bank" | "cash";
  packageId: string;
  people: number;
  amountVnd: number;
  discountVnd?: number;       // số tiền đã trừ sẵn trong amountVnd
  lang: Lang;
  zaloPhone: string | null;   // dạng 84xxxxxxxxx
  createdAt: string;
  expiresAt: string;          // hết hạn giữ đơn để khớp tiền
  bank: {
    qrPayload: string;        // chuỗi VietQR, trang tự vẽ ra mã
    transferNote: string;     // nội dung chuyển khoản
    expiresAt: string;        // mã QR hết hạn lúc này
  } | null;
  ticket: {
    queueNumber: string;      // "A023"
    pin: string;              // 6 chữ số
    issuedAt: string;
    expiresAt: string;
  } | null;
}

interface CreateOrderRequest {
  packageId: string;
  people: number;
  zaloPhone: string | null;   // null khi bỏ qua hoặc gói không có bản số
  zaloConsent: boolean;       // true chỉ khi có số và khách đã tick
  lang: Lang;
  method: "bank" | "cash";
  repeatCode?: string;        // mã 6 số của vé đã chụp hôm nay, để được giảm
}

type Screen = "idle" | "package" | "info" | "payment" | "done" | "cash" | "counter" | "paused";

interface Heartbeat {
  screen: Screen;
  lang: Lang;
  orderId: string | null;
  build: string;              // bản dựng của trang, ví dụ "pos-0.1.0+abc1234"
  at: string;
}
```

## 8.3 Các đường gọi

| Gọi | Gửi | Trả về |
|---|---|---|
| `GET {API}/catalog` | | 200 `Catalog` |
| `GET {API}/status` | | 200 `PosStatus` |
| `POST {API}/repeat-offers` | `{ "code": "482913" }` | 200 `RepeatOffer`; 404 `repeat_code_not_usable`; 429 `too_many_attempts`, kèm `Retry-After` |
| `POST {API}/orders` | `CreateOrderRequest` | 201 `Order`. 503 `payment_offline` nếu `method = bank` mà ngân hàng gián đoạn. Có `repeatCode` thì còn có 404 và 429 như dòng trên |
| `GET {API}/orders/{id}` | | 200 `Order`; 404 `order_not_found` |
| `POST {API}/orders/{id}/cash` | | 200 `Order` (chuyển sang `awaiting_cash`; máy chủ vẫn khớp tiền chuyển khoản tới trễ nếu có) |
| `POST {API}/orders/{id}/renew` | | 200 `Order` với `bank` mới; đơn đã có vé thì trả đơn như cũ |
| `POST {API}/orders/{id}/leave` | | 204. Ghi nhận khách đã rời màn hình. Đơn vẫn giữ tới `expiresAt` để khớp tiền về trễ |
| `POST {API}/device/heartbeat` | `Heartbeat` | 204 |
| `GET {API}/events` | | Kênh báo liền tay, mục 8.4 |

## 8.4 Kênh báo liền tay

**Đề xuất**: dùng kiểu Server-Sent Events (máy chủ đẩy chữ xuống liên tục trên một kết nối HTTP), vì iPad chỉ cần nghe, còn gửi lên thì đã có các đường gọi thường. Trang đọc kênh bằng `fetch` (không dùng `EventSource`), vì `EventSource` không gửi kèm được `Authorization`.

```
event: order
data: {Order}

event: status
data: {PosStatus}

event: catalog
data: {}

event: reset
data: {"reason":"staff"}

: ping
```

- `order`: đơn của iPad này vừa đổi. Trang bỏ qua đơn không phải đơn đang làm.
- `status`: hàng chờ hoặc tình trạng ngân hàng vừa đổi.
- `catalog`: danh sách gói vừa đổi, trang tải lại khi về màn chờ.
- `reset`: nhân viên bấm "Đưa iPad về màn chờ".
- `: ping`: máy chủ gửi mỗi 15 giây để giữ kết nối.

## 8.5 Khi kênh báo liền tay bị đứt

- Tự nối lại, chờ lần lượt 1, 2, 5, 10 giây, sau đó cứ 10 giây thử một lần.
- Kênh im quá 35 giây (không cả ping) thì coi như đứt, nối lại.
- Trong lúc đứt: 20 giây hỏi `GET /status` một lần; đang có đơn chờ tiền thì 3 giây hỏi `GET /orders/{id}` một lần. Nhờ vậy tiền về vẫn đổi màn được, chỉ chậm hơn chút.

## 8.6 Giờ của máy chủ

Mỗi lần nhận `PosStatus`, trang tính độ lệch `serverTime - giờ iPad` và dùng nó cho mọi đồng hồ đếm ngược. Đồng hồ iPad lệch vài phút thì mã QR vẫn đếm đúng.