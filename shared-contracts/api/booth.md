Bản tiếng Anh: [`booth.en.md`](booth.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

Phiên bản đề xuất, chốt khi làm api-gateway và payment

# Hợp đồng API giữa booth và máy chủ

Hợp đồng này là **đề xuất**; đặt trong `shared-contracts` như hợp đồng bảng nhân viên. Lời gọi thật đi qua api-gateway tới payment; booth chỉ biết một địa chỉ gốc.

OpenAPI: `shared-contracts/api/booth.openapi.yaml`. Kiểu dữ liệu: `shared-contracts/schemas/booth.schema.json`, `addon.schema.json`, và `staff.schema.json` (`AddonOrder`). Dùng lại `Bank`, `ErrorBody` từ `pos.schema.json`.

## 8.1 Chung

- Địa chỉ gốc là gateway shop cộng `/api/payment/booth`, cấu hình lúc triển khai. Lệnh fake booth đọc địa chỉ gateway từ cờ hoặc biến môi trường.
- Mọi lời gọi gửi kèm `Authorization: Device <khóa>` nếu booth đã có khóa. Cách đưa khóa vào máy booth làm khi làm gateway.
- Số booth lấy từ id thiết bị booth qua cấu hình máy chủ. **Không bao giờ** gửi trong body request.
- JSON đi và về; giờ theo ISO 8601 có múi giờ; lỗi dạng `{ "error": { "code": "...", "message": "..." } }`.

| HTTP | `code` | Booth làm gì |
|---|---|---|
| 400 | `invalid_request` | Mục add-on lạ, số lượng in không hợp lệ, hoặc dữ liệu sai khác |
| 401 | `unauthorized_device` | Dừng và báo booth chưa được cấp quyền |
| 403 | `unknown_booth` | Thiết bị gateway biết nhưng chưa gán số booth trong cấu hình payment |
| 404 | `order_not_found` | Id đơn không thuộc booth này |
| 404 | `ticket_not_usable` | Mã vé sai, đã dùng hoặc hết hạn. Máy chủ không nói rõ là trường hợp nào |
| 404 | `session_not_found` | `sessionId` gửi kèm không phải phiên của buồng này |
| 409 | `invalid_state` | Phiên này đã trả tiền chụp lại rồi |
| 429 | `too_many_attempts` | Nhập sai quá nhiều lần liền. Buồng dừng nhận mã đúng số giây trong `Retry-After` và mời khách gọi nhân viên |
| khác, hoặc lỗi mạng | | Thử lại hoặc báo lỗi trên màn booth |

Bảng giá add-on và số in thêm tối đa mỗi đơn lấy từ `shared-contracts/data/addons.json`; máy chủ đọc tệp đó và không tin giá do booth gửi.

## 8.2 Kiểu dữ liệu

```ts
interface AddonCatalogItem {
  id: "extra_print" | "digital_upgrade" | "reshoot_1" | "reshoot_3";
  name: { vi: string; en: string };
  priceVnd: number;
  maxPerOrder: number;
  shots?: number;              // chỉ có ở món chụp lại: khách được chụp thêm mấy tấm
}
interface AddonCatalog { items: AddonCatalogItem[] }

interface CreateAddonOrderRequest {
  items: { id: "extra_print" | "digital_upgrade" | "reshoot_1" | "reshoot_3"; quantity: number }[];
  sessionId?: string;
}

type AddonOrderStatus = "awaiting_cash" | "awaiting_payment" | "paid" | "cancelled";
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
  printState: "none" | "waiting_to_print";
  digitalUnlocked: boolean;
  createdAt: string;
  paidAt: string | null;
  code?: string;
  bank?: Bank | null;
  sessionId?: string | null;
}

interface RedeemTicketRequest { code: string }
interface RedeemedTicket {
  sessionId: string;
  packageId: string;
  people: number;
  lang: "vi" | "en";
  queueNumber: string;
  startedAt: string;
  resume: { reshootShots: number } | null; // khác null: khách quay lại lượt cũ sau khi ra quầy
}

interface BoothSession {
  sessionId: string;
  reopenedAt: string | null;
}
```

Buồng chỉ nhận đơn, không thu tiền. Khách ra quầy trả tiền mặt hoặc quét mã QR trên màn của nhân viên, nên buồng không cần đọc `bank`. `code` là mã đơn. `Bank` giống hợp đồng trang mua vé.


## 8.3 Đường gọi

| Gọi | Gửi | Trả về |
|---|---|---|
| `GET {API}/catalog` | | 200 `AddonCatalog` |
| `POST {API}/addons` | `CreateAddonOrderRequest` | 201 `AddonOrder`; 400 nếu mục lạ hoặc số lượng không hợp lệ; 404 `session_not_found`; 409 `invalid_state` |
| `GET {API}/addons/{id}` | | 200 `AddonOrder`; 404 nếu không phải đơn của booth này |
| `POST {API}/tickets/redeem` | `RedeemTicketRequest` | 200 `RedeemedTicket`; 404 `ticket_not_usable`; 409 `reshoot_not_paid`, `other_booth`; 429 `too_many_attempts` |
| `GET {API}/sessions/{id}` | | 200 `BoothSession`; 404 `session_not_found` nếu không phải phiên của buồng này |

- `sessionId` không bắt buộc với món in thêm và nâng cấp ảnh số, nhưng nên gửi để biết đơn thuộc phiên nào. Có `sessionId` thì đơn mới thay đơn cũ chưa trả của phiên đó (khách đổi ý trong buồng), nên quầy chỉ thấy một đơn. Đơn chụp lại tính riêng.
- **Chụp lại** (`reshoot_1` là 1 tấm, `reshoot_3` là 3 tấm): phải có `sessionId`, số lượng là 1, và đi một mình trong đơn. Mỗi phiên trả tiền chụp lại một lần, chọn món nào thì thôi món kia. Buồng gửi lại khi đơn trước chưa trả (khách đổi ý hoặc rớt mạng) thì đơn trước tự hủy và buồng nhận đơn mới. Đặt đơn xong thì buồng cất lượt chụp và đón khách khác; khách trả tiền rồi nhập lại mã vé cũ thì được chụp tiếp.
- Mỗi mã vé dùng được một lần. Hai buồng nhập cùng một mã cùng lúc thì chỉ một buồng được nhận.
- Buồng gửi lại đúng mã đó trong 2 phút (ví dụ rớt mạng giữa chừng) thì nhận lại đúng `sessionId` cũ, không mất vé.
- **Quay lại sau khi trả tiền chụp lại**: buồng đặt đơn chụp lại xong thì khách ra quầy, và mã vé cũ mở lại đúng phiên đó. Trả lời là `RedeemedTicket` với `sessionId` cũ và `resume.reshootShots` là số tấm đã trả tiền, hay 0 nếu nhân viên đã hủy đơn. Chưa trả tiền thì 409 `reshoot_not_paid`. Ảnh nằm ở buồng khác thì 409 `other_booth`. Hai lỗi này không tính là nhập sai. Quay lại rồi thì mã hết dùng, trừ 2 phút gửi lại như trên. Mã chỉ dùng được trong ngày.
- Sai 5 lần liền thì buồng bị khóa 5 phút và bảng nhân viên hiện thẻ báo. Nhập đúng một lần thì đếm lại từ đầu. Hai con số này nằm trong cài đặt của payment.
- `reopenedAt` khác `null` là nhân viên đã mở lại mã vé cho buồng khác, phiên này coi như hết. Buồng vừa bật lại sau khi tắt ngang thì hỏi trước khi tự làm nốt lượt đang dở, và hỏi trước khi gửi in tờ trong gói. Máy chủ không trả lời thì buồng không bỏ gì hết.
