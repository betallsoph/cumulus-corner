# Các bước làm: Bảng nhân viên, phần 1 (đơn mua vé và iPad ở cửa)

Tệp này dành cho agent viết code. Làm theo đúng thứ tự các giai đoạn; tick hết các ô của một giai đoạn rồi mới qua giai đoạn sau.

- Kế hoạch (làm cái gì, vì sao): [`03-bang-nhan-vien.md`](03-bang-nhan-vien.md). Tệp này chỉ nói làm thế nào. Hai tệp lệch nhau thì theo tệp kế hoạch và ghi chỗ lệch vào báo cáo.
- Bản tiếng Anh: [`03-bang-nhan-vien-implement.en.md`](03-bang-nhan-vien-implement.en.md) và [`03-bang-nhan-vien.en.md`](03-bang-nhan-vien.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit. Hai bản lệch nhau thì theo bản tiếng Việt (đề xuất).
- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`.
- Trang mua vé (`web/customer-portal/pos/`) là mẫu để làm theo: cùng công cụ, cùng cách xếp thư mục, cùng cách viết hợp đồng, máy chủ giả, bộ đọc kênh liền tay và bài kiểm. Chỗ nào tệp này ghi "như trang mua vé" thì mở tệp tương ứng bên đó mà làm theo.

---

## Quy tắc cho agent

1. **Không tự nghĩ thêm tính năng.** Chỉ làm những gì kế hoạch ghi. Chỗ nào kế hoạch không nói thì chọn cách đơn giản nhất và ghi thành câu hỏi trong báo cáo bàn giao.
2. **Không đổi chỗ nào ghi "Đã chốt".** Chỗ "Đề xuất" thì làm theo đề xuất, nhưng mọi con số để ở `src/config.ts`, mọi câu chữ để ở `src/copy.ts`.
3. **Không emoji, không biểu tượng** ở bất cứ đâu (docx 13.7), kể cả mũi tên hay dấu tick vẽ bằng hình. Chỉ có chữ.
4. **Không viết cứng câu chữ trong giao diện**; mọi chữ nhân viên thấy đều lấy từ `src/copy.ts`.
5. **Không sửa** gì trong `docs/`, không sửa tệp `.docx` nào, không đụng trang mua vé, trang gửi ảnh nền, hay thư mục nào khác ngoài `shared-contracts/` và `web/staff-portal/`. Repo roomio chỉ được đọc.
6. **Thư viện:** chỉ dùng các gói ghi ở giai đoạn 2. Cần gói khác thì dừng lại, ghi lý do vào báo cáo.
7. **Git:** làm trên nhánh `staff-board`. Tạo nhánh từ `origin/main` (từ 17/12 main đã có `shared-contracts/` và trang mua vé). Mỗi giai đoạn một commit, lời commit tiếng Anh. Xong mỗi giai đoạn thì đẩy `staff-board` lên GitHub (đẩy thường, không bao giờ đẩy đè). Không gộp vào nhánh nào.
8. **Từ giai đoạn 2 trở đi, xong giai đoạn nào thì `npm run check` phải qua.** Hỏng thì sửa; không bao giờ bỏ qua, nới lỏng hay xóa bài kiểm.
9. **Ngôn ngữ:** code, comment, tên biến và hàm, tên bài kiểm, lời commit và báo cáo viết tiếng Anh. README và tài liệu hợp đồng có hai bản: tên gốc là tiếng Việt, tệp đuôi `.en.md` là tiếng Anh, khớp từng mục, mỗi tệp mở đầu bằng đường dẫn tới tệp kia. Chữ hiện cho nhân viên chỉ có tiếng Việt, nằm trong `src/copy.ts`.
10. **Không bao giờ để mã PIN** trong danh sách, kênh liền tay, bộ nhớ trình duyệt, nhật ký hay ảnh chụp của bài kiểm. PIN chỉ nằm trong một `Handover` lúc hộp đưa vé đang mở.

## Công cụ

- Node 22.12 trở lên, npm.
- Trình duyệt để kiểm: Playwright với Chromium (máy quầy chạy Chrome hoặc Edge, cả hai đều là Chromium).

## Cây thư mục khi xong

```
shared-contracts/
├── README.md, README.en.md      thêm các tệp của bảng nhân viên vào danh sách
├── api/
│   ├── staff.md                 (mới) hợp đồng API phía nhân viên, tiếng Việt
│   ├── staff.en.md              (mới) bản tiếng Anh
│   └── staff.openapi.yaml       (mới) bản Swagger, OpenAPI 3.1, tiếng Anh
└── schemas/
    └── staff.schema.json        (mới) StaffStatus, StaffOrder, Payment, HistoryEntry, Handover, DeviceStatus, NoteRequest, ManualTicketRequest

web/staff-portal/
├── docs/README.md               (đã có, rỗng; để nguyên)
├── README.md                    tiếng Việt
├── README.en.md                 tiếng Anh
├── .env.example
├── index.html
├── package.json, package-lock.json
├── playwright.config.ts
├── tsconfig*.json
├── vite.config.ts
├── public/
│   ├── fonts/GoogleSansOTF/     chép từ trang mua vé
│   └── robots.txt
├── scripts/
│   └── check-size.mjs
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── config.ts                mọi con số tạm (mục 11 kế hoạch)
│   ├── copy.ts                  mọi câu chữ nhân viên thấy, tiếng Việt
│   ├── format.ts                tiền, giờ, đã chờ bao lâu, chia nhóm PIN
│   ├── clock.ts                 độ lệch giờ máy chủ
│   ├── storage.ts               chỉ staff.deviceKey
│   ├── orders.ts                tên trạng thái, nhóm, sắp xếp, thao tác nào hợp lệ
│   ├── shortcuts.ts             phím tắt
│   ├── api/
│   │   ├── types.ts
│   │   ├── errors.ts
│   │   ├── client.ts
│   │   ├── sse.ts
│   │   ├── index.ts             chọn máy chủ thật hay giả
│   │   └── mock/
│   │       ├── server.ts
│   │       ├── scenarios.ts
│   │       ├── seed.ts          dựng một ngày đơn giống thật
│   │       └── Panel.tsx        bảng giả lập (&panel=1)
│   ├── state/
│   │   └── useBoard.ts          đơn, iPad, tình trạng, kết nối; kênh liền tay và gọi lại định kỳ khi mất kênh
│   ├── components/              TopBar, NeedsActionColumn, OrdersTable, StatusFilters, DeviceColumn, OrderDetail, ConfirmDialog, HandoverDialog, ManualTicketDialog, StatusLabel, MockBanner
│   └── styles/
│       ├── roomio-layout.css    bản chép y từng byte tệp của trang mua vé
│       └── global.css
├── tests/
│   ├── unit/
│   ├── contract/
│   └── integration/
└── e2e/
```

---

## Giai đoạn 0. Đọc trước

- [ ] Đọc hết `docs/plans/03-bang-nhan-vien.md` (hoặc bản `.en.md`).
- [ ] Đọc mục 12 của `docs/plans/02-trang-mua-ve.md` và hợp đồng của trang mua vé `shared-contracts/api/pos.md`.
- [ ] Đọc lướt phần code trang mua vé sẽ làm theo: `src/api/` (client, sse, mock), `src/config.ts`, `src/format.ts`, `src/clock.ts`, `src/useDocumentTapFeedback.ts`, `src/tap-target.ts`, `src/styles/`, `tests/contract/`, `playwright.config.ts`, `scripts/check-size.mjs`.
- [ ] Tạo nhánh `staff-board` (quy tắc 7).

**Xong khi:** giải thích được ba cột, 7 thao tác, bảng trạng thái ở mục 5 kế hoạch và danh sách kịch bản.

## Giai đoạn 1. Hợp đồng trong shared-contracts

- [ ] `shared-contracts/schemas/staff.schema.json`: mọi kiểu ở mục 8.2 kế hoạch, JSON Schema 2020-12, `$id` là `staff.schema.json`, `additionalProperties: false`. Dùng lại `pos.schema.json` (`PosStatus`, `OrderStatus`, `Screen`, `ErrorBody`) và `common.schema.json` (`Lang`) bằng `$ref`. Trường giờ dùng `"format": "date-time"`. `Handover.pin` khớp `^[0-9]{6}$`. `StaffOrder` **không** có `pin` ở đâu hết. `NoteRequest.note` có `minLength: 1` và `maxLength: 200`.
- [ ] `shared-contracts/api/staff.md` (tiếng Việt, lấy từ mục 8 bản kế hoạch tiếng Việt) và `staff.en.md` (tiếng Anh, lấy từ mục 8 bản kế hoạch tiếng Anh), dòng đầu ghi "Bản đề xuất, chờ chốt khi làm api-gateway và payment", mỗi tệp mở đầu bằng đường dẫn tới tệp kia.
- [ ] `shared-contracts/api/staff.openapi.yaml`: OpenAPI 3.1, tiếng Anh, `$ref` tới các tệp schema, không chép lại kiểu. Có đủ các trả lời 409 `invalid_state`.
- [ ] `shared-contracts/README.md` và `README.en.md`: thêm các tệp mới vào danh sách.

**Kiểm:** mọi tệp JSON và YAML đọc được.

**Commit:** "Add staff board API contract to shared-contracts".

## Giai đoạn 2. Dựng khung

- [ ] Trong `web/staff-portal/` tạo dự án Vite React TypeScript ngay tại chỗ (giữ `docs/README.md` đã có). Bỏ đồ thừa của mẫu.
- [ ] `package.json`: `"name": "@cumulus-corner/staff-board"`, `"private": true`, `"description": "Staff board at the shop counter"`, `"engines": { "node": ">=22.12.0" }`. Các lệnh giống trang mua vé: `dev`, `build`, `preview`, `typecheck`, `lint`, `test`, `size`, `e2e`, `check`.
- [ ] Gói được dùng:
  - Chạy: `react`, `react-dom`.
  - Phát triển: `vite`, `@vitejs/plugin-react`, `typescript`, ESLint của mẫu, `vitest`, `ajv`, `ajv-formats`, `@playwright/test`, `yaml` (để bài kiểm đọc tệp OpenAPI).
  - Giao diện: `tailwindcss` và `@tailwindcss/vite` đúng bản `4.3.3` (không có dấu mũ), như trang mua vé.
  - Không được dùng: thư viện chuyển trang, quản lý trạng thái, đa ngôn ngữ, bộ thành phần giao diện, bảng, ngày giờ hay biểu tượng.
- [ ] `vite.config.ts`: `base: "./"`, `server.host: true`, `server.port: 5174` (trang mua vé dùng 5173).
- [ ] `tsconfig`: bật `strict`, cho đọc tệp JSON.
- [ ] `index.html`: `<html lang="vi">`, `<title>Bảng nhân viên · Cumulus Corner</title>`, `<meta name="robots" content="noindex">`. Không khóa phóng to (đây là trang cho máy tính).
- [ ] `public/robots.txt`: chặn hết. Chép `public/fonts/GoogleSansOTF/` từ trang mua vé.
- [ ] `.env.example`: comment "Staff API base address via api-gateway (not built yet). Leave empty to run on mock data." và `VITE_STAFF_API=`.
- [ ] `src/styles/roomio-layout.css`: chép y từng byte tệp `web/customer-portal/pos/src/styles/roomio-layout.css`. Chép nguyên `useDocumentTapFeedback.ts` và `tap-target.ts` từ trang mua vé. Thêm bài kiểm báo hỏng nếu ba tệp này khác bản bên trang mua vé (giữ khớp nhau cho tới khi có gói giao diện dùng chung, docx 13.1).
- [ ] `scripts/check-size.mjs`, bản tạm: chỉ in kích thước.

**Kiểm:** `npm install`, `npm run dev` mở ở cổng 5174, `npm run check` qua.

**Commit:** "Scaffold the staff board (Vite, React, TypeScript, roomio styles)".

## Giai đoạn 3. Phần nền, chưa có giao diện

Tệp nào cũng có bài kiểm trong `tests/unit/`.

- [ ] `src/config.ts`: đúng mục 11 kế hoạch, mỗi giá trị một comment tiếng Anh ghi "proposed, not decided".
- [ ] `src/copy.ts`: mọi nhãn và câu chữ có trong kế hoạch (mục 4 tới 8), tiếng Việt. Kiểm: không chuỗi rỗng, không emoji (`\p{Extended_Pictographic}`).
- [ ] `src/format.ts`: `money(vnd)` (`99000` ra `99.000đ`), `clockTime(iso)` (24 giờ, giờ `Asia/Ho_Chi_Minh`), `clockTimeSeconds(iso)`, `waitedFor(fromIso, nowMs)` ("3 phút", "1 giờ 5 phút"), `pinGrouped(pin)` (`482 913`).
- [ ] `src/clock.ts`: độ lệch giờ máy chủ lấy từ `StaffStatus.serverTime`, như trang mua vé.
- [ ] `src/storage.ts`: đọc `staff.deviceKey`; bộ nhớ trình duyệt lỗi thì coi như trống. Không lưu gì khác.
- [ ] `src/orders.ts`, hàm thuần:
  - `statusLabel(status)` theo mục 5 kế hoạch.
  - `statusGroup(status)`: cần làm / xong / đã kết thúc / lỗi, để tô màu nhãn như mục 10 kế hoạch.
  - `validActions(order)`: đúng hai cột "Việc chính" và "Việc khác" ở mục 5 cộng cột "Ai được bấm" ở mục 6. Kiểm mọi trạng thái, có vé và chưa có vé.
  - `needsActionSort(orders)`: `createdAt` cũ nhất lên trước. `todaySort(orders)`: mới nhất lên trước.
  - `filterOrders(orders, status | "all", query)`: tìm mã đơn không phân biệt hoa thường, bỏ qua khoảng trắng.
  - `reasonText(order)` cho thẻ "Cần xử lý".

**Kiểm:** `npm run check` qua.

**Commit:** "Staff board foundations: config, copy, formatting, order rules".

## Giai đoạn 4. Lớp gọi máy chủ

- [ ] `src/api/types.ts`: các kiểu ở mục 8.2 kế hoạch, khớp `staff.schema.json`.
- [ ] `src/api/errors.ts`: đổi mã HTTP và `error.code` ra các trường hợp ở mục 8.1 kế hoạch.
- [ ] `src/api/client.ts`: mọi đường gọi ở mục 8.3; gửi `Authorization: Device <khóa>` nếu có khóa; địa chỉ gốc lấy từ `VITE_STAFF_API`.
- [ ] `src/api/sse.ts`: bộ đọc kênh liền tay bằng `fetch`, như trang mua vé; các sự kiện `order`, `device`, `status`, `catalog` và `: ping`; luật im lặng và nối lại ở mục 8.4, số lấy từ `src/config.ts`.
- [ ] `src/api/mock/seed.ts`: dựng một ngày giống thật cho từng kịch bản: mã đơn kiểu `D417`, tiệm `DL01`, gói lấy từ `shared-contracts/data/packages.json`, số tiền bằng giá gói trừ đơn sai số tiền, `payments` khớp với trạng thái, lịch sử theo đúng thứ tự giờ, số Zalo đã che giữa, khoảng một phần ba đơn không có số Zalo.
- [ ] `src/api/mock/server.ts`: làm đủ mọi đường gọi và kênh liền tay ngay trong bộ nhớ, đúng luật "Cần xử lý" ở mục 5, luật 409 ở mục 8.3, cấp vé (số thứ tự `A001`, `A002`..., PIN 6 số ngẫu nhiên), ghi lịch sử, giả iPad báo trạng thái (đổi màn theo thời gian; mất kết nối sau `mockDeviceOfflineSec`), xử lý `reset` (`resetPending` cho tới khi iPad giả "nhận", rồi màn thành `idle`). Dùng `setTimeout` để bài kiểm tua được bằng đồng hồ giả.
- [ ] `src/api/mock/scenarios.ts`: đủ 11 kịch bản ở mục 9 kế hoạch.
- [ ] `src/api/index.ts`: có `VITE_STAFF_API` thì dùng máy chủ thật, không có thì dùng máy chủ giả với `?demo=`. Bản dựng thật không được chứa code máy chủ giả (nạp động hoặc chọn lúc dựng, như trang mua vé).
- [ ] `src/state/useBoard.ts`: tải tình trạng, danh sách gói, đơn và iPad; áp sự kiện liền tay; mất kênh thì cứ `pollWhileDisconnectedSec` giây gọi lại; cho biết tình trạng kết nối và giờ cập nhật lần cuối.
- [ ] Bài kiểm:
  - `tests/contract/`: mọi trả lời và sự kiện của máy chủ giả đều khớp `staff.schema.json`; đường gọi nào có trong `staff.md` thì có trong `staff.openapi.yaml` và ngược lại; mọi `$ref` đều trỏ tới chỗ có thật; không trả lời hay sự kiện nào có trường tên `pin`, trừ `Handover`.
  - `tests/integration/`: gọi máy chủ qua một `fetch` giả: phần đầu gửi đi, mọi trường hợp lỗi ở mục 8.1, đọc kênh liền tay, giờ nối lại và luật im lặng với đồng hồ giả.
  - Bài kiểm cho máy chủ giả: kịch bản nào cũng ra đúng tình huống đã ghi; thao tác nào cũng đổi đơn đúng như mục 6; các trường hợp 409.

**Kiểm:** `npm run check` qua.

**Commit:** "Staff board server layer: API client, live channel, mock server and scenarios".

## Giai đoạn 5. Giao diện

Theo mục 4, 6, 7 và 10 kế hoạch. Dùng các lớp roomio trong `roomio-layout.css` (nút, nút trắng, thẻ, tab cho hàng nút lọc, khung cửa sổ cho các hộp, kiểu nhãn cho trạng thái). Cỡ của roomio, chữ thường tối thiểu 16px.

- [ ] `TopBar`: tiệm, ngân hàng, hàng chờ, đồng hồ máy chủ (nhảy từng giây theo `clock.ts`), dòng kết nối, nút "Tạo vé tay".
- [ ] `NeedsActionColumn`: thẻ theo mục 4 ý 1; thời gian chờ chuyển đỏ khi quá `waitingWarnMin`; chọn thẻ bằng bàn phím.
- [ ] `OrdersTable` và `StatusFilters`: mục 4 ý 2; số đơn theo từng trạng thái; ô tìm.
- [ ] `DeviceColumn`: mục 4 ý 3 và mục 7; hiện "Đã gửi lệnh, chờ iPad nhận" khi `resetPending`.
- [ ] `OrderDetail`: khung chi tiết ở mục 6.
- [ ] `ConfirmDialog`: một thành phần dùng cho mọi thao tác; có ô ghi chú khi thao tác cần (nút xác nhận bị khóa tới khi có ghi chú); báo lỗi từ máy chủ ngay trong hộp (mục 8.1).
- [ ] `HandoverDialog`: mục 6; PIN chia nhóm; đóng hộp thì xóa PIN khỏi bộ nhớ.
- [ ] `ManualTicketDialog`: mục 6; nút gói tô đúng màu theo bậc như trang mua vé (chép ý bảng bậc ra màu từ `src/packageTier.ts` của trang mua vé).
- [ ] `MockBanner`: "Đang chạy thử bằng dữ liệu giả" khi chạy bằng dữ liệu giả, như trang mua vé.
- [ ] `shortcuts.ts`: phím tắt ở mục 4; không chạy khi đang gõ trong ô nhập.
- [ ] Lỗi 401 thì che cả bảng bằng câu ở mục 8.1.

**Kiểm:** `npm run check` qua; mở `http://localhost:5174/?demo=demo&panel=1` bấm thử bằng tay mọi thao tác.

**Commit:** "Staff board UI: needs-action column, today's orders, door iPads, dialogs".

## Giai đoạn 6. Bài kiểm trên trình duyệt

Chromium, ba cỡ cửa sổ: `desk-2560` (2560×1440), `desk-2048` (2048×1152), `desk-1920` (1920×1080). Dùng đồng hồ của trang để tua thời gian.

- [ ] 1. `demo` mở lên: thanh trên cùng có tiệm, ngân hàng, hàng chờ, đồng hồ nhảy; ba cột có dữ liệu.
- [ ] 2. Cần xử lý: ở `rush`, lý do nào cũng hiện thành thẻ, cũ nhất lên trước; cột cuộn trong cột; trang không có thanh cuộn ngang.
- [ ] 3. Đã thu: xác nhận, hộp đưa vé có số thứ tự và PIN chia nhóm, đơn thành "Đã trả" và rời cột "Cần xử lý"; đóng hộp thì PIN biến khỏi trang.
- [ ] 4. `conflict`: Đã thu bị 409, hộp hiện câu báo đơn vừa thay đổi, đơn được tải lại.
- [ ] 5. Cấp vé cho đơn tiền về trễ và đơn sai số tiền: nút xác nhận bị khóa tới khi gõ ghi chú; hộp đưa vé; lịch sử đơn có ghi chú.
- [ ] 6. Đã xử lý cho đơn chuyển trùng: bắt ghi chú; thẻ rời cột; đơn vẫn là "Chuyển trùng".
- [ ] 7. Hủy: chỉ bấm được ở đúng chỗ mục 6 cho phép; bắt ghi chú; đơn thành "Đã hủy".
- [ ] 8. Hiện mã PIN: hộp đưa vé; lịch sử có thêm "pin_revealed".
- [ ] 9. Tạo vé tay: chọn gói và số người, số tiền bằng giá gói và không sửa được; hộp đưa vé; đơn mới hiện ra với nguồn là vé tay.
- [ ] 10. Tìm: gõ `d 417` ra `D417`; hàng nút lọc đúng số đơn và đúng dòng.
- [ ] 11. iPad: thẻ hiện màn và mã đơn; ở `ipad-offline` thẻ thành "Mất kết nối" sau 15 giây rồi lại "Đang chạy"; "Đưa iPad về màn chờ" hỏi lại trước, hiện đang chờ, rồi màn iPad thành "Màn chờ".
- [ ] 12. `two-ipads`: hai thẻ, bấm về màn chờ chỉ ảnh hưởng iPad được chọn.
- [ ] 13. `bank-off`: thanh trên cùng hiện câu ngân hàng gián đoạn màu đỏ.
- [ ] 14. `stream-down`: đơn mới thêm từ bảng giả lập vẫn hiện ra trong vòng `pollWhileDisconnectedSec` giây; thanh trên cùng báo mất kết nối.
- [ ] 15. `hub-down`: thao tác báo "Chưa làm được, thử lại"; máy chủ trở lại thì bảng chạy lại.
- [ ] 16. `unauthorized`: cả bảng bị che bằng câu lỗi 401.
- [ ] 17. `zalo-fail`: dòng đơn có "Gửi Zalo lỗi".
- [ ] 18. Bàn phím: `/` nhảy vô ô tìm; `N` mở tạo vé tay; mũi tên và Enter làm việc chính của thẻ đang chọn qua hộp xác nhận; `Esc` đóng hộp; đang gõ thì phím tắt không chạy.
- [ ] 19. Bố cục ở cả ba cỡ: không gì chồng lên nhau, không có thanh cuộn ngang, nút nào cũng thấy trọn, chữ thường từ 16px.
- [ ] 20. Không emoji, không biểu tượng: không có `svg` hay `img` trong nút, nhãn, thẻ; mọi chữ hiện ra đều lấy từ `copy.ts` (kiểm một danh sách chữ mẫu).
- [ ] 21. An toàn PIN: sau mọi luồng ở trên, `localStorage`, `sessionStorage` và trang (khi không có hộp nào mở) không chứa PIN 6 số nào đã cấp.
- [ ] 22. Ảnh chụp cho báo cáo: mỗi kịch bản ở 2560×1440 và 2048×1152, lưu ở `test-results/screens/`.

**Kiểm:** `npm run check` và `npm run e2e` qua.

**Commit:** "Staff board browser tests".

## Giai đoạn 7. Kích thước, README, bàn giao

- [ ] `scripts/check-size.mjs`: dựng bản thật với `VITE_STAFF_API=/api/payment/staff` ra thư mục riêng; báo hỏng nếu JS nạp lúc đầu quá 120KB hoặc CSS quá 20KB sau khi nén gzip, hoặc bản thật còn chữ của dải báo dữ liệu giả; in kích thước.
- [ ] `README.md` (tiếng Việt) và `README.en.md` (tiếng Anh), khớp nhau, theo kiểu README của trang mua vé: bảng này làm gì (phần 1), chạy thử (`npm install`, `npm run dev`, mở `http://localhost:5174/?demo=demo&panel=1`), bảng kịch bản, phím tắt, đường dẫn tới hợp đồng, con số tạm và câu chữ nằm ở đâu, bản công cụ đã dùng, kích thước đo được, đường dẫn tới mục 12 và 13 kế hoạch.
- [ ] Viết báo cáo bàn giao tiếng Anh trong tin nhắn cuối, theo mẫu bên dưới.

**Kiểm lần cuối:** `npm run check` và `npm run e2e` qua trên bản cài sạch.

**Commit:** "Staff board README, size budget and handover".

---

## Thế nào là xong

- [ ] Tick hết các ô ở giai đoạn 0 tới 7.
- [ ] `npm run check` và `npm run e2e` qua.
- [ ] Ba cột, đủ 7 thao tác, khung chi tiết và ba hộp chạy được bằng dữ liệu giả.
- [ ] Đủ 11 kịch bản và bảng giả lập.
- [ ] Không có PIN ngoài `Handover` (bài 21).
- [ ] Không emoji, không biểu tượng; mọi câu chữ ở `copy.ts`; mọi con số tạm ở `config.ts`.
- [ ] Hợp đồng nằm trong `shared-contracts`; bài kiểm hợp đồng qua.
- [ ] `roomio-layout.css`, `useDocumentTapFeedback.ts` và `tap-target.ts` giống hệt bản bên trang mua vé.
- [ ] Không đụng thư mục nào ngoài `shared-contracts/` và `web/staff-portal/`.

## Mẫu báo cáo bàn giao

Báo cáo viết bằng tiếng Anh theo mẫu ở bản tiếng Anh; dưới đây là nội dung mẫu bằng tiếng Việt để PO đọc.

```
Bảng nhân viên phần 1: xong / chưa xong

Đã làm:
- ...

Chạy thử:
- cd web/staff-portal && npm install && npm run dev, mở http://localhost:5174/?demo=demo&panel=1

Kết quả kiểm:
- npm run check: qua (... bài)
- npm run e2e: qua (... bài, 3 cỡ cửa sổ)
- Kích thước: JS ... KB, CSS ... KB (gzip)

Ảnh chụp màn: test-results/screens/ (gửi kèm)

Chỗ khác kế hoạch, và vì sao:
- ...

Câu hỏi cho PO (chỗ kế hoạch không nói, và tạm làm thế nào):
- ...

git log origin/staff-board --oneline -10
```
