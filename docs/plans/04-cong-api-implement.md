# Các bước làm: Cổng API, phần 1

Tệp này dành cho agent viết code. Làm theo thứ tự các giai đoạn; đánh dấu hết các ô của một giai đoạn rồi mới sang giai đoạn sau.

- Kế hoạch (làm gì, vì sao): [`04-cong-api.md`](04-cong-api.md). Tệp này chỉ nói làm thế nào. Hai tệp lệch nhau thì theo kế hoạch và ghi chỗ lệch vào báo cáo.
- Bản tiếng Anh: [`04-cong-api-implement.en.md`](04-cong-api-implement.en.md) và [`04-cong-api.en.md`](04-cong-api.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit. Hai bản lệch nhau thì theo bản tiếng Việt (đề xuất).
- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`.
- Hợp đồng mà cổng API và dịch vụ thanh toán giả phải theo: `shared-contracts/api/pos.md`, `shared-contracts/api/staff.md`, và các JSON Schema trong `shared-contracts/schemas/`.

---

## Quy tắc cho agent

1. **Không tự nghĩ ra tính năng.** Chỉ làm những gì kế hoạch nói. Chỗ nào kế hoạch không nói thì chọn cách đơn giản nhất và ghi thành câu hỏi trong báo cáo bàn giao.
2. **Không đổi chỗ nào ghi "Đã chốt".** Mọi con số trong kế hoạch nằm trong tệp cấu hình, lấy giá trị của kế hoạch làm mẫu.
3. **Không sửa** gì trong `docs/` hay tệp `.docx` nào. Thư mục được sửa: `api-gateway/`, `shared-contracts/` (chỉ các tệp hợp đồng mới của cổng API và danh sách trong README), và riêng giai đoạn 7, các tệp có ghi tên ở đó trong `web/customer-portal/pos/` và `web/staff-portal/`. Repo roomio chỉ được đọc.
4. **Thư viện**: thư viện chuẩn của Go, thêm `golang.org/x/time/rate` (giới hạn số lần gọi) và, chỉ trong bài kiểm, `github.com/santhosh-tekuri/jsonschema/v6` (kiểm theo schema). Phía Node: chỉ những gì hai trang đang dùng, thêm `@playwright/test` trong `api-gateway/e2e/`. Cần gì khác thì dừng lại và ghi lý do vào báo cáo.
5. **Git**: làm trên nhánh `api-gateway`, tạo từ `origin/staff-board` (giai đoạn 7 cần bảng nhân viên). Mỗi giai đoạn một commit, lời commit tiếng Anh. Xong mỗi giai đoạn thì đẩy lên (đẩy thường, không bao giờ đẩy đè). Không gộp vào nhánh nào, không xóa nhánh. Chỉ làm trong thư mục repo `~/Desktop/xxx/cumulus-corner`: không tạo worktree, bản sao hay bản chép repo ở chỗ khác.
6. **Từ giai đoạn 2 trở đi, xong mỗi giai đoạn phải qua hết các bước kiểm**: `gofmt -l .` không in ra gì, `go vet ./...`, `go test -race ./...`. Từ giai đoạn 7, thêm `npm run check` ở cả hai thư mục trang. Hỏng thì sửa; không bao giờ bỏ qua, nới lỏng hay xóa bài kiểm.
7. **Ngôn ngữ**: code, comment, tên, tên bài kiểm, lời commit và báo cáo viết tiếng Anh. README và tài liệu hợp đồng có hai bản: tên gốc là tiếng Việt, tệp `.en.md` là tiếng Anh, khớp từng mục, đầu mỗi bản có link sang bản kia.
8. **Bí mật**: không bao giờ ghi khóa thật, mã băm khóa của máy thật, hay mã PIN vào repo, nhật ký hay ảnh chụp bài kiểm. Bài kiểm tự sinh khóa riêng. `devices.json` nằm trong `.gitignore`.

## Công cụ

- Go 1.27 (dòng phát hành hiện tại, bản vá mới nhất). `go.mod` ghi `go 1.27`.
- Node 22.12 trở lên để dựng hai trang và chạy bài kiểm đầu cuối.
- Docker không bắt buộc ở giai đoạn 8 (máy có Docker thì `docker build` phải chạy được; không có thì bỏ bước dựng đó và ghi lại).

## Cây thư mục khi xong

```
api-gateway/
├── README.md, README.en.md
├── go.mod, go.sum
├── config.example.json
├── Dockerfile
├── .gitignore                 devices.json, dist/, test-results/, e2e/node_modules
├── cmd/
│   ├── cumulus-gateway/       chương trình chính: "serve" và "keys add|list|revoke"
│   └── fake-payment/          chương trình chính của dịch vụ thanh toán giả
├── internal/
│   ├── config/                đọc và kiểm tệp cấu hình
│   ├── devices/               tệp thiết bị, băm khóa, đọc lại khi tệp đổi
│   ├── gateway/               chia đường, kiểm khóa, phần đầu thư, lỗi, kênh báo liền tay, phát trang
│   ├── limit/                 giới hạn số lần gọi
│   ├── health/                /healthz
│   └── accesslog/             nhật ký mỗi dòng một bản JSON
├── devtools/
│   └── fakepay/               phần ruột thanh toán giả (bộ nhớ chung, cả hai hợp đồng)
├── scripts/
│   └── dev-up.sh              dựng hai trang, bật thanh toán giả và cổng API, in đường link
└── e2e/
    ├── package.json, playwright.config.ts
    └── flow.spec.ts           mua vé ở trang mua vé, thấy đơn trên bảng nhân viên

shared-contracts/api/
├── gateway.md                 (mới) lỗi và phần đầu thư cổng API thêm vào, tiếng Việt
└── gateway.en.md              (mới) bản tiếng Anh
```

---

## Giai đoạn 0. Đọc trước

- [ ] Đọc kế hoạch, rồi docx mục 4.8, rồi hai bản hợp đồng và `shared-contracts/schemas/pos.schema.json`, `staff.schema.json`.
- [ ] Xem trang mua vé và bảng nhân viên lấy khóa trong bộ nhớ ra gửi theo `Authorization` thế nào (`src/storage.ts` ở cả hai) và máy chủ giả của chúng (`src/api/mock/server.ts`): dịch vụ thanh toán giả phải chạy giống vậy.
- [ ] Tạo nhánh `api-gateway` (quy tắc 5).

## Giai đoạn 1. Hợp đồng của cổng API

- [ ] `shared-contracts/api/gateway.md` và `gateway.en.md`: mục 6 kế hoạch (khóa trông thế nào và vào máy bằng cách nào), 7 (phần đầu thư), 8 (giới hạn, ghi "giá trị nằm trong tệp cấu hình"), 11 (bảng lỗi), 12 (kiểm tra sức khỏe). Đầu tệp ghi "đề xuất" như các hợp đồng khác.
- [ ] Thêm hai tệp vào danh sách trong `shared-contracts/README.md` và `README.en.md`.

**Commit:** "Add the API gateway contract to shared-contracts".

## Giai đoạn 2. Khung dự án

- [ ] `go mod init github.com/betallsoph/cumulus-corner/api-gateway`, `go 1.27`.
- [ ] `cmd/cumulus-gateway/main.go` có hai lệnh con `serve -config <tệp>` và `keys ...` (tạm thời chỉ in cách dùng). `--version` in số phiên bản gắn lúc dựng.
- [ ] `config.example.json` có đủ mọi trường ở mục 14 kế hoạch, với các con số của kế hoạch. `internal/config`: đọc, điền giá trị mặc định, kiểm (đường trỏ tới dịch vụ không có, địa chỉ sai, hai đường trùng đầu, thiếu chỗ để tệp thiết bị, giới hạn không dương thì báo lỗi rõ, nêu tên trường). Mỗi kiểu sai có bài kiểm.
- [ ] `.gitignore` như trong cây thư mục.

**Kiểm:** `gofmt -l .`, `go vet ./...`, `go test -race ./...`.

**Commit:** "Scaffold the API gateway (Go module, config, commands)".

## Giai đoạn 3. Khóa thiết bị

- [ ] `internal/devices`: đọc và ghi tệp thiết bị (ghi an toàn: ghi ra tệp tạm rồi đổi tên), băm khóa bằng SHA-256, so bằng cách không để lộ thời gian (`crypto/subtle`), tìm theo khóa trả về máy, hoặc "không biết", hoặc "đã thu hồi".
- [ ] Đọc lại khi giờ sửa của tệp đổi (2 giây kiểm một lần, chỉnh được); tệp hư thì giữ bản tốt gần nhất và ghi lỗi vào nhật ký.
- [ ] `keys add --kind <loại> --name <tên> [--shop <mã>]`: tạo khóa (`ccd_` + 32 byte ngẫu nhiên từ `crypto/rand`, base64url, không đệm), cất mã băm, in khóa đúng một lần kèm link `http://<máy>:<cổng>/pos/?key=...` hoặc `/staff/?key=...` tùy loại máy. `keys list`: mã, loại, tên, tiệm, ngày tạo, đã thu hồi chưa; không bao giờ in khóa hay mã băm. `keys revoke <mã>`.
- [ ] Bài kiểm: thêm, liệt kê, thu hồi; loại máy lạ bị từ chối; đọc lại thấy ngay máy đã thu hồi; tệp hư thì giữ bản cũ; khóa không bao giờ hiện trong `list`.

**Commit:** "Device keys: file, hashing, reload and commands".

## Giai đoạn 4. Chia đường, kiểm khóa và kênh báo liền tay

- [ ] `internal/gateway`: bảng chia đường lấy từ cấu hình (đường khớp dài nhất thắng), bỏ phần đầu đường, chuyển tiếp bằng `httputil.ReverseProxy` (dùng `Rewrite`, không dùng `Director`).
- [ ] Kiểm khóa ở mọi đường `/api/`: đọc `Authorization: Device <khóa>`; 401 `unauthorized_device` khi thiếu, lạ hay đã thu hồi; 403 `forbidden_route` khi loại máy đó không được gọi đường này.
- [ ] Phần đầu thư đúng như mục 7 kế hoạch: bỏ `Authorization`, `X-Device-*`, `X-Shop-Id`, `X-Request-Id` do bên gọi gửi; thêm của cổng API; trả về `X-Request-Id`.
- [ ] Lỗi ở mục 11 kế hoạch đúng dạng hợp đồng, tạo từ một hàm chung. Không nối được dịch vụ thì 502 `upstream_unavailable`; quá thời gian chờ thì 504 `upstream_timeout`; thân lời gọi quá 1 MB thì 413 `request_too_large`.
- [ ] Kênh báo liền tay: với `GET .../events`, không giới hạn thời gian trả lời, có gì đẩy xuống liền (`FlushInterval: -1`), trang rời đi thì cổng API đóng phía của nó.
- [ ] Phát trang: phát `/pos/` và `/staff/` từ các thư mục trong cấu hình; gốc thư mục trả `index.html`; không liệt kê thư mục; `Cache-Control: no-cache` cho `index.html`.
- [ ] Bài kiểm với dịch vụ giả của `httptest`: chia đường và bỏ phần đầu đường; 404 khi không có đường; từng trường hợp 401; 403 khi sai loại máy; bên gọi không giả được `X-Device-Id` hay `X-Shop-Id`; 502 khi dịch vụ chết; 504 khi dịch vụ chậm (thời gian chờ ngắn trong bài kiểm); 413; kênh báo liền tay đưa sự kiện đầu tiên xuống trước khi dịch vụ đóng dòng; phát tệp tĩnh và không liệt kê thư mục.

**Commit:** "Gateway routing, device checks, errors and live channel".

## Giai đoạn 5. Giới hạn, CORS, kiểm tra sức khỏe và nhật ký

- [ ] `internal/limit`: theo từng máy và theo từng địa chỉ (với lời gọi không có khóa đúng), dùng `golang.org/x/time/rate`; giới hạn chặt hơn cho riêng `reveal-pin`; bộ đếm không dùng tới quá 10 phút thì bỏ. 429 `rate_limited` kèm `Retry-After`.
- [ ] CORS chỉ theo danh sách trong cấu hình; tự trả lời lời hỏi trước `OPTIONS`, không gọi dịch vụ; cho phép phần đầu thư `Authorization` và `Content-Type`.
- [ ] `/healthz` như mục 12 kế hoạch.
- [ ] `internal/accesslog`: mỗi lần gọi một dòng JSON như mục 13 kế hoạch, dùng `log/slog`.
- [ ] Bài kiểm: giới hạn bật lên rồi hồi lại (dùng đồng hồ giả hoặc giới hạn rất nhỏ); giới hạn riêng của một đường; CORS cho và chặn, lời hỏi trước; kiểm tra sức khỏe khi một dịch vụ chết vẫn trả 200 và nêu tên nó; dòng nhật ký có đủ trường và không chứa khóa, giá trị `Authorization`, giá trị `key` trên địa chỉ hay thân lời gọi nào.

**Commit:** "Call limits, CORS, health check and access logs".

## Giai đoạn 6. Dịch vụ thanh toán giả

- [ ] `devtools/fakepay` và `cmd/fake-payment`: một bộ nhớ chung cho cả hai hợp đồng, như mục 15 kế hoạch. Mặc định nghe ở `127.0.0.1:7001`. Đọc `X-Device-Id`, `X-Shop-Id` do cổng API thêm vào; từ chối lời gọi thiếu chúng (chỉ được gọi tới qua cổng API).
- [ ] Đường của trang mua vé (`/pos/...`): danh sách gói, tình trạng (kèm độ lệch giờ máy chủ), tạo đơn (chuyển khoản hay tiền mặt), xem đơn, chuyển sang tiền mặt, làm mới mã, khách rời màn, iPad báo trạng thái, kênh báo liền tay (`order` cho đơn của iPad đó, `status`, `reset`, ping mỗi 15 giây).
- [ ] Đường của bảng nhân viên (`/staff/...`): tình trạng, danh sách gói, đơn trong ngày, xem đơn, đã thu, cấp vé, đã xử lý, hủy, hiện mã PIN, tạo vé tay, danh sách iPad, đưa iPad về màn chờ, kênh báo liền tay (`order`, `status`, `device`, ping).
- [ ] Mã đơn và số thứ tự theo máy chủ giả của hai trang (mã `D` + số, số thứ tự `A` + số, không trùng). Mã PIN: 6 chữ số ngẫu nhiên từ `crypto/rand`, chỉ nằm trong câu trả lời bàn giao, không bao giờ nằm trong nhật ký, danh sách hay kênh báo liền tay.
- [ ] Đơn chuyển khoản tự trả tiền sau `autoPaySeconds` (mặc định 8). Đơn tiền mặt chờ "Đã thu".
- [ ] Bài kiểm: mọi câu trả lời của mọi đường khớp schema trong `shared-contracts/schemas/` (đọc tệp ngay trong repo); trọn luồng tiền mặt (iPad tạo đơn, nhân viên bấm đã thu, iPad nhận sự kiện `order` có vé); luồng chuyển khoản (tự trả tiền); lệnh về màn chờ chỉ tới đúng iPad được chọn; mã PIN không bao giờ hiện ngoài phần bàn giao.

**Commit:** "Fake payment service for local end-to-end runs".

## Giai đoạn 7. Hai trang lấy khóa từ đường link, và bài kiểm đầu cuối

- [ ] Trang mua vé (`web/customer-portal/pos/src/storage.ts` và chỗ khởi động trong `src/main.tsx`): lúc bật, nếu địa chỉ có `key=` khớp `^ccd_[A-Za-z0-9_-]{43}$` thì cất vào `pos.deviceKey`, rồi xóa `key` khỏi địa chỉ bằng `history.replaceState` trước khi làm bất cứ gì khác. Giá trị sai thì xóa đi và bỏ qua. Không bao giờ ghi nó ra nhật ký. Có bài kiểm nhỏ.
- [ ] Bảng nhân viên: làm y vậy trong `web/staff-portal/`, khóa cất ở `staff.deviceKey`. Có bài kiểm nhỏ.
- [ ] Cả hai trang vẫn qua `npm run check` và bài kiểm trên trình duyệt của riêng chúng (`npm run e2e`).
- [ ] `scripts/dev-up.sh`: dựng hai trang với `VITE_POS_API=/api/payment/pos` và `VITE_STAFF_API=/api/payment/staff` vào `api-gateway/dist/pos` và `api-gateway/dist/staff`; dựng hai chương trình Go; tạo một tệp thiết bị dùng một lần trong `api-gateway/dist/` với một khóa `pos-ipad` và một khóa `staff-pc`; bật thanh toán giả và cổng API (cổng 8080, danh sách CORS để trống); in hai đường link; bấm Ctrl+C thì tắt cả hai.
- [ ] `e2e/flow.spec.ts` (Playwright, Chromium; trang mua vé ở cỡ iPad nằm ngang, bảng nhân viên ở 2560×1440, hai trang trong cùng một bài): bật đúng như kịch bản trên (một `globalSetup` dùng lại các bước của kịch bản), rồi:
  1. mở link có `key=` thì khóa biến khỏi thanh địa chỉ;
  2. luồng tiền mặt: mua một gói ở trang mua vé, trả tiền mặt; đơn hiện trong cột "Cần xử lý" của bảng nhân viên; bấm "Đã thu" rồi xác nhận; trang mua vé chuyển sang màn có vé;
  3. luồng chuyển khoản: mua bằng chuyển khoản; trang mua vé tự chuyển sang màn có vé; bảng nhân viên hiện đơn "Đã trả";
  4. bấm "Đưa iPad về màn chờ" trên bảng nhân viên thì trang mua vé về màn chờ;
  5. khóa đã thu hồi: trang mua vé hiện màn chưa được cấp quyền.
- [ ] `api-gateway/e2e` có lệnh `npm run e2e`.

**Kiểm:** các bước kiểm Go, `npm run check` ở cả hai thư mục trang, `npm run e2e` của cả hai trang, và `npm run e2e` trong `api-gateway/e2e`.

**Commit:** "Pages take their device key from a link; end-to-end flow through the gateway".

## Giai đoạn 8. Docker, README, bàn giao

- [ ] `Dockerfile`: dựng nhiều tầng, dựng bằng ảnh Go 1.27, chạy trên ảnh tối giản bằng người dùng không phải root; chỉ chứa cổng API (không chứa thanh toán giả); tệp cấu hình và tệp thiết bị gắn từ ngoài vào.
- [ ] `README.md` (tiếng Việt) và `README.en.md` (tiếng Anh), khớp nhau: cổng API làm gì, chạy thử (`scripts/dev-up.sh`, hai đường link), lệnh quản lý khóa, các trường cấu hình, giới hạn, lỗi, link tới hợp đồng và kế hoạch, các phiên bản đang dùng.
- [ ] Báo cáo bàn giao bằng tiếng Anh trong tin nhắn cuối, theo mẫu bên dưới.

**Kiểm lần cuối:** mọi bước kiểm của giai đoạn 7 qua trên một bản lấy mới từ GitHub.

**Commit:** "Gateway Dockerfile, README and handover".

---

## Thế nào là xong

- [ ] Đánh dấu hết các ô từ giai đoạn 0 tới 8.
- [ ] Qua hết các bước kiểm Go, bước kiểm và bài kiểm trên trình duyệt của cả hai trang, và bài kiểm đầu cuối.
- [ ] Không có khóa, mã băm khóa hay mã PIN nào trong repo, nhật ký hay ảnh chụp bài kiểm.
- [ ] Hợp đồng của cổng API nằm trong `shared-contracts`, đủ hai thứ tiếng.
- [ ] Không đụng thư mục nào ngoài quy tắc 3.

## Mẫu báo cáo bàn giao

```
Branch: api-gateway, last commit <hash>
Phases done: 0–8 (or which phase you stopped after)

Checks
- gofmt / go vet / go test -race: <result, number of tests>
- ticket page: npm run check <result>, npm run e2e <passed/failed/skipped per project>
- staff board: npm run check <result>, npm run e2e <passed/failed/skipped per project>
- api-gateway/e2e: <passed/failed>
- docker build: <result or "Docker not installed">

What differs from the plan, and why
- ...

Questions for the PO
- ...
```
