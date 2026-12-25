Bản tiếng Anh: [`print.en.md`](print.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

Bản đề xuất (26/12), chốt khi in thử trên máy in thật

# Hợp đồng API cho phần in: buồng, bảng nhân viên và `print-worker`

Lời gọi thật đi qua api-gateway tới `print-worker`. App buồng đã ghép ảnh vào khung sẵn; `print-worker` nhận tấm hình làm xong và chỉ lo in.

OpenAPI: `shared-contracts/api/print.openapi.yaml`. Kiểu dữ liệu: `shared-contracts/schemas/print.schema.json`. Lỗi có cùng dạng với các hợp đồng khác (`ErrorBody` trong `pos.schema.json`).

## 1. Chung

- Địa chỉ gốc cho buồng: cổng của tiệm cộng `/api/print/booth`. Cho bảng nhân viên: cổng của tiệm cộng `/api/print/staff`.
- Mọi lời gọi gửi kèm `Authorization: Device <khóa>`, cổng lo kiểm. Số buồng lấy từ mã thiết bị theo thiết lập của `print-worker`, buồng **không** tự gửi lên.
- **Mỗi lệnh chỉ in một lần.** Buồng tự tạo mã lệnh (UUID) trước lần gửi đầu và giữ nguyên mã đó. Gửi lại cùng một mã thì không in thêm lần nữa. Câu trả lời ghi mã bằng chữ thường.

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `invalid_request` | Mã sai, số bản sai, hoặc hình không phải PNG 1200×1800 điểm |
| 403 | `unknown_booth` | Thiết bị chưa được gán số buồng trong thiết lập |
| 404 | `job_not_found` | Không có lệnh này, hoặc của buồng khác |
| 404 | `printer_not_found` | Không có máy in này |
| 409 | `job_conflict` | Mã này đã dùng cho hình khác hoặc số bản khác |
| 409 | `invalid_state` | Lúc này không hủy, không thử lại, không in lại được |
| 410 | `picture_deleted` | Hình cũ quá đã xóa nên không in lại được |
| 413 | `request_too_large` | Hình vượt mức cho phép (20 MB) |

## 2. Kiểu dữ liệu

```ts
type PrintKind = "package" | "extra" | "reprint";
type PrintState = "waiting" | "printing" | "done" | "stuck" | "cancelled";
type PrintReason =
  | "paper_empty" | "paper_jam" | "cover_open" | "ink_empty"
  | "printer_offline" | "too_slow" | "unknown";

interface PrintJob {
  id: string;
  boothNumber: number;
  sessionId: string | null;
  kind: PrintKind;
  copies: number;
  state: PrintState;
  reason: PrintReason | null;    // chỉ có khi đang kẹt
  printerId: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  reprintOf: string | null;      // lệnh đầu, khi kind là "reprint"
  note: string | null;           // vì sao nhân viên in lại hoặc hủy; lúc kẹt có thể ghi nhân viên cần coi gì
}

interface PrinterStatus {
  id: string;
  name: string;
  state: "idle" | "printing" | "stopped" | "offline";
  reasons: PrintReason[];
  sheetsLeft: number;            // đếm từ lần nhân viên nạp giấy gần nhất
  trayCapacity: number;
  paperLow: boolean;
  inks: { name: string; percent: number | null }[];
  waitingJobs: number;           // cả tiệm chung một hàng, nên máy in nào cũng hiện cùng một số
}
```

- `waiting`: đã nhận và cất rồi, chưa giao cho máy in nào. `printing`: máy in đang giữ. `stuck`: cần nhân viên; nhân viên xử xong máy in thì chính lệnh đó tự chạy tiếp, chuyển về `printing` rồi `done`.
- `too_slow`: một tờ in lâu hơn mức đặt trong thiết lập (60 giây). Mỗi tờ trong lệnh có 60 giây riêng.
- `unknown` kèm `note`: không ai biết chắc tờ giấy đã ra chưa (ví dụ cúp điện ngay lúc đang in). `print-worker` không bao giờ tự in lại tờ đó. Nhân viên coi khay giấy ra: chưa có thì gọi `retry`, có rồi thì gọi `cancel`.
- Không máy in nào in được suốt 60 giây thì lệnh đang đợi cũng chuyển qua `stuck`, với `printerId: null`. Máy in chạy lại thì các lệnh đó tự chạy tiếp.
- L8050 có thể không báo được trong khay còn mấy tờ, nên `sheetsLeft` là số đếm: đầy khi nhân viên bấm "đã nạp giấy", mỗi tờ in ra thì trừ một. `paperLow` bật ở mức đặt trong thiết lập (mặc định còn 2 trên 20 tờ).

## 3. Đường gọi của buồng

| Lời gọi | Gửi | Trả về |
|---|---|---|
| `PUT {API}/jobs/{id}?copies=1&kind=package&sessionId=...` | thân là `image/png` | 201 `PrintJob` lần đầu, 200 kèm đúng lệnh đó khi gửi lại; 400, 403, 409, 413 |
| `GET {API}/jobs/{id}` | | 200 `PrintJob`; 404 |

- Chỉ trả 201 sau khi hình và lệnh đã nằm yên trên ổ đĩa. Từ lúc đó cúp điện hay khởi động lại cũng không mất lệnh.
- `copies` từ 1 tới 12. `kind` do buồng gửi là `package` hoặc `extra`. `sessionId` không bắt buộc.
- Gọi hỏng hoặc rớt mạng thì buồng gửi lại cùng mã đó sau 1, 2, 5, 10 giây, rồi cứ 10 giây một lần.

## 4. Đường gọi của bảng nhân viên

| Lời gọi | Gửi | Trả về |
|---|---|---|
| `GET {API}/jobs?day=YYYY-MM-DD` | | 200 `{ jobs: PrintJob[] }`, mới nhất trước; danh sách hôm nay có cả lệnh cũ chưa xong |
| `POST {API}/jobs/{id}/retry` | | 200 `PrintJob`; chỉ khi đang `stuck`; máy in làm mất lệnh thì giao lại, máy in còn giữ lệnh thì không đổi gì; 409 |
| `POST {API}/jobs/{id}/reprint` | `{ copies: number, note: string }` | 201 một `PrintJob` mới có `kind: "reprint"`; 409 nếu lệnh đầu chưa `done` hay `stuck`; 410 |
| `POST {API}/jobs/{id}/cancel` | `{ note: string }` | 200 `PrintJob`; 409 nếu đã `done` hoặc `cancelled` |
| `GET {API}/printers` | | 200 `{ printers: PrinterStatus[] }` |
| `POST {API}/printers/{id}/paper-loaded` | `{ sheets: number }` | 200 `PrinterStatus` |
| `GET {API}/events` | | kênh báo liền tay ở dưới |

- Checklist mở cửa và đóng cửa (`staff.md`, mục 8.5) hỏi `GET {API}/printers` và `GET {API}/jobs`: dịch vụ thanh toán gọi thẳng `print-worker` ngay trên máy chủ, với cùng các header mà cổng gửi.
- `note` dài từ 1 tới 300 ký tự. `copies` từ 1 tới 12. `sheets` là số tờ đang có trong khay, từ 1 tới `trayCapacity`.

Kênh báo liền tay theo đúng luật của hợp đồng bảng nhân viên (`: ping` mỗi 15 giây, nối lại sau 1, 2, 5, 10 giây). Bảng vừa nối vào thì máy chủ gửi trước một tin `printer` cho mỗi máy in:

```
event: print_job
data: {PrintJob}

event: printer
data: {PrinterStatus}
```
