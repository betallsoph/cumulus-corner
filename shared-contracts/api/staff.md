Bản tiếng Anh: [`staff.en.md`](staff.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

Phiên bản đề xuất, chốt khi làm api-gateway và payment

# Hợp đồng API giữa bảng nhân viên và máy chủ

Hợp đồng này là **đề xuất**; đặt trong `shared-contracts` như hợp đồng trang mua vé. Lời gọi thật đi qua api-gateway tới payment; bảng chỉ biết một địa chỉ gốc.

OpenAPI: `shared-contracts/api/staff.openapi.yaml`. Kiểu dữ liệu: `shared-contracts/schemas/staff.schema.json`. Dùng lại `PosStatus`, `OrderStatus`, `Screen`, `Bank`, `RepeatOffer`, `ErrorBody` từ `pos.schema.json`, `Lang` từ `common.schema.json`, và `Catalog` từ `package.schema.json`.

## 8.1 Chung

- Địa chỉ gốc lấy từ biến `VITE_STAFF_API` lúc dựng, ví dụ `/api/payment/staff`. Để trống thì bảng chạy bằng dữ liệu giả.
- Mọi lời gọi gửi kèm `Authorization: Device <khóa>` nếu máy đã có khóa, đọc từ bộ nhớ trình duyệt, khóa `staff.deviceKey`. Cách đưa khóa vào máy làm khi làm gateway.
- JSON đi và về; giờ theo ISO 8601 có múi giờ; lỗi dạng `{ "error": { "code": "...", "message": "..." } }` giống trang mua vé.

| HTTP | `code` | Bảng làm gì |
|---|---|---|
| 400 | `invalid_request` | Báo lỗi trong hộp đang mở, không đóng hộp |
| 401 | `unauthorized_device` | Che cả bảng bằng dòng "Máy này chưa được cấp quyền. Báo quản lý." |
| 404 | `order_not_found` | Báo "Không tìm thấy đơn", tải lại danh sách |
| 404 | `payment_not_found` | Khoản tiền không còn trong danh sách, tải lại |
| 404 | `repeat_code_not_usable` | Mã vé cũ không được giảm: báo lý do dưới ô nhập mã, giữ giá thường |
| 404 | `checklist_item_not_found` | Mục này không còn trong checklist (ví dụ máy in vừa được tháo ra): tải lại checklist |
| 409 | `checklist_not_ready` | Còn mục chưa xanh nên chưa xong được: tải lại checklist |
| 409 | `invalid_state` | Đơn vừa đổi ở chỗ khác: báo "Đơn vừa thay đổi, xem lại rồi bấm lại", tải lại đơn đó |
| 409 | `shift_already_open` | Báo lỗi trong hộp mở ca, không đóng hộp |
| 409 | `already_printed` | Lượt đó đã in hoặc đang chờ in: báo trong hộp mở lại mã vé, không đóng hộp |
| 409 | `discount_taken` | Mã vé cũ đã đổi lấy một vé giảm giá: báo trong hộp mở lại mã vé |
| 409 | `no_open_shift` | Báo "Mở ca trước khi thu tiền mặt"; không gọi máy chủ cho thu tiền cho đến khi có ca mở |
| 429 | `too_many_attempts` | Nhập sai mã vé cũ nhiều lần quá: báo chờ 5 phút hoặc bán giá thường |
| 503 | `print_offline` | Không hỏi được lượt đó đã in chưa: báo trong hộp mở lại mã vé, thử lại sau |
| 503 | `payment_offline` | Lúc này không tạo được mã QR: báo bán bằng tiền mặt, không đóng hộp |
| khác, hoặc lỗi mạng | | Báo "Chưa làm được, thử lại", không đổi gì trên bảng |

## 8.2 Kiểu dữ liệu

Dùng lại `Lang`, `Text`, `Package`, `Catalog`, `PosStatus`, `OrderStatus`, `Screen`, `Bank`, `RepeatOffer` của hợp đồng trang mua vé.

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
  | "ticket_reopened"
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
  discountVnd?: number;       // đã trừ sẵn trong amountVnd
  lang: Lang;
  zaloPhone: string | null;
  zalo: "none" | "queued" | "sent" | "failed";
  createdAt: string;
  expiresAt: string;
  bank?: Bank | null;         // chỉ có ở đơn bán tay bằng chuyển khoản đang chờ tiền
  payments: Payment[];
  ticket: {
    queueNumber: string;
    issuedAt: string;
    expiresAt: string;
    usedAt?: string | null;
    usedByBooth?: number | null;
  } | null;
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
interface ManualTicketRequest {
  packageId: string;
  people: number;
  note: string | null;
  method?: "cash" | "bank";   // thiếu = tiền mặt
  repeatCode?: string;        // mã 6 số của vé đã chụp hôm nay, để được giảm
}
interface ManualTicketResponse {
  order: StaffOrder;
  handover: Handover | null;  // null khi chuyển khoản: tiền chưa về thì chưa có vé
}

type ShiftStatus = "open" | "closed";
interface Shift {
  id: string;
  shopCode: string;
  staffName: string;
  openedAt: string;
  openingAmountVnd: number;
  closedAt: string | null;
  countedAmountVnd: number | null;
  note: string | null;
  status: ShiftStatus;
  cashCollectedVnd: number;
  expectedAmountVnd: number | null;
  differenceVnd: number | null;
}
interface ShiftState {
  shift: Shift | null;
  lastClosed: Shift | null;
  entries: CashEntry[];
  cashCollectedVnd: number;
}
interface OpenShiftRequest { staffName: string; openingAmountVnd: number }
interface CloseShiftRequest { countedAmountVnd: number; note: string | null }

type CashEntrySource = "ticket_order" | "manual_ticket" | "addon";
interface CashEntry {
  at: string;
  amountVnd: number;
  source: CashEntrySource;
  referenceId: string;
}
type DifferenceLevel = "match" | "small" | "alert";
interface ShiftCloseResult {
  shift: Shift;
  expectedAmountVnd: number;
  countedAmountVnd: number;
  differenceVnd: number;
  level: DifferenceLevel;
  entries: CashEntry[];
  alert: DiscrepancyAlert | null;
}

type DiscrepancyType = "close" | "handover";
interface DiscrepancyAlert {
  id: string;
  shiftId: string;
  shopCode: string;
  type: DiscrepancyType;
  expectedAmountVnd: number;
  countedAmountVnd: number;
  differenceVnd: number;
  note: string | null;
  recipients: string[];
  createdAt: string;
}

type AddonOrderStatus = "awaiting_cash" | "awaiting_payment" | "paid" | "cancelled";
type AddonPrintState = "none" | "waiting_to_print";
interface AddonLineItem {
  id: "extra_print" | "digital_upgrade" | "reshoot_1" | "reshoot_3";
  quantity: number;
  amountVnd: number;
}
interface AddonOrder {
  id: string;
  boothNumber: number;
  items: AddonLineItem[];
  totalVnd: number;
  paymentMethod: "cash" | "qr";
  status: AddonOrderStatus;
  cancelReason: string | null;
  printState: AddonPrintState;
  digitalUnlocked: boolean;
  createdAt: string;
  paidAt: string | null;
  code?: string;
  bank?: Bank | null;
  sessionId?: string | null;
}
interface CancelAddonRequest { reason: string }

type UnmatchedReason = "no_order" | "addon_wrong_amount" | "addon_not_waiting";
interface UnmatchedPayment {
  id: string;
  provider: string;
  ref: string;
  amountVnd: number;
  note: string;
  at: string;
  reason: UnmatchedReason;
  suggestedCode: string | null;
  resolvedAt: string | null;
  resolveNote: string | null;
  resolvedCode: string | null;
}
interface ResolvePaymentRequest { note: string; orderCode: string | null }

interface BoothLock { boothNumber: number; lockedUntil: string }

type ChecklistKind = "opening" | "closing";
type ChecklistCheck =
  | "database" | "disk" | "internet" | "cloud" | "bank" | "photos_sent"
  | "printer" | "ipad" | "drawer_open" | "test_print" | "test_shot"
  | "ticket_sales" | "booth_empty" | "orders_waiting" | "prints_waiting"
  | "drawer_closed" | "clean_booth" | "switch_off";
type ChecklistItemState = "ok" | "waiting" | "problem" | "todo" | "off" | "skipped";
type ChecklistReason =
  | "no_answer" | "not_connected" | "never_used" | "low_disk"
  | "photos_waiting" | "photos_failed" | "booth_sending"
  | "printer_offline" | "printer_stopped" | "paper_low" | "ipad_offline"
  | "shift_not_open" | "shift_left_open" | "shift_not_counted" | "shift_still_open"
  | "customer_buying" | "customer_in_booth" | "orders_waiting" | "prints_waiting" | "print_stuck";
type ChecklistSkipReason = "tomorrow" | "cash_only" | "send_later" | "out_of_use";
interface ChecklistMark { at: string; staffName: string | null; note: string | null }
interface ChecklistItem {
  key: string;
  check: ChecklistCheck;
  subject: string | null;
  by: "machine" | "person";
  state: ChecklistItemState;
  reason: ChecklistReason | null;
  count: number | null;
  at: string | null;
  skip: ChecklistSkipReason | null;
  mark: ChecklistMark | null;
}
interface Checklist {
  kind: ChecklistKind;
  day: string;
  checkedAt: string;
  items: ChecklistItem[];
  ready: boolean;
  finishedAt: string | null;
  finishedBy: string | null;
}
interface ChecklistDone { finishedAt: string | null; finishedBy: string | null }
interface ChecklistsToday {
  day: string;
  opensAt: string;
  closingDueAt: string;
  closesAt: string;
  opening: ChecklistDone;
  closing: ChecklistDone;
}
interface ChecklistTickRequest { key: string; done: boolean }
interface ChecklistSkipRequest { key: string; staffName: string; note: string | null }
interface ChecklistFinishRequest { staffName: string }
interface ChecklistSkipAlert {
  id: string;
  shopCode: string;
  type: "checklist_skip";
  checklist: ChecklistKind;
  check: ChecklistCheck;
  subject: string | null;
  reason: ChecklistSkipReason;
  staffName: string;
  note: string | null;
  recipients: string[];
  createdAt: string;
}
type StaffAlert = DiscrepancyAlert | ChecklistSkipAlert;
```

Bảng giá add-on và số in thêm tối đa mỗi đơn: `shared-contracts/data/addons.json`.

Bảng không bao giờ nhận số Zalo đầy đủ: máy chủ che giữa sẵn.

- `StaffOrder.discountVnd`: khách chụp lượt nữa trong ngày nên được giảm chừng này; `amountVnd` là số phải thu, đã trừ rồi.
- `StaffOrder.bank`: thứ khách quét tại quầy. Chỉ có khi `source = manual`, `method = bank` và đơn đang `awaiting_payment`; còn lại là `null` hoặc không có, vì mã QR của đơn iPad nằm trên iPad. Nó đi kèm mọi danh sách và mọi tin `order`, nên tải lại trang vẫn mở lại được mã QR.
- `ticket.usedAt` và `usedByBooth`: lúc nào, buồng nào đã nhận mã vé. Có rồi thì bảng không còn nút hiện mã.
- `AddonOrder`: khách chọn món và coi giá trong buồng, rồi ra quầy trả tiền. Đơn mới tới là `awaiting_cash`. Nhân viên thu tiền mặt, hoặc hiện mã QR cho khách quét: lúc đó đơn là `awaiting_payment`, `paymentMethod` là `qr` và `bank` có thứ để quét. Mã QR hết hạn thì đơn tự về `awaiting_cash`, không mất. Tiền tới trễ mà đơn chưa ai trả thì vẫn vô đúng đơn đó.
- `AddonOrder.code`: mã đơn, cũng là nội dung chuyển khoản.
- `AddonOrder.sessionId`: phiên chụp mà đơn thuộc về, có khi buồng gửi kèm. Món `reshoot_1` và `reshoot_3` là chụp thêm 1 hoặc 3 tấm (xem `booth.md`).
- `UnmatchedPayment`: tiền đã về mà không vào được đơn nào. `no_order` là nội dung chuyển khoản không có mã đơn (hoặc có từ hai mã khác nhau); `addon_wrong_amount` là đúng mã đơn mua thêm nhưng sai số tiền; `addon_not_waiting` là đơn mua thêm đó đã trả hoặc đã hủy.
- `BoothLock`: buồng tạm không nhận mã vé vì khách nhập sai nhiều lần liền.

## 8.3 Đường gọi

| Gọi | Gửi | Trả về |
|---|---|---|
| `GET {API}/status` | | 200 `StaffStatus` |
| `GET {API}/catalog` | | 200 `Catalog` |
| `GET {API}/orders?day=YYYY-MM-DD` | | 200 `{ orders: StaffOrder[] }` |
| `GET {API}/orders/{id}` | | 200 `StaffOrder`; 404 |
| `POST {API}/orders/{id}/confirm-cash` | | 200 `{ order, handover }`; 409 `invalid_state` nếu không còn `awaiting_cash`; 409 `no_open_shift` |
| `POST {API}/orders/{id}/issue-ticket` | `NoteRequest` | 200 `{ order, handover }`; 409 nếu đơn không thuộc loại cấp vé được |
| `POST {API}/orders/{id}/resolve` | `NoteRequest` | 200 `StaffOrder`; 409 nếu không có gì để xử lý |
| `POST {API}/orders/{id}/cancel` | `NoteRequest` | 200 `StaffOrder`; 409 nếu đơn đã có vé |
| `POST {API}/orders/{id}/reveal-pin` | | 200 `Handover`; 409 nếu chưa có vé, hoặc mã đã hết hạn hay đã dùng |
| `POST {API}/orders/{id}/reopen-ticket` | `NoteRequest` | 200 `{ order, handover }`; 409 `invalid_state` nếu hôm nay chưa ai dùng mã của đơn này; 409 `already_printed`, `discount_taken`, `no_open_shift`; 503 `print_offline` |
| `POST {API}/repeat-offers` | `{ "code": "482913" }` | 200 `RepeatOffer`; 404 `repeat_code_not_usable`; 429 `too_many_attempts`, kèm `Retry-After` |
| `POST {API}/tickets` | `ManualTicketRequest` | 201 `ManualTicketResponse`. Tiền mặt: 409 `no_open_shift`. Chuyển khoản: 503 `payment_offline`. Có `repeatCode` thì còn có 404 và 429 như dòng trên |
| `GET {API}/shift` | | 200 `ShiftState` |
| `POST {API}/shift/open` | `OpenShiftRequest` | 201 `Shift`; 409 `shift_already_open` |
| `POST {API}/shift/close` | `CloseShiftRequest` | 200 `ShiftCloseResult`; 409 `no_open_shift` |
| `GET {API}/shifts?day=YYYY-MM-DD` | | 200 `{ shifts: Shift[] }` |
| `GET {API}/alerts?day=YYYY-MM-DD` | | 200 `{ alerts: StaffAlert[] }` |
| `GET {API}/addons?day=YYYY-MM-DD` | | 200 `{ orders: AddonOrder[] }` |
| `POST {API}/addons/{id}/confirm-cash` | | 200 `AddonOrder`; 409 `invalid_state` nếu đơn đã trả hoặc đã hủy; 409 `no_open_shift`. Đang hiện mã QR thì vẫn thu tiền mặt được |
| `POST {API}/addons/{id}/show-qr` | | 200 `AddonOrder` kèm `bank`; mã cũ còn hạn thì trả lại đúng mã đó. 404 `order_not_found`; 409 `invalid_state` nếu đơn đã trả hoặc đã hủy; 503 `payment_offline`. Không cần mở ca |
| `POST {API}/addons/{id}/cancel` | `CancelAddonRequest` | 200 `AddonOrder`; 409 `invalid_state` nếu đơn đã trả hoặc đã hủy |
| `GET {API}/unmatched-payments?day=YYYY-MM-DD` | | 200 `{ payments: UnmatchedPayment[] }` |
| `POST {API}/unmatched-payments/{id}/resolve` | `ResolvePaymentRequest` | 200 `UnmatchedPayment`; 404 `payment_not_found`, 404 `order_not_found`; 409 `invalid_state` nếu đã xử lý rồi hoặc đơn mua thêm không nhận được khoản này |
| `GET {API}/devices` | | 200 `{ devices: DeviceStatus[] }` |
| `POST {API}/devices/{id}/reset` | | 204; máy chủ gửi `reset` xuống iPad đó |
| `GET {API}/checklists` | | 200 `ChecklistsToday` |
| `GET {API}/checklists/{kind}` | | 200 `Checklist`; `kind` là `opening` hoặc `closing` |
| `POST {API}/checklists/{kind}/tick` | `ChecklistTickRequest` | 200 `Checklist`; 404 `checklist_item_not_found`; 409 `invalid_state` |
| `POST {API}/checklists/{kind}/skip` | `ChecklistSkipRequest` | 200 `Checklist`; 404 `checklist_item_not_found`; 409 `invalid_state` nếu mục đó không được bỏ qua |
| `POST {API}/checklists/{kind}/finish` | `ChecklistFinishRequest` | 200 `Checklist`; 409 `checklist_not_ready`; 409 `invalid_state` nếu đã xong rồi |
| `POST {API}/checklists/{kind}/restart` | | 200 `Checklist` mới tinh; 409 `invalid_state` nếu lần này chưa xong |
| `GET {API}/events` | | Kênh liền tay, mục 8.4 |

- Danh sách của hôm nay (`/orders`, `/unmatched-payments`) có kèm cả mục cũ còn chờ nhân viên xử lý, để qua nửa đêm không bị sót.
- Bán tay: tiền mặt đã nằm trong két nên có vé ngay, và phải có ca đang mở. Chuyển khoản không đụng tới két nên không cần ca: đơn chờ tiền (`awaiting_payment`) với cùng kiểu mã chuyển khoản, mã QR và giờ giữ như đơn iPad, rồi luật tiền về bình thường tự cấp vé. Tin `order` lúc đó có vé, và `reveal-pin` cho mã để đưa khách.
- **Mở lại mã vé** (đề xuất, chờ PO chốt): dành cho lúc máy buồng hư mà khách nhập mã rồi, chưa có tấm nào in ra. Khách nhận mã 6 số mới, giữ nguyên số thứ tự, có đủ 45 phút như vé mới. Mã cũ không mở được buồng nữa, lượt chụp cũ không mua thêm được nữa.
- Mở lại mã vé cần có ca đang mở: `history` ghi `by` là tên người đang giữ ca, `note` là lý do. Chỉ mở được mã dùng trong ngày. Lệnh in còn đang chờ cũng tính là đã in; hủy lệnh in đó rồi mới mở lại được.
- `resolve` khoản tiền: có `orderCode` thì tiền gắn vào đơn đó, rồi theo đúng luật như tiền về bình thường (đủ tiền thì cấp vé, kể cả khi đơn đã hết giờ giữ; sai số, trùng, đơn đã hủy hay đơn của ngày khác đã hết giờ giữ thì vào cột "Cần xử lý"). Gõ mỗi con số cũng được, ví dụ `417` là `DL1-417`. `orderCode` là `null` thì chỉ ghi lại ghi chú, ví dụ đã trả lại tiền.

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

event: shift
data: {ShiftState}

event: addon
data: {AddonOrder}

event: alert
data: {StaffAlert}

event: unmatched_payment
data: {UnmatchedPayment}

event: booth_lock
data: {BoothLock}

event: checklists
data: {ChecklistsToday}

: ping
```

- Máy chủ gửi `: ping` mỗi 15 giây.
- `booth_lock` gửi lúc buồng vừa bị khóa, và gửi lại khi bảng mới kết nối nếu buồng còn khóa. Hết `lockedUntil` thì bảng tự ẩn, không có tin mở khóa.
- `checklists` gửi khi bảng vừa kết nối, và mỗi khi có người tick, bỏ qua, làm xong hay làm lại một checklist, để bảng thứ hai của tiệm thấy theo.
- Khi kênh rớt: kết nối lại sau 1, 2, 5, 10 giây, rồi mỗi 10 giây; im lặng hơn 35 giây coi như rớt. Lúc rớt: gọi `GET /orders`, `GET /devices`, `GET /status` mỗi 5 giây.

## 8.5 Checklist mở cửa và đóng cửa

Sáng làm checklist `opening`, trước giờ đóng cửa một chút làm checklist `closing`. Máy tự kiểm được gì thì tự kiểm (`by: "machine"`), nhân viên chỉ tick việc máy không thấy (`by: "person"`). Checklist ghi lại và nhắc; chưa khóa trang bán vé.

- **Danh sách theo đúng đồ của tiệm.** Mỗi máy in của `print-worker`, mỗi iPad có tên trong thiết lập, mỗi buồng trong thiết lập là một mục riêng. `key` là tên mục, hoặc tên mục kèm mã máy, ví dụ `printer:may-1`, `clean_booth:1`; bảng gửi lại nguyên `key` khi tick. `subject` là tên máy in, tên iPad hoặc số buồng.
- **Mỗi lần gọi là một lần kiểm mới.** Các mục được kiểm cùng lúc, mỗi mục chờ nhiều nhất vài giây (đặt trong thiết lập, 3 giây). Dịch vụ nào không trả lời thì mục của nó là `problem` với `reason: "no_answer"`, còn các mục khác vẫn có kết quả. Lời gọi không bao giờ hỏng chỉ vì một dịch vụ đang tắt, kể cả database.

| `state` | Nghĩa là | Có chặn `ready` không |
|---|---|---|
| `ok` | Máy thấy ổn, hoặc nhân viên đã tick | không |
| `waiting` | Chờ thêm là tự xong, ví dụ khách còn trong buồng | có |
| `problem` | Phải có người làm gì đó | có |
| `todo` | Việc của nhân viên, chưa tick | có |
| `off` | Tiệm chưa nối phần này nên không có gì để kiểm. Không phải xanh | không |
| `skipped` | Nhân viên cho qua, có tên người bấm trong `mark` | không |

| `check` | Checklist | Kiểm gì |
|---|---|---|
| `database` | mở | Database trả lời |
| `disk` | mở | `count` là số GB còn trống; dưới mức trong thiết lập thì `low_disk` |
| `internet` | mở | Một địa chỉ ngoài internet trả lời |
| `cloud` | mở | Cloud trả lời dịch vụ đẩy ảnh; `at` là lần cuối cloud trả lời |
| `bank` | mở | Cổng thanh toán trả lời; `at` là lần cuối liên lạc được. Chưa có khóa thì `off` với `not_connected`; có khóa mà chưa dùng lần nào thì `off` với `never_used` |
| `photos_sent` | mở, đóng | Sáng: ảnh của hôm qua lên cloud hết. Tối: ảnh hôm nay lên cloud hết và không buồng nào đang gửi dở. `count` là số lượt còn lại |
| `printer` | mở | Mỗi máy in: có kết nối, không kẹt, còn giấy. `count` là số tờ còn lại |
| `ipad` | mở | Mỗi iPad ở cửa: đang có kết nối |
| `drawer_open` | mở | Đã đếm két và mở ca hôm nay |
| `test_print` | mở | Mỗi máy in: nhân viên in tờ thử |
| `test_shot` | mở | Mỗi buồng: nhân viên chụp thử một tấm |
| `ticket_sales` | đóng | Không iPad nào đang bán dở; `count` là số iPad đang có khách |
| `booth_empty` | đóng | Mỗi buồng: khách đã ra; `at` là lúc khách vào |
| `orders_waiting` | đóng | Không còn đơn vé hay đơn mua thêm chờ tiền |
| `prints_waiting` | đóng | Không còn lệnh in đang chờ, đang in hay bị kẹt |
| `drawer_closed` | đóng | Đã đếm két và chốt ca hôm nay |
| `clean_booth` | đóng | Mỗi buồng: nhân viên dọn |
| `switch_off` | đóng | Nhân viên tắt đèn và máy in |

- **Bỏ qua.** `skip` khác `null` thì mục đó được bỏ qua, và cho biết bỏ qua nghĩa là gì: `tomorrow` (tối, chờ mạng thì để sáng mai), `cash_only` (sáng mất mạng, vẫn mở cửa và bán tiền mặt), `send_later` (sáng, ảnh hôm qua gửi sau), `out_of_use` (buồng, máy in hay iPad này hôm nay nghỉ). Buồng cuối cùng và máy in cuối cùng còn chạy thì không được nghỉ. Người bấm phải gõ tên; tên nằm trong `mark` và đi vào danh sách báo quản lý khu vực như chỗ lệch két (`ChecklistSkipAlert` trong `GET {API}/alerts` và tin `alert`).
- Sáng mà bỏ qua `internet` thì `cloud`, `bank` và `photos_sent` đang chờ mạng được cho qua theo, cùng tên người bấm, và chỉ báo quản lý một lần. Máy in nghỉ thì mục in tờ thử của máy đó không còn trong danh sách.
- Mục đã bỏ qua mà máy thấy ổn trở lại thì tự thành `ok`. `tick` với `done: false` là rút lại một lần tick hay một lần bỏ qua. Máy tự kiểm mục nào thì không ai tick thay được: 409 `invalid_state`.
- `ready` là không còn mục nào chặn. `finish` kiểm lại lần nữa rồi mới nhận, cất tên người làm và kết quả của từng mục. Xong rồi thì `GET` trả lời đúng những gì đã cất, không kiểm nữa, cho tới khi có người bấm làm lại hoặc qua ngày mới.
- Ngày của checklist bắt đầu lúc 4 giờ sáng (đặt trong thiết lập), nên đóng cửa trễ quá nửa đêm vẫn tính là tối hôm trước.
- `opensAt`, `closesAt` và `closingDueAt` (mặc định 15 phút trước `closesAt`) lấy từ thiết lập của tiệm. Bảng tự so với giờ máy chủ để nhắc, không giữ con số nào.
