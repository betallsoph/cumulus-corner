Bản tiếng Anh: [`upload.en.md`](upload.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

# Hợp đồng API giữa trang gửi ảnh nền và máy chủ đám mây

Máy chủ **chưa làm**; hành vi hiện tại nằm trong `web/customer-portal/upload/src/scripts/api.ts` (`httpApi`, `mockApi`, `mapError`).

Swagger cùng các đường app-server: `shared-contracts/api/upload.openapi.yaml`. Kiểu dữ liệu chỉ có một gốc là `shared-contracts/schemas/upload.schema.json`; file OpenAPI dẫn tới schema đó, và bài kiểm hợp đồng giữ cho các đường trong `upload.md` và trong OpenAPI khớp nhau.

## Chung

- Địa chỉ gốc từ `PUBLIC_UPLOAD_API` lúc dựng, ví dụ `https://api.example.com/upload`. Để trống thì trang dùng dữ liệu giả trong trình duyệt (`mockApi`).
- Thân JSON; giờ theo ISO 8601 có múi giờ.
- Trang ánh xạ lỗi HTTP sang `ApiError`: `invalid` (404), `expired` / `closed` (thân 410), `tooLarge` (413), `tooMany` (429), `network` (mã khác hoặc lỗi fetch).

## Kiểu dữ liệu

```ts
type SessionStatus = "open" | "expired" | "closed";

interface UploadSession {
  boothNumber: number;
  expiresAt: string; // ISO 8601
  maxFiles: number; // tổng ảnh được phép trong phiên
  uploaded: number; // ảnh đã gửi trước lần mở trang này
  maxBytes: number; // kích thước tối đa mỗi ảnh sau khi resize trên máy
  status: SessionStatus;
}

interface FileSlot {
  fileId: string;
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
}

// Thân POST .../files
interface CreateFileRequest {
  contentType: string;
  bytes: number;
}

// Thân 410 (mọi lời gọi qua mapError)
interface Gone410Body {
  status: "expired" | "closed";
}

// Thân 200 POST .../complete
interface CompleteFileResponse {
  ok: true;
}
```

## Các đường gọi

| Lời gọi | Gửi | Trả về |
|---|---|---|
| `GET {API}/upload-sessions/{token}` | | 200 `UploadSession`. 404 không có mã. E2E giả có thể 410 `Gone410Body` (trang xử lý như 410 khi tạo file) |
| `POST {API}/upload-sessions/{token}/files` | `CreateFileRequest` | 200 `FileSlot`. 410 `Gone410Body`. 413 ảnh quá lớn. 429 đủ số ảnh |
| `PUT {FileSlot.uploadUrl}` | Byte JPEG (thẳng tới storage, không qua app server) | Storage trả 2xx; trang dùng `XMLHttpRequest` với `FileSlot.headers` và báo tiến độ |
| `POST {API}/upload-sessions/{token}/files/{fileId}/complete` | | 200 `CompleteFileResponse`; buồng được báo có ảnh mới |

## Mã giả (`?t=` khi không có `PUBLIC_UPLOAD_API`)

| Mã | Hành vi |
|---|---|
| `demo` | Phiên mở, còn 10 phút, tối đa 3 ảnh, buồng 1 |
| `soon` | Hết hạn 25 giây sau khi mở; `createFile` sau đó báo `expired` |
| `flaky` | Lần upload storage đầu lỗi, lần sau thành công khi thử lại |
| `offline` | Mọi upload storage lỗi; nút Gửi lại |
| `expired` | `getSession` trả `status: "expired"` |
| `closed` | `getSession` trả `status: "closed"` |
| `invalid` | Mã rỗng hoặc không tồn tại → `invalid` |

E2E với API giả còn dùng `toolarge` (413 khi tạo file), `toomany` (429), và mã bất kỳ cho đường PUT storage thành công.