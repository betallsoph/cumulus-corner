Bản tiếng Anh: [`media.en.md`](media.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

Bản đề xuất (26/12), chốt khi tiệm có tài khoản cloud và tên miền

# Hợp đồng API cho ảnh số: buồng, máy chủ của tiệm và cloud

Tệp đi hai chặng. Buồng giao cho máy chủ của tiệm, tới đó là yên tâm không mất. Rồi `cloud-uploader` trên máy chủ của tiệm đẩy lên cloud, và trang tải ảnh (`download.md`) hiện ra cho khách.

OpenAPI: `shared-contracts/api/media.openapi.yaml`. Kiểu dữ liệu: `shared-contracts/schemas/media.schema.json`. Lỗi có cùng dạng với các hợp đồng khác.

## 1. Mã của một lần chụp

- Buồng tự tạo cho mỗi lần chụp một mã: 16 byte ngẫu nhiên từ bộ sinh số an toàn của hệ thống, viết theo base64url không đệm (22 ký tự, `^[A-Za-z0-9_-]{22}$`).
- Cùng một mã nằm trong mã QR in trên ảnh (`https://<host>/s/<code>`), trên máy chủ của tiệm và trên cloud. Buồng không cần mạng để tạo mã, nên việc in không bao giờ phải chờ.
- Có mã là mở được ảnh của khách. Không ghi mã vào nhật ký; nhật ký chỉ ghi 4 ký tự đầu. Cloud chỉ giữ bản băm SHA-256 của mã.

## 2. Buồng gửi máy chủ của tiệm

Địa chỉ gốc: cổng của tiệm cộng `/api/media/booth`, kèm `Authorization: Device <khóa>`. Số buồng lấy từ mã thiết bị theo thiết lập; buồng chưa có trong thiết lập thì nhận 403 `unknown_booth`.

| Lời gọi | Gửi | Trả về |
|---|---|---|
| `PUT {API}/sessions/{code}` | `VisitInfo` | 201 hoặc 200 `VisitState`; 409 `visit_conflict` nếu buồng khác đang dùng mã này |
| `PUT {API}/sessions/{code}/files/{name}` | thân là tệp, kèm `Content-Type` và `Content-Length` | 201 hoặc 200 `VisitState`; 400 `invalid_request`; 404 `visit_not_found`; 409 `visit_complete`; 413 `request_too_large` |
| `POST {API}/sessions/{code}/complete` | `{ files: { name: string, bytes: number }[] }` | 200 `VisitState`; 404 `visit_not_found`; 409 `files_missing` khi một tệp trong danh sách chưa tới hoặc sai cỡ; 409 `visit_complete` khi trước đó đã chốt với danh sách khác |
| `GET {API}/sessions/{code}` | | 200 `VisitState`; 404 `visit_not_found` |

```ts
interface VisitInfo {
  sessionId: string | null;      // lấy từ vé, null khi buồng chạy mà không có máy chủ
  packageId: string;
  digitalIncluded: boolean;      // false: khách chỉ thấy bản xem trước có chữ chìm cho tới khi mua
  lang: "vi" | "en";
  shotAt: string;
}
interface VisitState {
  code: string;
  state: "receiving" | "waiting_to_upload" | "uploading" | "uploaded" | "failed";
  files: { name: string; bytes: number }[];
}
```

- Tên tệp: `sheet-1.png`, `photo-1.jpg`, `gif-1.gif`, `video-1.mp4`, đếm từ 1. Loại được nhận: `image/png`, `image/jpeg`, `image/gif`, `video/mp4`. Mỗi tệp tối đa 200 MB, mỗi lần chụp tối đa 60 tệp và 2 GB. Máy chủ xem mấy byte đầu của tệp chứ không chỉ tin cái tên. Buồng đổi HEIC sang JPEG trước, vì nhiều điện thoại và trang web không mở được HEIC.
- Vừa có mã là buồng gọi `PUT {API}/sessions/{code}` lần đầu, trước khi in. Máy chủ của tiệm báo cloud ngay, nhờ vậy khách quét mã sớm sẽ thấy "đang chuẩn bị ảnh" chứ không thấy "không tìm thấy".
- Gửi lại một tệp thì tệp mới thay tệp cũ, cho tới khi gọi `complete`. Lời gọi nào cũng gửi lại được, không hư gì.
- Chỉ tệp có trong danh sách của `complete` mới tới tay khách. Danh sách có ít nhất một tệp.
- Khách mua bản số sau thì gọi `PUT {API}/sessions/{code}` lần nữa với `digitalIncluded: true`, trước hay sau `complete` đều được. Đã `true` thì không quay lại `false`. Sau `complete` thì các mục khác của `VisitInfo` không đổi nữa.
- `failed` nghĩa là cloud từ chối lần chụp này, hoặc tệp trên đĩa của tiệm đã mất, nên phải có người xem nhật ký. Máy chủ vẫn thử lại mỗi giờ. Mất mạng thì không tính là hỏng: lần chụp vẫn ở `waiting_to_upload`.

### 2.1 Dịch vụ khác trong tiệm hỏi thăm

Checklist mở cửa và đóng cửa (`staff.md`, mục 8.5) cần biết ảnh đã lên cloud hết chưa. Dịch vụ thanh toán gọi thẳng `cloud-uploader` ngay trên máy chủ, `{SHOP}` là `http://127.0.0.1:7003/shop`. Cổng của tiệm không mở đường này ra ngoài.

| Lời gọi | Gửi | Trả về |
|---|---|---|
| `GET {SHOP}/outbox?before=2026-12-26T04:00:00%2B07:00` | | 200 `MediaOutbox` |

```ts
interface MediaOutbox {
  cloud: "reachable" | "unreachable" | "not_connected";
  lastCloudAnswerAt: string | null;
  waiting: number;
  failed: number;
  receiving: number;
  booths: { boothNumber: number; sessionId: string | null; completedAt: string }[];
}
```

- `cloud`: mỗi lần được hỏi, `cloud-uploader` hỏi thử cloud một câu rồi mới trả lời, chờ nhiều nhất 2 giây. `not_connected` là chưa có địa chỉ cloud trong thiết lập. `lastCloudAnswerAt` là lần cuối cloud trả lời, tính từ lúc dịch vụ khởi động.
- `waiting`: số lần chụp buồng đã gửi đủ mà chưa lên cloud xong; có `before` thì chỉ đếm những lần xong trước giờ đó. `failed` là trong số đó có bao nhiêu lần đang bị cloud từ chối.
- `receiving`: số lần chụp trong 24 giờ qua mà buồng còn đang gửi dở.
- `booths`: trong những lần chụp mà mỗi buồng đã gửi đủ, lấy lần mới nhất theo `shotAt`. Lần chụp cũ tới trễ không chiếm chỗ của nó. Buồng gửi đủ khi khách đã tới màn cuối, nên nhìn đây là biết khách của vé nào đã chụp xong.

## 3. Máy chủ của tiệm gửi cloud

Địa chỉ gốc `{CLOUD}/ingest`, kèm `Authorization: Shop <khóa>`. Luôn là tiệm gọi lên cloud, không có chiều ngược lại. Cloud chỉ giữ bản băm SHA-256 của khóa tiệm. Thiếu khóa hoặc sai khóa thì nhận 401 `unauthorized_shop`; gọi quá nhiều thì nhận 429 `rate_limited` kèm `Retry-After`. Mã mà tiệm chưa báo thì nhận 404 `visit_not_found`.

| Lời gọi | Gửi | Trả về |
|---|---|---|
| `PUT {CLOUD}/ingest/sessions/{code}` | `CloudVisit` | 201 hoặc 200 `CloudVisitState`; 409 `visit_conflict` nếu tiệm khác đang dùng mã này |
| `POST {CLOUD}/ingest/sessions/{code}/uploads` | `{ files: CloudFile[], zip: { bytes: number } }` | 200 `{ uploads: { key: string, url: string, headers: Record<string, string>, expiresAt: string }[] }`: mỗi vật chưa có trong kho, hoặc có mà sai cỡ, được một link đẩy lên sống 1 giờ; 409 `visit_ready` khi lần chụp đã mở cho khách |
| `POST {CLOUD}/ingest/sessions/{code}/ready` | | 200 `CloudVisitState`; 409 `files_missing` khi một vật chưa có trong kho hoặc sai cỡ |
| `POST {CLOUD}/ingest/sessions/{code}/unlock` | | 200 `CloudVisitState`; khách đã mua bản số ở tiệm. Gọi trước hay sau `ready` đều được |

```ts
interface CloudVisit {
  boothNumber: number;
  lang: "vi" | "en";
  shotAt: string;
  digitalIncluded: boolean;      // true thì mở; false không bao giờ khóa lại
}
interface CloudVisitState {
  status: "processing" | "ready" | "locked" | "expired";   // đúng cái trang của khách đang hiện
  expiresAt: string;
}
interface CloudFile {
  name: string;                  // như mục 2
  kind: "print" | "photo" | "gif" | "video";
  contentType: string;
  width: number;
  height: number;
  bytes: number;
  thumb: { bytes: number };      // JPEG, cạnh dài 640
  preview: { bytes: number };    // JPEG có chữ chìm, cạnh dài 1280, hiện khi còn khóa
}
```

- Vật trong kho: `visits/<id>/original/<name>`, `visits/<id>/thumb/<name>.jpg`, `visits/<id>/preview/<name>.jpg`, và `visits/<id>/all.zip`. `<id>` là mã ngẫu nhiên do cloud tự tạo, nên liệt kê kho cũng không thấy mã của khách. Tiệm chỉ dùng `key`, `url` và `headers` được đưa, và phải gửi đủ các `headers` đó. Kho để riêng tư, đọc gì cũng qua link có chữ ký.
- Đứt mạng hay khởi động lại thì tiệm gọi `uploads` lần nữa, chỉ nhận link của những vật còn thiếu. Danh sách rỗng nghĩa là đã đủ.
- `thumb` và `preview` của GIF và video là một ảnh tĩnh. Tệp nào không đọc được thì thay bằng một tấm trơn có tên tiệm; bản gốc vẫn được gửi.
- `zip` gồm mọi bản gốc, gói lại chứ không nén.
- Lần chụp còn khóa thì cloud chỉ đưa link tới `preview`, không bao giờ đưa `original`, `thumb` hay tệp zip.
- Muốn biết đường lên cloud có thông không, tiệm gọi `GET {CLOUD}/ingest/sessions/check`. Đó không phải là mã đúng dạng nên cloud trả lời 400 `invalid_request` ngay sau khi nhận khóa, không đụng tới lần chụp nào. Nhận 401 là khóa sai.
- Ảnh đẩy trước, video nặng đẩy sau. Đẩy từng tệp một để chừa mạng cho việc in và chụp.
- Hết hạn giữ (30 ngày với khách không phải thành viên, đặt trên máy chủ) thì cloud xóa tệp rồi trả lời `expired`. Thời hạn tính từ lúc `ready`, theo đồng hồ của cloud.
