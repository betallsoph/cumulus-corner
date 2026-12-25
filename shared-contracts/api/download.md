Bản tiếng Anh: [`download.en.md`](download.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

# Hợp đồng API giữa trang tải ảnh và máy chủ trên cloud

Máy chủ: `infrastructure/cloudflare/download-api/`. Trang: `web/download-portal/`. Swagger cùng các đường app-server: `shared-contracts/api/download.openapi.yaml`. Kiểu dữ liệu chỉ có một gốc là `shared-contracts/schemas/download.schema.json`; file OpenAPI dẫn tới schema đó, và bài kiểm hợp đồng giữ cho các đường trong `download.md` và trong OpenAPI khớp nhau.

## Chung

- Địa chỉ gốc từ `PUBLIC_DOWNLOAD_API` lúc dựng, ví dụ `https://api.example.com/download`. Để trống thì trang dùng dữ liệu giả trong trình duyệt.
- Thân JSON; giờ theo ISO 8601 có múi giờ.
- Liên kết chia sẻ: `https://<host>/s/<code>`. `code` là chuỗi ngẫu nhiên khó đoán, ít nhất 22 ký tự, base64url (`[A-Za-z0-9_-]`).
- **Mỗi lần mở trang** (kể cả tải lại hay quay lại) gọi lại `GET …/download-sessions/{code}` để `DownloadFile.url`, `thumbUrl` và `zip.url` luôn là liên kết ký mới tới storage (mỗi link hiệu lực tối đa khoảng 7 ngày).
- Lỗi có thân `{ "error": { "code": string, "message": string } }`. Trang chỉ xem mã HTTP.
- Khi lần chụp còn `locked`, tệp nào cũng là một ảnh JPEG có chữ chìm, kể cả GIF và video: lúc đó `contentType` là `image/jpeg` và `thumbUrl` là cùng một ảnh với `url`. Trang chỉ hiện khung phát video khi `contentType` là video.
- `unlock` là `null` trong lần chụp `locked` khi chưa mở việc mua trên trang. Trang nói rõ như vậy và mời khách hỏi ở quầy; đường unlock trả 503 thì trang cũng hiện câu đó.
- Bucket object storage phục vụ các URL đó phải cho phép **CORS `GET`** từ nguồn gốc (origin) trang tải xuống để trình duyệt tải xem trước và tải file.

## Kiểu dữ liệu

```ts
type DownloadStatus = "processing" | "ready" | "locked" | "expired";

interface DownloadSession {
  status: DownloadStatus;
  shotAt: string; // ISO 8601 có múi giờ
  expiresAt: string; // hết hạn link; máy chủ quyết định (khoảng 30 ngày)
  boothNumber: number;
  lang: "vi" | "en" | null; // ngôn ngữ đã chọn trên trang mua vé
  files: DownloadFile[]; // rỗng khi đang xử lý hoặc hết hạn; xem trước watermark khi locked
  zip: { url: string; bytes: number } | null; // gói "Tải tất cả", null trừ khi ready
  unlock: { amount: number; currency: "VND" } | null; // chỉ khi locked và mua được ngay trên trang; 10000 trong mock
}

interface DownloadFile {
  id: string;
  kind: "print" | "photo" | "gif" | "video";
  url: string; // liên kết storage ký mới, hiệu lực tối đa 7 ngày
  thumbUrl: string;
  width: number;
  height: number;
  bytes: number;
  contentType: string;
  fileName: string;
}

interface UnlockPayment {
  paymentId: string;
  amount: number;
  qrImageUrl: string; // ảnh VietQR, hiển thị nguyên
  bank: {
    bankName: string;
    accountNumber: string;
    accountName: string;
    transferNote: string;
  };
  expiresAt: string;
}

interface UnlockStatus {
  status: "pending" | "paid" | "expired";
}
```

## Các đường gọi

| Lời gọi | Gửi | Trả về |
|---|---|---|
| `GET {API}/download-sessions/{code}` | | 200 `DownloadSession`. 404 không có mã. 429 thử quá nhiều (giới hạn tốc độ chống đoán mã) |
| `POST {API}/download-sessions/{code}/unlock` | | 200 `UnlockPayment`. 404 không có mã. 409 nếu phiên không ở trạng thái locked. 429 thử quá nhiều. 503 `not_available`: chưa mở việc mua trên trang |
| `GET {API}/download-sessions/{code}/unlock/{paymentId}` | | 200 `UnlockStatus`. 404 không có mã hoặc payment. 429 thử quá nhiều. 503 `not_available` |