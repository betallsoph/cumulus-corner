Bản tiếng Anh: [`media.en.md`](media.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

Bản đề xuất (26/12), chốt khi tiệm có tài khoản cloud và tên miền

# Hợp đồng API cho ảnh số: buồng, máy chủ của tiệm và cloud

Tệp đi hai chặng. Buồng giao cho máy chủ của tiệm, tới đó là yên tâm không mất. Rồi `cloud-uploader` trên máy chủ của tiệm đẩy lên cloud, và trang tải ảnh (`download.md`) hiện ra cho khách.

OpenAPI: `shared-contracts/api/media.openapi.yaml`. Kiểu dữ liệu: `shared-contracts/schemas/media.schema.json`. Lỗi có cùng dạng với các hợp đồng khác.

## 1. Mã của một lần chụp

- Buồng tự tạo cho mỗi lần chụp một mã: 16 byte ngẫu nhiên từ bộ sinh số an toàn của hệ thống, viết theo base64url không đệm (22 ký tự, `^[A-Za-z0-9_-]{22}$`).
- Cùng một mã nằm trong mã QR in trên ảnh (`https://<host>/s/<code>`), trên máy chủ của tiệm và trên cloud. Buồng không cần mạng để tạo mã, nên việc in không bao giờ phải chờ.
- Có mã là mở được ảnh của khách. Không ghi mã vào nhật ký; nhật ký chỉ ghi 4 ký tự đầu.

## 2. Buồng gửi máy chủ của tiệm

Địa chỉ gốc: cổng của tiệm cộng `/api/media/booth`, kèm `Authorization: Device <khóa>`. Số buồng lấy từ mã thiết bị theo thiết lập.

| Lời gọi | Gửi | Trả về |
|---|---|---|
| `PUT {API}/sessions/{code}` | `VisitInfo` | 201 hoặc 200 `VisitState`; 409 `visit_conflict` nếu buồng khác đang dùng mã này |
| `PUT {API}/sessions/{code}/files/{name}` | thân là tệp, kèm `Content-Type` và `Content-Length` | 201 hoặc 200 `VisitState`; 400 `invalid_request`; 404 `visit_not_found`; 409 `visit_complete`; 413 |
| `POST {API}/sessions/{code}/complete` | `{ files: { name: string, bytes: number }[] }` | 200 `VisitState`; 409 `files_missing` khi một tệp trong danh sách chưa tới hoặc sai cỡ |
| `GET {API}/sessions/{code}` | | 200 `VisitState`; 404 |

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

- Tên tệp: `sheet-1.png`, `photo-1.jpg`, `gif-1.gif`, `video-1.mp4`, đếm từ 1. Loại được nhận: `image/png`, `image/jpeg`, `image/gif`, `video/mp4`. Mỗi tệp tối đa 200 MB. Buồng đổi HEIC sang JPEG trước, vì nhiều điện thoại và trang web không mở được HEIC.
- Gửi lại một tệp thì tệp mới thay tệp cũ, cho tới khi gọi `complete`. Lời gọi nào cũng gửi lại được, không hư gì.
- Khách mua thêm bản số trong buồng trước lúc `complete` thì buồng gọi `PUT {API}/sessions/{code}` lần nữa với `digitalIncluded: true`.

## 3. Máy chủ của tiệm gửi cloud

Địa chỉ gốc `{CLOUD}/ingest`, kèm `Authorization: Shop <khóa>`. Luôn là tiệm gọi lên cloud, không có chiều ngược lại. Cloud chỉ giữ bản băm SHA-256 của khóa tiệm.

| Lời gọi | Gửi | Trả về |
|---|---|---|
| `PUT {CLOUD}/ingest/sessions/{code}` | `CloudVisit` | 201 hoặc 200; 409 nếu tiệm khác đang dùng mã này |
| `POST {CLOUD}/ingest/sessions/{code}/uploads` | `{ files: CloudFile[] }` | 200 `{ uploads: { key: string, url: string, headers: Record<string, string>, expiresAt: string }[] }`: mỗi vật một link đẩy lên, sống 1 giờ |
| `POST {CLOUD}/ingest/sessions/{code}/ready` | | 200; 409 `files_missing` khi một vật chưa có trong kho hoặc sai cỡ |
| `POST {CLOUD}/ingest/sessions/{code}/unlock` | | 200; khách đã mua bản số ở tiệm |

```ts
interface CloudVisit {
  boothNumber: number;
  lang: "vi" | "en";
  shotAt: string;
  digitalIncluded: boolean;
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

- Vật trong kho: `visits/<code>/original/<name>`, `visits/<code>/thumb/<name>.jpg`, `visits/<code>/preview/<name>.jpg`, và `visits/<code>/all.zip`. Kho để riêng tư, đọc gì cũng qua link có chữ ký.
- Lần chụp còn khóa thì cloud chỉ đưa link tới `preview`, không bao giờ đưa `original`, `thumb` hay tệp zip.
- Ảnh đẩy trước, video nặng đẩy sau. Đẩy từng tệp một để chừa mạng cho việc in và chụp.
- Hết hạn giữ (30 ngày với khách không phải thành viên, đặt trên máy chủ) thì cloud xóa tệp rồi trả lời `expired`.
