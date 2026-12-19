# Kế hoạch: Bảng nhân viên, phần 1 (đơn mua vé và iPad ở cửa)

Tệp này là kế hoạch của riêng bảng nhân viên (staff portal), phần 1. Các bước làm cụ thể cho agent nằm ở tệp đi kèm: [`03-bang-nhan-vien-implement.md`](03-bang-nhan-vien-implement.md).

Bản tiếng Anh: [`03-bang-nhan-vien.en.md`](03-bang-nhan-vien.en.md) và [`03-bang-nhan-vien-implement.en.md`](03-bang-nhan-vien-implement.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit. Hai bản lệch nhau thì theo bản tiếng Việt (đề xuất).

- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`, các mục 2.1, 2.3, 2.4, 3.7, 4.1, 4.8, 7.1, 7.4, 7.6, 8.3, 8.4, 8.5, 13.1, 13.5, 13.7; và mục 12 của [`02-trang-mua-ve.md`](02-trang-mua-ve.md) (những gì bảng nhân viên phải khớp với trang mua vé).
- Tình trạng: **bản đề xuất**, Claude viết ngày 17/12 để agent dựng sẵn bằng dữ liệu giả trong lúc còn dư lượt dùng. Tối 17/12 PO cho agent dựng luôn; PO chưa đọc kỹ, chưa chốt từng chỗ. Mọi chỗ không ghi "Đã chốt" là đề xuất. Phần 1 agent đã dựng xong bằng React, đêm 19/12 đổi sang SvelteKit theo PO, gộp vào main 19/12.

**Cách đọc tệp này**

- **Đã chốt**: PO đã quyết, có ghi trong docx. Agent không được đổi.
- **Đề xuất**: Claude đề nghị, PO chưa chốt. Agent làm theo đề xuất nhưng mọi con số tạm phải nằm trong `src/config.ts`, mọi câu chữ phải nằm trong `src/copy.ts`, để PO đổi ở một chỗ.
- Chỗ nào tệp này không nói tới thì agent không tự nghĩ ra tính năng mới. Ghi lại thành câu hỏi trong phần bàn giao.

---

## 1. Phần 1 làm gì

Nhân viên tiệm đứng quầy, nhìn màn 27 inch, dùng chuột và bàn phím:

1. Thấy mọi đơn mua vé từ iPad ở cửa, đủ mọi trạng thái, cập nhật liền tay không cần tải lại.
2. Đơn nào cần mình làm thì tự nổi lên một cột riêng, đơn tới trước nằm trên: chờ thu tiền mặt, tiền về trễ, chuyển sai số tiền, chuyển trùng.
3. Bấm "Đã thu" cho đơn tiền mặt; máy chủ cấp vé; bảng hiện số thứ tự và mã PIN để đưa khách.
4. Tạo vé tay khi rớt mạng ngân hàng hoặc khi khách trả tiền mặt mà không qua iPad.
5. Thấy iPad ở cửa đang chạy hay mất kết nối, đang đứng ở màn nào, đang có đơn nào; bấm "Đưa iPad về màn chờ".
6. Tìm đơn theo mã đơn ngắn khách đọc (ví dụ D417).

Giống trang mua vé: bảng chạy được ngay bằng dữ liệu giả, đúng theo hợp đồng API ở mục 8. Sau này payment và api-gateway làm đúng hợp đồng đó là ráp vào chạy được.

## 2. Những gì đã chốt (trích docx)

| Chuyện | Đã chốt | Mục docx |
|---|---|---|
| Làm bằng gì | React, TypeScript | 13.1 |
| Đặt ở đâu | Máy chủ trong tiệm | 13.1 |
| Thư mục | `web/staff-portal/` | 1.3, 13.1 |
| Máy chạy | Máy Windows ở quầy, mở bằng Chrome hoặc Edge bản còn được cập nhật | 3.7 |
| Màn hình | 27 inch 2K (2560×1440); Windows thu phóng 100 tới 125% | 3.7 |
| Phải hiện | Mọi trạng thái của đơn mua vé: đang chờ tiền; đã trả; tiền về trễ sau khi hết hạn; chuyển trùng; chuyển sai số tiền; chờ thu tiền mặt; hết hạn; đã hủy | 13.5 |
| Phải hiện | iPad mua vé: đang chạy; đang đứng ở màn nào; mất kết nối | 13.5 |
| Nút | "Đưa iPad về màn chờ": chỉ đưa màn hình về; đơn đang chờ tiền vẫn giữ tới khi hết hạn | 13.5 |
| Vé tay | Nhân viên tạo vé tay khi rớt mạng hoặc khi khách trả tiền mặt | 8.3, 13.5 |
| Đơn tiền mặt | Hiện lên bảng nhân viên chờ bấm xác nhận | 13.2 |
| Tiền về trễ, chuyển trùng, sai số tiền | Không được nuốt tiền khách: cấp vé hoặc báo nhân viên xử lý | 7.6, 13.2 |
| Gửi Zalo lỗi | Bảng nhân viên báo một dòng | 7.6 |
| Mã PIN | 6 số, dùng một lần, hết hạn sau 30 tới 60 phút | 7.1, 8.3 |
| Khóa thiết bị | Mỗi máy (kể cả máy nhân viên) có một khóa riêng; gateway từ chối máy lạ | 4.8 |
| Kênh báo trạng thái liền tay | Gateway có kênh này để bảng nhân viên cập nhật mà không phải tải lại | 4.8 |
| Chuẩn bị cho chuỗi (chốt tạm) | Mọi thứ gắn mã tiệm; mã đơn không trùng giữa các tiệm | 4.1 |
| Ai thấy gì (chốt tạm) | Nhân viên tiệm thấy tiệm mình | 2.4 |
| Hình thức | Không emoji, không biểu tượng | 13.7 |

## 3. Chưa làm ở phần 1, và vì sao

| Việc | Vì sao để sau |
|---|---|
| Thẻ đơn mua thêm từ buồng (Kanban "[Buồng 1] In thêm 1 tấm, đợi thu 15k") | Cần app buồng; luồng mua thêm chưa bàn chi tiết (7.3, 7.4) |
| Lệnh in, máy in, nút "In ở máy quầy" | print-worker chưa bàn chi tiết (13.5 ghi "chưa bàn chi tiết") |
| Màn đối soát tiền mặt cuối ca | Đã chốt phải làm và làm kỹ (8.5), nhưng còn mở: lệch bao nhiêu thì báo, ai xử lý, đầu ca có đếm két không. Bàn xong mới làm |
| So lượt chụp với vé bán | Cần dữ liệu lượt chụp từ app buồng (8.5) |
| Sức khỏe buồng, cập nhật app buồng | Cách làm chưa chốt (4.10, 4.11) |
| Đăng nhập nhân viên, phân quyền theo cấp | Chưa bàn |

Bố cục ở mục 4 chừa chỗ cho mấy cột này, để phần sau gắn vô khỏi đập đi.

## 4. Bố cục màn hình (đề xuất)

Một màn duy nhất, không chuyển trang. Thiết kế cho cửa sổ trình duyệt từ 1920×1080 tới 2560×1440 (màn 2K để thu phóng 125% thì trình duyệt thấy khoảng 2048×1152). Không có thanh cuộn ngang; cột nào dài thì cuộn trong cột đó.

**Thanh trên cùng**, một hàng:

- Tên tiệm và mã tiệm (ví dụ "Cumulus Corner Đà Lạt · DL01").
- Tình trạng ngân hàng: "Ngân hàng: bình thường" hoặc "Ngân hàng gián đoạn, chỉ nhận tiền mặt" (chữ đỏ).
- Hàng chờ: "Đang chờ: 2 nhóm, khoảng 15 phút" (cùng số iPad đang hiện).
- Giờ của máy chủ, hh:mm:ss.
- Tình trạng kết nối của chính bảng: "Đang cập nhật liền tay" hoặc "Mất kết nối với máy chủ, đang thử lại" (chữ đỏ, kèm "cập nhật lần cuối lúc hh:mm:ss").
- Nút "Tạo vé tay".

**Bên dưới, ba cột** (theo hướng bảng Kanban ở mục 3.7 docx: thẻ việc tự nổi lên theo thứ tự cần làm):

1. **Cột "Cần xử lý"** (rộng khoảng 1/3): các thẻ đơn cần nhân viên làm (mục 5), đơn tới trước nằm trên. Mỗi thẻ: mã đơn thật to, lý do bằng chữ ("Chờ thu tiền mặt", "Tiền về trễ, chưa có vé"...), tên gói, số người, số tiền phải thu hoặc số tiền đã nhận, giờ tạo, đã chờ bao lâu, và nút việc chính. Cột trống thì ghi "Không có việc gì cần xử lý".
2. **Cột "Đơn hôm nay"** (rộng nhất): bảng mọi đơn trong ngày, mới nhất nằm trên. Có ô tìm theo mã đơn, và hàng nút lọc theo trạng thái (Tất cả, Đang chờ tiền, Đã trả, Tiền về trễ, Chuyển trùng, Sai số tiền, Chờ thu tiền mặt, Hết hạn, Đã hủy), mỗi nút kèm số đơn. Mỗi dòng: giờ tạo, mã đơn, trạng thái, gói, số người, số tiền, cách trả, số thứ tự (nếu có vé), Zalo (che giữa như iPad: 0912 *** 678), một dòng "Gửi Zalo lỗi" nếu có. Bấm vào dòng thì mở khung chi tiết (mục 6).
3. **Cột "iPad ở cửa"** (hẹp): mỗi iPad một thẻ. Tên ("iPad cửa 1"), "Đang chạy" hoặc "Mất kết nối" (chữ đỏ), đang ở màn nào, đơn đang mở (mã đơn), lần báo cuối, bản trang đang chạy, và nút "Đưa iPad về màn chờ".

Các cột sau này (mỗi buồng một cột, cột lệnh in) gắn vô giữa cột 1 và cột 2.

**Phím tắt** (đề xuất, theo mục 3.7 docx: phím tắt cho việc hay bấm):

| Phím | Việc |
|---|---|
| `/` | Nhảy vô ô tìm mã đơn |
| `N` | Mở "Tạo vé tay" |
| `↑` `↓` | Chọn thẻ trong cột "Cần xử lý" |
| `Enter` | Bấm nút việc chính của thẻ đang chọn (vẫn qua hộp xác nhận) |
| `Esc` | Đóng hộp đang mở |

Phím tắt không chạy khi đang gõ trong ô nhập.

## 5. Trạng thái đơn và việc của nhân viên

Tên trạng thái lấy đúng danh sách ở mục 13.5 docx (**đã chốt** về ý; câu chữ là đề xuất).

| `status` | Chữ hiện | Khi nào nằm trong "Cần xử lý" | Việc chính | Việc khác |
|---|---|---|---|---|
| `awaiting_payment` | Đang chờ tiền | Không | | Hủy |
| `awaiting_cash` | Chờ thu tiền mặt | Luôn luôn, tới khi thu, hủy hoặc hết hạn | Đã thu | Hủy |
| `paid` | Đã trả | Không | | Hiện mã PIN |
| `paid_late` | Tiền về trễ | Khi chưa có vé | Cấp vé | Hủy và hoàn tiền (chưa có vé); Hiện mã PIN (có vé) |
| `duplicate` | Chuyển trùng | Tới khi bấm "Đã xử lý" (hoàn phần tiền thừa) | Đã xử lý | Hiện mã PIN |
| `wrong_amount` | Sai số tiền | Tới khi bấm "Đã xử lý" (có vé) hoặc "Cấp vé" (chưa có vé) | Cấp vé (chưa có vé), hoặc Đã xử lý (có vé) | Hủy và hoàn tiền (chưa có vé); Hiện mã PIN (có vé) |
| `expired` | Hết hạn | Không | | |
| `cancelled` | Đã hủy | Không | | |

- Máy chủ quyết đơn nào cần xử lý (trường `needsAction`); bảng chỉ hiện theo. Bảng giả làm đúng theo bảng trên.
- Đơn có `payments` (tiền đã về) thì dòng chi tiết ghi rõ từng lần tiền về: số tiền, giờ, mã giao dịch. Chuyển trùng thì thấy hai lần; sai số tiền thì thấy số đã nhận so với số phải trả.

## 6. Các thao tác (đề xuất)

Mọi thao tác đều qua một hộp xác nhận nhỏ, nút xác nhận là kiểu nút chính của roomio. Thao tác xong thì đơn đổi ngay trên bảng (máy chủ trả về đơn mới, kênh liền tay cũng báo).

| Thao tác | Ai được bấm | Phải ghi chú | Máy chủ làm gì | iPad thấy gì |
|---|---|---|---|---|
| **Đã thu** | Đơn `awaiting_cash` | Không | Chuyển `paid`, cấp vé, trả về số thứ tự và PIN | Nếu còn ở màn phụ A: sang màn 5 |
| **Cấp vé** | `paid_late` hoặc `wrong_amount` chưa có vé | Có (ví dụ "đã thu thêm 10k tiền mặt") | Cấp vé, trả về số thứ tự và PIN | Nếu còn ở màn phụ B: sang màn 5 |
| **Đã xử lý** | `duplicate`; `wrong_amount` đã có vé | Có (ví dụ "đã hoàn 99k qua chuyển khoản") | Đánh dấu đã xử lý, bỏ khỏi "Cần xử lý" | Không đổi |
| **Hủy** | Đơn chưa có vé, chưa hết hạn, chưa hủy | Có | Chuyển `cancelled`; đơn đã có tiền về thì ghi chú phải nói đã hoàn tiền | Màn phụ B "Đơn đã được nhân viên hủy." |
| **Hiện mã PIN** | Đơn có vé | Không | Trả về PIN; ghi vào lịch sử đơn là ai xem lúc nào | Không đổi |
| **Đưa iPad về màn chờ** | Thẻ iPad | Không | Gửi `reset` xuống iPad; đơn đang chờ tiền của iPad đó ghi là khách đã rời, giữ tới khi hết hạn | Về màn chờ |
| **Tạo vé tay** | Nút trên cùng | Không bắt buộc | Tạo đơn `source: manual`, `method: cash`, `paid`, có vé | Không đổi |

**Khung chi tiết đơn** (mở khi bấm một dòng hoặc một thẻ): mọi trường của đơn, các lần tiền về, lịch sử (tạo lúc, tiền về lúc, ai bấm gì, ghi chú), và các nút thao tác hợp lệ.

**Hộp đưa vé** (hiện sau Đã thu, Cấp vé, Tạo vé tay, Hiện mã PIN): số thứ tự và mã PIN thật to, chia ba số một nhóm như iPad ("482 913"), giờ hết hạn, nút "Đã đưa khách" để đóng. PIN chỉ nằm trong bộ nhớ trang lúc hộp đang mở; danh sách đơn không bao giờ chứa PIN.

**Tạo vé tay**: chọn gói (5 nút theo bậc, đúng màu thẻ gói như trang mua vé), chọn số người, số tiền tự lấy theo giá gói của tiệm (không sửa tay), ô ghi chú, nút "Tạo vé". Cách trả luôn là tiền mặt.

## 7. iPad ở cửa

- iPad báo trạng thái 5 giây một lần (theo trang mua vé, mục 7 và 8.4 của `02-trang-mua-ve.md`).
- Máy chủ coi iPad là mất kết nối khi quá 15 giây không nhận được báo (**đề xuất**, `deviceOfflineSec` ở phía máy chủ; bảng giả dùng 15).
- Tên màn hiện bằng chữ: `idle` Màn chờ, `package` Chọn gói, `info` Thông tin, `payment` Thanh toán, `done` Xong, `cash` Trả tiền mặt, `counter` Mời ra quầy, `paused` Tạm ngưng.
- Nút "Đưa iPad về màn chờ" luôn hỏi lại trước khi gửi: "iPad cửa 1 đang ở màn Thanh toán, đơn D417. Đưa về màn chờ?". iPad đang mất kết nối thì nút vẫn bấm được, máy chủ giữ lệnh và gửi khi iPad nối lại (**đề xuất**).

## 8. Hợp đồng API phía nhân viên (đề xuất)

Hợp đồng này là **đề xuất**, chốt khi làm api-gateway và payment. Đặt trong `shared-contracts` như hợp đồng trang mua vé: `shared-contracts/api/staff.md`, `staff.en.md`, `staff.openapi.yaml`, kiểu dữ liệu ở `shared-contracts/schemas/staff.schema.json`.

### 8.1 Chung

- Địa chỉ gốc lấy từ biến `VITE_STAFF_API` lúc dựng, ví dụ `/api/payment/staff`. Để trống thì bảng chạy bằng dữ liệu giả.
- Mọi lời gọi gửi kèm `Authorization: Device <khóa>` nếu máy đã có khóa, đọc từ bộ nhớ trình duyệt, khóa `staff.deviceKey` (docx 4.8: máy nhân viên cũng có khóa riêng). Cách đưa khóa vào máy làm khi làm gateway.
- JSON đi và về; giờ theo ISO 8601 có múi giờ; lỗi dạng `{ "error": { "code": "...", "message": "..." } }` giống trang mua vé.

| HTTP | `code` | Bảng làm gì |
|---|---|---|
| 400 | `invalid_request` | Báo lỗi trong hộp đang mở, không đóng hộp |
| 401 | `unauthorized_device` | Che cả bảng bằng dòng "Máy này chưa được cấp quyền. Báo quản lý." |
| 404 | `order_not_found` | Báo "Không tìm thấy đơn", tải lại danh sách |
| 409 | `invalid_state` | Đơn vừa đổi ở chỗ khác: báo "Đơn vừa thay đổi, xem lại rồi bấm lại", tải lại đơn đó |
| khác, hoặc lỗi mạng | | Báo "Chưa làm được, thử lại", không đổi gì trên bảng |

### 8.2 Kiểu dữ liệu

Dùng lại `Lang`, `Text`, `Package`, `Catalog`, `PosStatus`, `OrderStatus`, `Screen` của hợp đồng trang mua vé.

```ts
interface StaffStatus extends PosStatus {
  shop: { code: string; name: string };   // docx 4.1: mọi thứ gắn mã tiệm
}

interface Payment {
  amountVnd: number;
  at: string;                 // giờ tiền về
  ref: string;                // mã giao dịch bên cổng thanh toán
}

type HistoryAction =
  | "created" | "payment" | "left" | "expired" | "ticket_issued"
  | "cash_confirmed" | "resolved" | "cancelled" | "pin_revealed"
  | "zalo_sent" | "zalo_failed";

interface HistoryEntry {
  at: string;
  action: HistoryAction;
  note: string | null;
  by: string | null;          // máy nào bấm (chưa có đăng nhập nhân viên)
}

interface StaffOrder {
  id: string;
  code: string;               // mã đơn ngắn, không trùng giữa các tiệm
  shopCode: string;
  source: "ipad" | "manual";
  deviceId: string | null;    // iPad nào tạo; null với vé tay
  status: OrderStatus;
  method: "bank" | "cash";
  packageId: string;
  people: number;
  amountVnd: number;          // số tiền phải trả
  lang: Lang;
  zaloPhone: string | null;   // đã che giữa, ví dụ "0912 *** 678"
  zalo: "none" | "queued" | "sent" | "failed";
  createdAt: string;
  expiresAt: string;
  payments: Payment[];
  ticket: { queueNumber: string; issuedAt: string; expiresAt: string } | null; // không có PIN
  needsAction: boolean;
  needsActionReason: "awaiting_cash" | "late_no_ticket" | "wrong_amount" | "duplicate" | null;
  history: HistoryEntry[];
}

interface Handover {          // chỉ trả về ngay sau thao tác cấp vé hoặc Hiện mã PIN
  orderId: string;
  code: string;
  queueNumber: string;
  pin: string;                // 6 số
  expiresAt: string;
}

interface DeviceStatus {
  id: string;                 // ví dụ "door-1"
  name: string;               // ví dụ "iPad cửa 1"
  online: boolean;            // máy chủ quyết theo mục 7
  lastSeenAt: string | null;
  screen: Screen | null;
  lang: Lang | null;
  orderId: string | null;
  orderCode: string | null;
  build: string | null;
  resetPending: boolean;      // đã bấm "Đưa về màn chờ" mà iPad chưa nhận
}

interface NoteRequest { note: string }               // không được rỗng
interface ManualTicketRequest { packageId: string; people: number; note: string | null }
```

Bảng không bao giờ nhận số Zalo đầy đủ: máy chủ che giữa sẵn (**đề xuất**, vì màn quầy có số điện thoại khách, docx 3.7).

### 8.3 Đường gọi

| Gọi | Gửi | Trả về |
|---|---|---|
| `GET {API}/status` | | 200 `StaffStatus` |
| `GET {API}/catalog` | | 200 `Catalog` (giá của tiệm này) |
| `GET {API}/orders?day=YYYY-MM-DD` | | 200 `{ orders: StaffOrder[] }`, mới nhất trước; không gửi `day` là hôm nay theo giờ tiệm |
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

### 8.4 Kênh liền tay

Cùng kiểu với trang mua vé (Server-Sent Events, đọc bằng `fetch` để gửi được khóa thiết bị):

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

- Máy chủ gửi `: ping` 15 giây một lần.
- Mất kênh: nối lại sau 1, 2, 5, 10 giây rồi cứ 10 giây một lần; quá 35 giây im lặng là coi như mất. Trong lúc mất: cứ 5 giây gọi lại `GET /orders`, `GET /devices`, `GET /status` (**đề xuất**), thanh trên cùng báo mất kết nối.

## 9. Dữ liệu giả và kịch bản

Không có `VITE_STAFF_API` thì bảng chạy bằng máy chủ giả nằm ngay trong trang, đúng hợp đồng ở mục 8, kể cả kênh liền tay. Chọn kịch bản bằng `?demo=<tên>` (mặc định `demo`). Thêm `&panel=1` để hiện bảng giả lập ở cạnh, cho PO bấm thử.

| Kịch bản | Tình huống |
|---|---|
| `demo` | Ngày bình thường giữa buổi: khoảng 20 đơn đủ mọi trạng thái, 1 iPad đang chạy; cứ khoảng 20 giây có đơn mới; sau 10 giây có một đơn tiền mặt mới |
| `quiet` | Đầu ngày, chưa có đơn nào; iPad ở màn chờ |
| `rush` | Giờ đông: 6 đơn chờ thu tiền mặt, 2 tiền về trễ chưa vé, 1 sai số tiền, 1 chuyển trùng; cột "Cần xử lý" phải cuộn |
| `ipad-offline` | iPad mất kết nối sau 10 giây, nối lại sau 40 giây |
| `two-ipads` | Hai iPad ở cửa (thử cột iPad khi tiệm có hai iPad) |
| `bank-off` | Ngân hàng gián đoạn |
| `stream-down` | Kênh liền tay không nối được; bảng vẫn cập nhật bằng cách gọi lại định kỳ |
| `hub-down` | Máy chủ không trả lời trong 30 giây rồi trở lại |
| `conflict` | Bấm "Đã thu" thì máy chủ trả 409 vì đơn vừa hết hạn |
| `zalo-fail` | Gửi mã vé qua Zalo lỗi ở vài đơn |
| `unauthorized` | Máy chưa được cấp quyền (401) |

Bảng giả lập (`&panel=1`) có nút: thêm đơn chuyển khoản đã trả, thêm đơn chờ thu tiền mặt, thêm tiền về trễ, thêm sai số tiền, thêm chuyển trùng, iPad mất kết nối hoặc nối lại, iPad đổi màn, ngân hàng gián đoạn hoặc bình thường, cắt kênh liền tay.

Dữ liệu 5 gói đọc thẳng từ `shared-contracts/data/packages.json` như trang mua vé.

## 10. Giao diện (đề xuất)

- **Đề xuất:** lấy giao diện roomio giống trang mua vé (mục 4 của `02-trang-mua-ve.md`, phần "Giao diện chung"): cùng tệp kiểu dáng chép nguyên văn, Tailwind 4.3.3, phông Google Sans, cùng kiểu nút, thẻ, tab, hiệu ứng hover. Lý do: một tiệm một giao diện, nhân viên quen mắt, khỏi chọn lại.
- **Đề xuất:** giữ luôn **cỡ của roomio** (roomio làm cho máy tính, đúng loại máy ở quầy), không phóng to như iPad. Chữ thường tối thiểu 16px để đứng cách 50 tới 70cm vẫn đọc rõ (docx 3.7); mã đơn, số thứ tự, PIN thì to hẳn.
- Trạng thái đơn hiện bằng chữ và màu nền nhạt (kiểu nhãn của roomio); không dùng biểu tượng (**đã chốt**, 13.7). Màu theo nhóm: cần làm (cam nhạt), xong (xanh lá nhạt), hết hạn hoặc hủy (xám), lỗi (đỏ nhạt).
- Thẻ gói trong hộp "Tạo vé tay" dùng đúng màu theo bậc của trang mua vé.
- Chỉ tiếng Việt (**đề xuất**: nhân viên là người Việt); câu chữ gom ở `src/copy.ts` để sau thêm tiếng khác dễ.
- Không âm thanh báo đơn mới ở phần 1 (**đề xuất**, ghi ở mục 13).

## 11. Số tạm (đều ở `src/config.ts`)

| Tên | Giá trị tạm | Dùng cho |
|---|---|---|
| `pollWhileDisconnectedSec` | 5 | Gọi lại khi mất kênh liền tay |
| `streamSilenceSec` | 35 | Quá số này không có gì thì coi như mất kênh |
| `reconnectBackoffSec` | 1, 2, 5, 10 | Nối lại kênh |
| `mockDeviceOfflineSec` | 15 | Máy chủ giả coi iPad mất kết nối |
| `waitingWarnMin` | 5 | Thẻ "Cần xử lý" chờ quá số phút này thì chữ "đã chờ" chuyển đỏ |
| `noteMaxLength` | 200 | Độ dài ghi chú |

## 12. Những gì máy chủ phải khớp

Ghi lại để payment và api-gateway làm cho đúng. Bảng nhân viên không làm mấy việc này.

- Làm đúng hợp đồng ở mục 8 và hợp đồng của trang mua vé; hai bên chung một dữ liệu đơn.
- Tính `needsAction` và `needsActionReason` đúng bảng ở mục 5.
- Không bao giờ gửi PIN trong danh sách hay kênh liền tay; chỉ trả trong `Handover`, và ghi lịch sử mỗi lần trả.
- Che giữa số Zalo trước khi gửi xuống bảng.
- "Đã thu", "Cấp vé" làm iPad đang ở màn phụ A hoặc B sang màn 5 (qua sự kiện `order` của trang mua vé).
- "Hủy" làm iPad đang mở đơn đó sang màn phụ B với câu "Đơn đã được nhân viên hủy."
- "Đưa iPad về màn chờ" gửi `reset` cho đúng iPad đó; iPad đang mất kết nối thì giữ lệnh tới khi nối lại.
- Mã đơn ngắn tìm được trên bảng và không trùng giữa các tiệm (docx 4.1).
- Vé tay cũng tính vào tiền mặt phải có trong két, cho màn đối soát cuối ca sau này (docx 8.5).
- Ghi lại máy nào bấm gì; khi có đăng nhập nhân viên thì đổi sang ghi người.

## 13. Còn mở, chờ PO

1. Cả tệp này là đề xuất. PO đọc và chốt bố cục ba cột, các thao tác ở mục 6, tên trạng thái.
2. Bảng nhân viên có dùng giao diện roomio như trang mua vé không, và giữ cỡ roomio hay phóng to.
3. Đưa mã PIN cho khách trả tiền mặt bằng cách nào: đọc nhỏ, ghi giấy, in phiếu nhỏ, hay gửi Zalo nếu khách có số. Màn quầy quay về phía nhân viên nên khách khó nhìn thấy (docx 3.7).
4. Có cho nhân viên xem lại PIN của đơn đã trả không (khách quên mã), hay chỉ cấp lại vé mới.
5. Hủy đơn đã có tiền về: hoàn tiền làm tay ngoài hệ thống, bảng chỉ ghi chú; hay sau này hệ thống hoàn qua cổng thanh toán.
6. Có cần âm thanh khi có đơn chờ thu tiền mặt mới không.
7. Có cần đăng nhập nhân viên (mỗi người một mã) để biết ai bấm gì, nhất là cho đối soát tiền mặt (docx 8.5).
8. Chỉ tiếng Việt hay cả tiếng Anh.
9. Vé tay có cho giảm giá hay sửa số tiền không (tệp này đề xuất không).
