# Kế hoạch: Cổng API, phần 1 (một cửa chung cho trang mua vé và bảng nhân viên)

Tệp này là kế hoạch của riêng cổng API (`api-gateway/`), phần 1. Các bước làm cụ thể cho agent nằm ở tệp đi kèm: [`04-cong-api-implement.md`](04-cong-api-implement.md).

Bản tiếng Anh: [`04-cong-api.en.md`](04-cong-api.en.md) và [`04-cong-api-implement.en.md`](04-cong-api-implement.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit. Hai bản lệch nhau thì theo bản tiếng Việt (đề xuất).

- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`, các mục 2.1, 2.2, 2.3, 3.6, 3.7, 4.1, 4.2, 4.8, 4.9, 13.5, 13.6; hợp đồng trang mua vé [`shared-contracts/api/pos.md`](../../shared-contracts/api/pos.md) và hợp đồng bảng nhân viên [`shared-contracts/api/staff.md`](../../shared-contracts/api/staff.md).
- Tình trạng: **bản đề xuất**, Claude viết ngày 18/12 để agent dựng sẵn trong lúc còn dư lượt dùng. Ngay đêm đó PO chọn viết bằng Go. Mọi chỗ không ghi "Đã chốt" là đề xuất. Phần 1 agent đã dựng xong, gộp vào main chiều 19/12 cùng các trang SvelteKit.

**Cách đọc tệp này**

- **Đã chốt**: PO đã quyết, có ghi trong docx. Agent không được đổi.
- **Đề xuất**: Claude đề nghị, PO chưa chốt. Agent làm theo đề xuất nhưng mọi con số tạm phải nằm trong tệp cấu hình, để PO đổi ở một chỗ.
- Chỗ nào tệp này không nói tới thì agent không tự nghĩ ra tính năng mới. Ghi lại thành câu hỏi trong phần bàn giao.

---

## 1. Phần 1 làm gì

Mọi lần gọi từ trang mua vé trên iPad ở cửa và từ bảng nhân viên trên máy quầy đều đi qua một chương trình trên máy chủ của tiệm: cổng API. Cổng API coi máy nào đang gọi, chuyển lời gọi tới đúng dịch vụ, giới hạn mỗi máy gọi bao nhiêu lần, cho kênh báo liền tay chạy xuyên qua, và trả lời rõ ràng khi dịch vụ phía sau bị chết.

Phần 1 có thêm một dịch vụ thanh toán giả để chạy thử trên máy. Có nó, PO bật cổng API, dịch vụ thanh toán giả và hai trang trên Mac, mua vé ở trang mua vé rồi thấy đơn hiện lên bảng nhân viên. Đây là lần đầu hai trang nói chuyện được với nhau.

## 2. Những gì đã chốt (lấy từ docx)

- **Đã chốt** (4.8): tự viết cổng API, nằm ở thư mục `api-gateway/` ngay gốc repo.
- **Đã chốt** (4.8): cổng API lo chia đường, kiểm tra thiết bị, giới hạn số lần gọi, chỉ cho các trang của tiệm gọi (CORS), ghi nhật ký truy cập, kênh báo liền tay, gom dữ liệu và kiểm tra sức khỏe.
- **Đã chốt** (4.8): mỗi máy (iPad ở cửa, từng máy buồng, máy nhân viên) có một khóa riêng; cổng API từ chối máy lạ; khóa bị lộ thì thu hồi riêng khóa đó.
- **Đã chốt** (4.1): mọi thứ gắn mã tiệm (đơn, vé, số thứ tự, buồng, iPad, khóa thiết bị).
- **Đã chốt** (4.9): Wi-Fi khách tách riêng khỏi mạng máy móc; khách không gọi tới được máy chủ.
- **Đã chốt** (2.2, 3.6): máy chủ của tiệm là Mac mini M6; các dịch vụ chạy trong Docker trên đó.
- **Đã chốt** (4.2): dịch vụ thanh toán viết bằng Node.js; print-worker và watchdog-daemon viết bằng Go.
- Đã có trong hợp đồng: các trang gửi `Authorization: Device <khóa>`, lấy khóa trong bộ nhớ trình duyệt (`pos.deviceKey`, `staff.deviceKey`); địa chỉ gốc `/api/payment/pos` và `/api/payment/staff`; kênh báo liền tay kiểu Server-Sent Events, đọc bằng `fetch`; lỗi có dạng `{ "error": { "code": "...", "message": "..." } }`.
- **Đã chốt** (PO, 18/12): cổng API viết bằng Go (chạy nhanh, dựng ra một tệp chạy duy nhất, cùng thứ tiếng với print-worker và watchdog-daemon). Phần 1 dùng Go 1.27, dòng phát hành hiện tại.
- **Còn mở** (4.8): giữ Traefik đứng trước cổng API để lo HTTPS, hay bỏ. Phần 1 không cần câu trả lời này (mục 3).

## 3. Chưa làm trong phần 1, và vì sao

| Việc | Vì sao chưa làm |
|---|---|
| Dịch vụ thanh toán thật | Cần cơ sở dữ liệu và các quyết định về ngân hàng (docx 8.2). Phần 1 dùng bản giả. |
| Đường đi cho print-worker, máy buồng và các dịch vụ khác | Mấy dịch vụ đó chưa có. Bảng chia đường đã cho thêm chúng trong tệp cấu hình. |
| Gom dữ liệu từ nhiều dịch vụ | Bảng nhân viên phần 1 chỉ cần dịch vụ thanh toán. Làm cùng lúc với lệnh in. |
| Gửi nhật ký về log-aggregator | log-aggregator chưa có. Nhật ký in ra màn hình dạng mỗi dòng một bản JSON, Docker giữ lại. |
| HTTPS, Traefik | Trong tiệm, mạng máy móc là mạng kín (4.9). Có đặt Traefik hay chứng chỉ phía trước hay không thì quyết khi mua thiết bị mạng. Cổng API không bị ảnh hưởng. |
| Màn hình quản lý khóa thiết bị | Phần 1 có lệnh cho PO gõ (mục 6). Màn hình làm cùng các trang cho quản lý. |
| Phần trên cloud (trang gửi ảnh nền, trang tải ảnh) | Mấy trang đó chạy trên cloud, không đi qua cổng API của tiệm. |

## 4. Chạy ở đâu và một lần gọi đi thế nào

```
iPad ở cửa (trang mua vé) ─┐
                           ├─ mạng máy móc ─► cổng API :8080 trên Mac mini ─► thanh toán :7001 (Docker)
máy quầy (bảng nhân viên) ─┘                        │
                                                    └─ đồng thời phát luôn hai trang đã dựng ở /pos/ và /staff/
```

- **Đề xuất**: cổng API nghe ở cổng 8080 của máy chủ, chỉ trong mạng máy móc.
- **Đề xuất**: cổng API phát luôn hai trang đã dựng: `/pos/` (trang mua vé) và `/staff/` (bảng nhân viên). Trang và API chung một địa chỉ nên trình duyệt không cần CORS cho hai trang này, và mỗi máy PO chỉ cần mở một địa chỉ. Hai trang đều đã dựng bằng đường dẫn tương đối nên đặt trong thư mục con vẫn chạy.
- Cổng API không giữ dữ liệu gì ngoài tệp thiết bị (mục 6). Khởi động lại không mất gì.

## 5. Chia đường (đề xuất)

| Đường bắt đầu bằng | Đi tới | Đường gửi tiếp |
|---|---|---|
| `/api/payment/` | dịch vụ thanh toán | phần còn lại sau `/api/payment` (ví dụ `/pos/orders`) |
| `/healthz` | chính cổng API | mục 12 |
| `/pos/`, `/staff/` | thư mục chứa trang đã dựng | tệp tĩnh |
| đường khác | | 404 `route_not_found` |

Các đường nằm trong tệp cấu hình thành danh sách `{ prefix, upstream, stripPrefix }`, nên sau này thêm print-worker hay dịch vụ khác chỉ là thêm một dòng.

## 6. Khóa thiết bị (đề xuất)

- **Khóa**: chữ `ccd_` rồi tới 32 byte ngẫu nhiên viết theo kiểu base64url. Cổng API chỉ cất mã băm SHA-256 của khóa, không bao giờ cất chính khóa.
- **Tệp thiết bị** (`devices.json`, nằm ngoài repo): mỗi máy có `id`, `shopId`, `kind`, `name`, `keyHash`, `createdAt`, `revokedAt`.
- **Loại máy và được gọi tới đâu**:

| Loại | Được gọi |
|---|---|
| `pos-ipad` | `/api/payment/pos/*` |
| `staff-pc` | `/api/payment/staff/*` |
| `booth` | chưa được gọi gì (đường cho buồng làm sau) |

  Máy có khóa đúng mà gọi ra ngoài danh sách của nó thì nhận 403 `forbidden_route`.
- **Lệnh** (cùng một tệp chạy): `cumulus-gateway keys add --kind pos-ipad --name "iPad cửa 1"` in khóa mới ra đúng một lần, kèm đường link để mở trên máy đó; `keys list` liệt kê các máy, không hiện khóa; `keys revoke <id>` thu hồi một máy. Cổng API tự đọc lại tệp thiết bị khi tệp đổi, nên thu hồi có hiệu lực trong vòng 5 giây, khỏi khởi động lại.
- **Đưa khóa vào máy**: mở đường link đã in ra một lần trên máy đó, ví dụ `http://<máy chủ>:8080/pos/?key=ccd_...`. Trang cất khóa vào bộ nhớ trình duyệt, xóa khóa khỏi thanh địa chỉ ngay, không bao giờ hiện lại. Việc này cần sửa nhỏ ở cả hai trang (tệp các bước, giai đoạn 7).
- Cổng API so khóa theo cách không để lộ thời gian so, và không bao giờ ghi khóa vào nhật ký.

## 7. Phần đầu thư (header)

- Cổng API bỏ khỏi mọi lời gọi đi vào: `Authorization` (sau khi đã kiểm), và mọi `X-Device-Id`, `X-Device-Kind`, `X-Shop-Id`, `X-Request-Id` do bên gọi tự gửi, để không trang nào giả làm máy khác được.
- Cổng API thêm vào cho dịch vụ: `X-Device-Id`, `X-Device-Kind`, `X-Shop-Id`, `X-Request-Id` (mã ngẫu nhiên mới), `X-Forwarded-For`.
- Cổng API trả `X-Request-Id` trong mọi câu trả lời, để có chuyện gì thì dò trong nhật ký được.

## 8. Giới hạn (đề xuất, nằm hết trong tệp cấu hình)

| Cái gì | Giới hạn |
|---|---|
| Số lần gọi mỗi máy | 20 lần mỗi giây, dồn tối đa 100 (mở bảng nhân viên một lần là 19 lần gọi, nên 40 như lúc đầu thì tải lại vài lần sát nhau là bị chặn) |
| Lần gọi không có khóa đúng, theo từng địa chỉ | 5 lần mỗi giây, dồn tối đa 10 (làm chậm việc dò khóa) |
| `POST .../reveal-pin` mỗi máy | 10 lần mỗi phút (làm chậm việc dò mã PIN) |
| Thân lời gọi | 1 MB |
| Nối tới dịch vụ | 2 giây |
| Chờ dịch vụ trả lời | 10 giây, trừ kênh báo liền tay |
| Kênh báo liền tay | không giới hạn thời gian; đóng khi một trong hai bên đóng |

Vượt giới hạn thì trả 429 `rate_limited`, kèm `Retry-After` tính bằng giây.

## 9. CORS (đề xuất)

Hai trang do cổng API phát thì không cần. Tệp cấu hình có danh sách các nguồn khác được phép (để trống khi chạy ở tiệm; thêm `http://localhost:5173` và `http://localhost:5174` khi PO chạy trang bằng `npm run dev`). Lời gọi từ nguồn khác không có phần đầu thư CORS nên trình duyệt chặn. Lời hỏi trước `OPTIONS` do cổng API tự trả lời, không gọi tới dịch vụ.

## 10. Kênh báo liền tay

`GET .../events` cho chạy xuyên qua y như nhận được: không gom lại, không giới hạn thời gian trả lời. Dịch vụ tự gửi tiếng gõ giữ kết nối (ping); cổng API không thêm gì. Dịch vụ rớt thì trang tự nối lại theo luật của nó (hợp đồng, mục 8.5).

## 11. Lỗi do chính cổng API trả

Cùng dạng với hợp đồng: `{ "error": { "code": "...", "message": "..." } }`. Các lỗi này ghi vào tệp hợp đồng mới `shared-contracts/api/gateway.md` (và `.en.md`).

| HTTP | `code` | Khi nào |
|---|---|---|
| 401 | `unauthorized_device` | không có khóa, khóa lạ hoặc khóa đã thu hồi |
| 403 | `forbidden_route` | máy có khóa đúng nhưng loại máy đó không được gọi đường này |
| 404 | `route_not_found` | không có đường nào khớp |
| 413 | `request_too_large` | thân lời gọi vượt giới hạn |
| 429 | `rate_limited` | gọi quá giới hạn |
| 502 | `upstream_unavailable` | không nối được tới dịch vụ |
| 504 | `upstream_timeout` | dịch vụ không trả lời kịp |

Hai trang đã xử lý 401 đúng như hợp đồng; mọi mã khác thì trang coi là một lần rớt mạng, đúng như mình muốn.

## 12. Kiểm tra sức khỏe

`GET /healthz` không cần khóa. Trả 200 kèm số phiên bản của cổng API và trạng thái `up` hay `down` của từng dịch vụ (kiểm trong vòng 1 giây). Dịch vụ chết thì cổng API vẫn trả 200, để watchdog-daemon chỉ khởi động lại cổng API khi chính nó hư; trong câu trả lời ghi rõ dịch vụ nào chết.

## 13. Nhật ký

Mỗi lần gọi in một dòng JSON ra màn hình: giờ, mã lời gọi, mã máy, loại máy, mã tiệm, cách gọi, đường (bỏ phần sau dấu hỏi), mã trả về, thời gian xử lý, số byte. Không bao giờ ghi: phần đầu thư `Authorization`, khóa, giá trị `key` trên địa chỉ, thân lời gọi hay thân câu trả lời (trong đó có mã PIN và số điện thoại).

## 14. Tệp cấu hình (đề xuất)

Một tệp JSON, truyền vào bằng `-config`. Tệp mẫu trong repo: `api-gateway/config.example.json`. Trong đó có địa chỉ nghe, mã tiệm, các dịch vụ và địa chỉ của chúng, các đường, thư mục chứa trang, chỗ để tệp thiết bị, các loại máy và đường được gọi, các giới hạn, thời gian chờ và danh sách nguồn CORS. Thiếu hay sai thì cổng API dừng ngay lúc bật, báo rõ chỗ sai.

## 15. Dịch vụ thanh toán giả (để chạy thử trên máy)

Một chương trình nhỏ (`api-gateway/cmd/fake-payment/`, phần ruột ở `api-gateway/devtools/fakepay/`), chỉ để chạy thử, không bao giờ đem ra tiệm. Nó trả lời theo cả hợp đồng trang mua vé lẫn hợp đồng bảng nhân viên, dùng chung một bộ nhớ, nên hai trang thấy cùng một danh sách đơn:

- gói lấy từ `shared-contracts/data/packages.json`;
- đơn chuyển khoản tự trả tiền sau 8 giây (chỉnh được), đơn tiền mặt chờ nhân viên bấm "Đã thu";
- việc của nhân viên theo hợp đồng bảng nhân viên (đã thu, cấp vé, đã xử lý, hủy, hiện mã PIN, tạo vé tay, danh sách iPad, đưa iPad về màn chờ);
- iPad báo trạng thái thì danh sách iPad cập nhật theo; bấm "đưa iPad về màn chờ" thì lệnh tới đúng kênh báo của iPad đó;
- nó tin phần đầu thư `X-Device-Id` và `X-Shop-Id` do cổng API thêm vào;
- mọi câu trả lời khớp các JSON Schema trong `shared-contracts/schemas/` (có bài kiểm).

## 16. PO sẽ thấy gì

Gõ một lệnh là bật hết (thanh toán giả, cổng API, hai trang dựng sẵn cho cổng API), máy in ra hai đường link có kèm khóa. Mở link trang mua vé, mua một gói trả tiền mặt, đơn hiện lên cột "Cần xử lý" của bảng nhân viên; bấm "Đã thu" ở đó thì iPad chuyển sang màn có vé. Trả bằng chuyển khoản thì sau 8 giây iPad tự chuyển sang màn có vé.

## 17. Câu hỏi còn chờ PO

1. Giữ Traefik đứng trước lo HTTPS, hay bỏ.
2. Cổng 8080, và cho cổng API phát luôn hai trang: được không.
3. Đưa khóa vào máy bằng cách mở link một lần: được không, hay cách khác (quét mã QR trên điện thoại của PO).
4. Các giới hạn ở mục 8.
