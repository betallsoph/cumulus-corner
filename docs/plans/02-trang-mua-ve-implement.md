# Các bước làm: Trang mua vé trên iPad ở cửa

Tệp này dành cho agent làm code. Làm đúng thứ tự từng giai đoạn, xong giai đoạn nào thì tick hết ô của giai đoạn đó rồi mới sang giai đoạn sau.

- Kế hoạch (làm cái gì, vì sao): [`02-trang-mua-ve.md`](02-trang-mua-ve.md). Tệp này chỉ nói làm thế nào. Hai tệp lệch nhau thì theo tệp kế hoạch, và ghi chỗ lệch vào báo cáo.
- Bản tiếng Anh: [`02-trang-mua-ve-implement.en.md`](02-trang-mua-ve-implement.en.md) và [`02-trang-mua-ve.en.md`](02-trang-mua-ve.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit. Hai bản lệch nhau thì theo bản tiếng Việt (đề xuất).
- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`.

---

## Quy tắc cho agent

1. **Không tự nghĩ thêm tính năng.** Chỉ làm những gì kế hoạch ghi. Gặp chỗ kế hoạch không nói tới thì chọn cách đơn giản nhất, không đổi luồng của khách, và ghi thành câu hỏi trong báo cáo bàn giao.
2. **Không đổi chỗ "Đã chốt".** Chỗ "Đề xuất" thì làm theo đề xuất, nhưng con số phải nằm trong `src/config.ts`, câu chữ phải nằm trong `src/i18n.ts`.
3. **Không emoji, không biểu tượng** ở bất kỳ đâu trên trang (docx 13.7). Kể cả mũi tên, dấu tick vẽ bằng hình. Chỉ dùng chữ.
4. **Không có chữ nào viết thẳng trong giao diện**; mọi chữ khách thấy đều đi qua `t()` của `src/i18n.ts`.
5. **Không sửa** `docs/cumulus-plan-context-global.docx`, trang gửi ảnh nền, hay thư mục khác ngoài những thư mục kể trong tệp này.
6. **Thư viện:** chỉ dùng những gói trong danh sách ở giai đoạn 2. Cần thêm gói khác thì dừng lại, ghi lý do vào báo cáo.
7. **Git:** làm trên nhánh riêng, đề xuất tên `pos-page`. Mỗi giai đoạn một commit, lời commit bằng tiếng Anh ghi rõ làm gì. Đẩy lên GitHub và gộp vào `main` thì theo lời PO dặn lúc giao việc; PO không dặn thì không đẩy, không gộp.
8. **Xong mỗi giai đoạn phải chạy `npm run check` không lỗi** (từ giai đoạn 2 trở đi). Lỗi thì sửa, không bỏ qua bài kiểm tra, không tắt bài kiểm tra.
9. **Ngôn ngữ** (PO chốt 15/12): code, comment trong code, tên biến, tên hàm, lời commit, báo cáo bàn giao viết tiếng Anh. Tài liệu riêng của từng phần (README, hợp đồng API, tệp kế hoạch) có hai bản: tệp tên gốc là tiếng Việt, tệp thêm đuôi `.en.md` là tiếng Anh, khớp từng mục. Chữ hiện cho khách vẫn theo `src/i18n.ts` (tiếng Việt và tiếng Anh).
10. **Giao diện chép từ roomio**, không tự nghĩ (kế hoạch mục 4, phần "Giao diện chung"). Repo roomio chỉ đọc, không sửa gì trong đó.

## Công cụ

- Node 22.12 trở lên, npm (giống trang gửi ảnh nền, không dùng pnpm cho trang này).
- Trình duyệt kiểm thử: Playwright với WebKit (gần Safari của iPad nhất). Máy không tải được WebKit thì dùng Chromium với cùng kích thước màn hình, và ghi rõ trong báo cáo.

## Cây thư mục khi xong

```
shared-contracts/
├── README.md                    (mới) giải thích các thư mục, tiếng Việt
├── README.en.md                 (mới) bản tiếng Anh
├── api/
│   ├── pos.md                   (mới) hợp đồng API của trang mua vé, tiếng Việt
│   ├── pos.en.md                (mới) bản tiếng Anh
│   └── pos.openapi.yaml         bản Swagger của cùng hợp đồng
├── data/
│   └── packages.json            (mới) bảng 5 gói
└── schemas/
    ├── common.schema.json       (mới) Text, Lang
    ├── package.schema.json      (mới) Package, Catalog
    └── pos.schema.json          (mới) PosStatus, Order, CreateOrderRequest, Heartbeat, ErrorBody

web/customer-portal/pos/
├── README.md                    tiếng Việt
├── README.en.md                 tiếng Anh
├── .env.example
├── index.html
├── package.json
├── package-lock.json
├── playwright.config.ts
├── tsconfig*.json
├── vite.config.ts
├── public/
│   ├── manifest.webmanifest
│   ├── robots.txt
│   └── samples/                 ảnh mẫu tạm (4 ô màu có chữ)
├── scripts/
│   └── check-size.mjs
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── config.ts                mọi con số tạm
│   ├── i18n.ts                  mọi câu chữ, vi và en
│   ├── format.ts                tiền, giờ, đồng hồ, số điện thoại, PIN
│   ├── phone.ts                 kiểm tra và đổi dạng số điện thoại
│   ├── clock.ts                 giờ máy chủ
│   ├── storage.ts               pos.currentOrderId, pos.deviceKey
│   ├── api/
│   │   ├── types.ts             kiểu theo hợp đồng
│   │   ├── errors.ts
│   │   ├── client.ts            gọi máy chủ thật
│   │   ├── sse.ts               đọc kênh báo liền tay
│   │   ├── index.ts             chọn thật hay giả
│   │   └── mock/
│   │       ├── server.ts        máy chủ giả
│   │       ├── scenarios.ts     các kịch bản
│   │       └── Panel.tsx        bảng giả lập (&panel=1)
│   ├── flow/
│   │   ├── flow.ts              bộ điều khiển luồng, hàm thuần
│   │   ├── effects.ts           chạy các việc bộ điều khiển yêu cầu
│   │   └── useFlow.ts           gắn vào React
│   ├── components/              Button, StepBar, LangToggle, QrCode, Keypad, Countdown, IdleWarning, AutoReturn, MockBanner
│   ├── screens/                 Idle, Package, Info, Payment, Done, Cash, Counter, Paused
│   └── styles/
│       └── global.css
├── tests/
│   ├── unit/
│   ├── contract/
│   └── integration/
└── e2e/
```

---

## Giai đoạn 0. Đọc trước

- [ ] Đọc hết `docs/plans/02-trang-mua-ve.md`.
- [ ] Đọc trong docx các mục 7.1, 7.6, 8, 9.3, 13.1, 13.2, 13.3, 13.5, 13.6, 13.7. Không có công cụ đọc docx thì đọc kế hoạch là đủ, kế hoạch đã trích đủ.
- [ ] Đọc trang gửi ảnh nền `web/customer-portal/upload/` để theo cùng cách làm: `README.md`, `src/scripts/api.ts` (hợp đồng ghi đầu tệp, dữ liệu giả chọn bằng tham số trên địa chỉ), `src/i18n.ts`, `src/styles/global.css` (bảng màu).
- [ ] Tạo nhánh `pos-page`.

**Xong khi:** hiểu 5 màn chính, 3 màn phụ, lớp nhắc, hợp đồng API, danh sách kịch bản.

## Giai đoạn 1. Hợp đồng trong shared-contracts

- [ ] `shared-contracts/schemas/common.schema.json`: `Lang` (`"vi" | "en"`), `Text` (`{ vi, en }`, cả hai bắt buộc, không rỗng). JSON Schema bản 2020-12. `$id` là tên tệp, ví dụ `"$id": "common.schema.json"`.
- [ ] `shared-contracts/schemas/package.schema.json`: `Package` và `Catalog` đúng mục 8.2 kế hoạch. `additionalProperties: false`. `priceVnd` là số nguyên dương. `poses`, `maxPeople` là số nguyên dương hoặc `null`.
- [ ] `shared-contracts/schemas/pos.schema.json`: các kiểu còn lại của mục 8.2 trong `$defs`, cộng `ErrorBody` (`{ error: { code, message } }`). Các trường giờ dùng `"format": "date-time"`. `pin` khớp `^[0-9]{6}$`. `zaloPhone` khớp `^84[0-9]{9}$` hoặc `null`.
- [ ] `shared-contracts/data/packages.json`: đúng dạng `Catalog` (`{ "packages": [...] }`), số liệu chép đúng bảng mục 8.7 kế hoạch, không thêm bớt.
- [ ] `shared-contracts/api/pos.md` (tiếng Việt) và `pos.en.md` (tiếng Anh, chép từ mục 8 của bản tiếng Anh kế hoạch): chép mục 8 kế hoạch (8.1 tới 8.6) thành tài liệu hợp đồng, đầu tệp ghi "Bản đề xuất, chờ chốt khi làm api-gateway và payment". Từ đây hợp đồng lấy tệp này làm gốc.
- [ ] `shared-contracts/api/pos.openapi.yaml`: bản Swagger của cùng hợp đồng (PO bảo làm). Dùng OpenAPI 3.1 (bản này đọc được JSON Schema 2020-12), dẫn tới các tệp trong `shared-contracts/schemas/` bằng `$ref`, không chép lại kiểu dữ liệu.
- [ ] `shared-contracts/README.md` và `README.en.md`: vài dòng: `schemas/` là gốc kiểu dữ liệu, `data/` là dữ liệu dùng chung, `api/` là hợp đồng từng trang; tọa độ khung ảnh để ở `layout/` (docx 4.5).

**Kiểm tra:** chưa có dự án Node ở giai đoạn này; bài kiểm tra hợp đồng chạy ở giai đoạn 4. Mở lại từng tệp JSON xem có đúng cú pháp (ví dụ `node -e "JSON.parse(require('fs').readFileSync(process.argv[1]))" <tệp>`).

**Commit:** "Add ticket page API contract and 5-package data to shared-contracts".

## Giai đoạn 2. Khung dự án

- [ ] Trong `web/customer-portal/` chạy `npm create vite@latest pos -- --template react-ts`. Dùng bản ổn định mới nhất lúc làm; ghi số bản của React, Vite, TypeScript, Playwright vào README.
- [ ] Xóa đồ mẫu của Vite (logo, `App.css`, bộ đếm mẫu, ảnh mẫu trong `src/assets`).
- [ ] `package.json`:
  - `"name": "@cumulus-corner/pos-page"`, `"private": true`, `"description": "Self-service ticket page for the door iPad"`, `"engines": { "node": ">=22.12.0" }`.
  - Lệnh: `dev` (`vite --host`), `build` (`tsc -b && vite build`), `preview` (`vite preview --host`), `typecheck`, `lint` (ESLint của mẫu Vite), `test` (`vitest run`), `size` (`node scripts/check-size.mjs`), `e2e` (`playwright test`), `check` (typecheck, lint, test, build, size nối tiếp; dừng ở lỗi đầu tiên).
- [ ] Gói được dùng:
  - Chạy trên trang: `react`, `react-dom`, một thư viện vẽ mã QR nhỏ không kèm gói khác (ví dụ `qrcode-generator`), vẽ ra SVG.
  - Chỉ lúc làm: `vite`, `@vitejs/plugin-react`, `typescript`, ESLint của mẫu, `vitest`, `ajv`, `ajv-formats`, `@playwright/test`.
  - Giao diện: `tailwindcss` và `@tailwindcss/vite`, đúng số bản roomio đang khóa trong `package-lock.json` của roomio.
  - Không dùng: thư viện chuyển trang, thư viện quản lý trạng thái, thư viện đa ngôn ngữ, thư viện giao diện, CSS framework khác ngoài Tailwind ở trên, thư viện biểu tượng.
- [ ] `vite.config.ts`: `base: "./"` (máy chủ đặt ở đường nào cũng chạy), `build.target: "safari16"`, `server.host: true`, `server.port: 5173`.
- [ ] `tsconfig`: bật `strict`. Cho phép import JSON (để đọc `shared-contracts/data/packages.json` và các schema).
- [ ] `index.html`:
  - `<html lang="vi">`, `<title>Cumulus Corner</title>`.
  - `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">`.
  - `<meta name="apple-mobile-web-app-capable" content="yes">`, `<meta name="mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-status-bar-style" content="default">`, `<meta name="theme-color" content="#EDF1EF">`, `<meta name="robots" content="noindex">`.
  - `<link rel="manifest" href="./manifest.webmanifest">`.
- [ ] `public/manifest.webmanifest`: `name` "Cumulus Corner", `short_name` "Mua vé", `display` "standalone", `start_url` "./", `background_color` và `theme_color` "#EDF1EF". Chưa có logo nên chưa có `icons` (ghi vào báo cáo).
- [ ] `public/robots.txt`: chặn hết.
- [ ] `public/samples/`: 4 ảnh tạm (JPEG hoặc SVG, mỗi tệp dưới 100KB), nền các màu trong bảng màu, chữ "Ảnh mẫu 1" tới "Ảnh mẫu 4".
- [ ] `.env.example`: dòng chú thích tiếng Anh "Ticket API base address via api-gateway (not built yet). Leave empty to run on mock data." và `VITE_POS_API=`.
- [ ] `scripts/check-size.mjs` bản tạm: chỉ in dung lượng các tệp trong `dist/`, chưa báo lỗi. Giai đoạn 9 làm đủ.
- [ ] `src/App.tsx` tạm hiện một dòng chữ để `npm run dev` chạy được.

**Kiểm tra:** `npm install`, `npm run dev` mở được, `npm run check` qua (lúc này chưa có bài kiểm tra nào thì `vitest run` phải được cấu hình `passWithNoTests`, hoặc thêm một bài kiểm tra nhỏ).

**Commit:** "Scaffold the ticket page (Vite, React, TypeScript)".

## Giai đoạn 3. Phần nền không có giao diện

Mỗi tệp đi kèm bài kiểm tra trong `tests/unit/`.

- [ ] `src/config.ts`: đúng các tên và giá trị ở mục 5 kế hoạch. Mỗi dòng một comment tiếng Anh ghi nguồn ("docx 13.2: 60 to 90 seconds" hoặc "proposed, not decided").
- [ ] `src/i18n.ts`:
  - Bộ `vi` và bộ `en`, đúng các khóa và câu ở mục 11 kế hoạch.
  - Kiểu TypeScript bắt bộ `en` có đúng các khóa của bộ `vi` (thiếu hay thừa là báo lỗi lúc dịch).
  - Hàm `t(lang, key, vars?)` điền `{tên}`. Thiếu biến thì để nguyên `{tên}` và báo lỗi ra console ở chế độ dev.
  - Bài kiểm tra: hai bộ cùng khóa; không câu nào rỗng; không câu nào chứa emoji (dò bằng `\p{Extended_Pictographic}`); mỗi `{tên}` ở bộ `vi` cũng có ở bộ `en` của cùng khóa.
- [ ] `src/format.ts`:
  - `money(vnd, lang)`: `99000` thành `99.000đ` (vi), `99,000 VND` (en).
  - `clockTime(iso, lang)`: `15:40`, 24 giờ, theo giờ Việt Nam (`Asia/Ho_Chi_Minh`), không phụ thuộc múi giờ đặt trên iPad.
  - `countdown(ms)`: `04:52`; số âm thì `00:00`.
  - `phoneTyping(digits)`: `0912345678` thành `0912 345 678` (gõ dở thì nhóm dần).
  - `phoneMasked(e164)`: `84912345678` thành `0912 *** 678`.
  - `pinGrouped(pin)`: `482913` thành `482 913`.
- [ ] `src/phone.ts`:
  - `isValidVnMobile(digits)`: đúng 10 số, bắt đầu bằng 0, số thứ hai là 3, 5, 7, 8 hoặc 9.
  - `toZaloFormat(digits)`: `0912345678` thành `84912345678`.
  - Bàn phím chỉ cho gõ tối đa 10 số.
- [ ] `src/clock.ts`: giữ độ lệch giờ máy chủ (mục 8.6 kế hoạch); `now()` trả giờ đã chỉnh. Bài kiểm tra với giờ giả.
- [ ] `src/storage.ts`: đọc, ghi, xóa `pos.currentOrderId`; đọc `pos.deviceKey`. Bọc lỗi: bộ nhớ trình duyệt không dùng được thì coi như rỗng, trang vẫn chạy. Không bao giờ lưu PIN.

**Kiểm tra:** `npm run check` qua.

**Commit:** "Ticket page foundations: config, bilingual copy, formatting, phone numbers".

## Giai đoạn 4. Lớp gọi máy chủ

- [ ] `src/api/types.ts`: kiểu đúng mục 8.2 kế hoạch.
- [ ] `src/api/errors.ts`: lớp `ApiError` với `kind`: `invalid`, `unauthorized`, `notFound`, `paymentOffline`, `network`. Ánh xạ theo bảng mã lỗi ở mục 8.1 kế hoạch.
- [ ] Giao diện chung mà cả máy chủ thật và giả cùng làm:

```ts
export interface PosApi {
  readonly mock: boolean;
  getCatalog(): Promise<Catalog>;
  getStatus(): Promise<PosStatus>;
  createOrder(req: CreateOrderRequest): Promise<Order>;
  getOrder(id: string): Promise<Order>;
  payCash(id: string): Promise<Order>;
  renew(id: string): Promise<Order>;
  leave(id: string): Promise<void>;
  heartbeat(hb: Heartbeat): Promise<void>;
  subscribe(h: StreamHandlers): () => void; // trả về hàm ngắt
}

export interface StreamHandlers {
  onOrder(order: Order): void;
  onStatus(status: PosStatus): void;
  onCatalog(): void;
  onReset(): void;
  onConnection(up: boolean): void;
}
```

- [ ] `src/api/client.ts` (máy chủ thật):
  - Gọi theo `{VITE_POS_API}` + đường ở mục 8.3.
  - Gửi kèm `Authorization: Device <khóa>` khi có `pos.deviceKey`.
  - Mỗi lời gọi có hạn chờ 8 giây; quá hạn là lỗi `network`.
  - Đầu tệp ghi tóm tắt hợp đồng (tiếng Anh) và trỏ tới `shared-contracts/api/pos.en.md`, giống `api.ts` của trang gửi ảnh nền.
- [ ] `src/api/sse.ts`:
  - Hàm tách sự kiện từ luồng chữ: xử lý được dòng bị cắt giữa chừng giữa hai lần nhận, xuống dòng kiểu `\r\n`, nhiều dòng `data:` trong một sự kiện, dòng chú thích bắt đầu bằng `:`.
  - Nối bằng `fetch` (gửi kèm `Authorization`), đọc `response.body`.
  - Nối lại theo mục 8.5 kế hoạch: chờ 1, 2, 5, 10 giây; im quá `streamSilenceSec` thì nối lại; báo `onConnection(true/false)`.
- [ ] `src/api/mock/server.ts` và `scenarios.ts` (máy chủ giả):
  - Làm đúng giao diện `PosApi`, kể cả `subscribe`, đúng các kịch bản ở mục 9 kế hoạch.
  - Bảng gói đọc thẳng `shared-contracts/data/packages.json`.
  - Chỉ dùng `setTimeout` và `Date.now()` để đếm giờ (để kiểm thử tua giờ được). Việc hẹn giờ trong kịch bản phải tự chạy đúng giờ, không đợi tới lúc trang gọi tới máy chủ giả.
  - Mã đơn ngắn dạng chữ D và 3 số, ví dụ `D417`; số thứ tự dạng `A` và 3 số tăng dần từ `A021`; PIN 6 số ngẫu nhiên; mã QR giả là chuỗi `MAU THU - KHONG CHUYEN TIEN`.
  - Ở chế độ giả, gắn bộ điều khiển vào `window.__posMock` với các hàm giống nút của bảng giả lập (mục 9 kế hoạch): `pay("ok" | "wrong" | "late-ticket" | "late-no-ticket")`, `confirmCash()`, `staffReset()`, `staffCancel()`, `bank(online)`, `hub(up)`, `stream(up)`, `queue(delta)`, `heartbeats()` (trả các nhịp báo trạng thái đã nhận). Kiểm thử tự động dùng các hàm này.
- [ ] `src/api/index.ts`: có `VITE_POS_API` thì dùng `client.ts`; không có thì `import()` máy chủ giả. Viết sao cho bản dựng thật không kèm code giả (xem giai đoạn 9).
- [ ] Bài kiểm tra:
  - `tests/unit/sse.test.ts`: tách sự kiện với dữ liệu cắt ngẫu nhiên thành nhiều mẩu.
  - `tests/contract/contract.test.ts`: dùng `ajv` và `ajv-formats` nạp 3 tệp schema; kiểm `packages.json`; chạy từng kịch bản của máy chủ giả với giờ giả, mọi thứ máy chủ giả trả về (kể cả sự kiện) phải đúng schema. Kiểm thêm: mọi đường gọi (đường và kiểu gọi) có trong bảng của `pos.md` thì có trong `pos.openapi.yaml` và ngược lại; mọi `$ref` trong file OpenAPI trỏ tới đúng tệp schema có thật.
  - `tests/integration/client.test.ts`: dựng một máy chủ HTTP nhỏ bằng Node ngay trong bài kiểm tra, trả đúng hợp đồng; kiểm `client.ts` gửi đúng đường, đúng `Authorization`, đổi mã lỗi đúng, đọc được kênh báo liền tay qua HTTP thật, nối lại khi máy chủ cắt kết nối.

**Kiểm tra:** `npm run check` qua.

**Commit:** "Ticket page API client, live event stream and mock server".

## Giai đoạn 5. Bộ điều khiển luồng

Luồng màn hình nằm trong **một hàm thuần** để kiểm thử được hết mà không cần trình duyệt.

- [ ] `src/flow/flow.ts`: `step(state, event, now) => { state, effects }`.
  - `state` gồm: màn hiện tại (các màn ở mục 4 kế hoạch, màn Thanh toán có trạng thái con 4a, 4b, 4c, 4d và "đang tạo", "tạo lỗi"; màn phụ B có lý do; màn phụ C có lý do), tiếng, danh sách gói, tình trạng chung, gói và số người đã chọn, số điện thoại đang gõ, ô đồng ý, đơn hiện tại, lúc chạm cuối, lúc vào màn hiện tại, có đang hiện lớp nhắc không, số lần lỗi mạng liên tiếp, máy chủ đang mất từ lúc nào.
  - `event` là các việc xảy ra: khách bấm (bắt đầu theo tiếng, đổi tiếng, chọn gói, chọn số người, tiếp tục, quay lại, gõ số, xóa, xóa hết, tick đồng ý, bỏ qua Zalo, trả tiền mặt, tạo mã mới, đổi gói, về màn đầu, xong, "tôi vẫn đang chọn", chạm bất kỳ), máy chủ trả lời (tạo đơn xong, tạo đơn lỗi theo loại, đơn đổi, tình trạng đổi, danh sách gói đổi, nhân viên đưa về màn chờ, kênh nối hay đứt, lời gọi lỗi mạng, lời gọi thành công), và `tick` mỗi giây.
  - `effects` là danh sách việc cần làm, chỉ là dữ liệu: tạo đơn, chuyển tiền mặt, gia hạn, báo rời, lưu mã đơn, xóa mã đơn, tải lại danh sách gói, hỏi đơn, hỏi tình trạng.
  - Mọi hẹn giờ (lớp nhắc, tự về màn chờ, mã hết hạn, mất máy chủ quá lâu) tính trong `tick` bằng cách so `now` với các mốc trong `state`. Không rải `setTimeout` khắp nơi.
  - Đồng hồ dùng `now` đã chỉnh theo giờ máy chủ.
- [ ] `src/flow/effects.ts`: nhận `effects`, gọi `PosApi`, đẩy kết quả lại thành `event`.
- [ ] `src/flow/useFlow.ts`: gắn vào React (`useReducer` hoặc tương đương), chạy `tick` mỗi giây, nghe `subscribe`, gửi nhịp báo trạng thái mỗi `heartbeatSec` giây, chạy bước khôi phục (mục 6.3 kế hoạch) lúc mở trang và lúc nối lại máy chủ, nghe chạm ở cả trang để báo "chạm bất kỳ".
- [ ] `tests/unit/flow.test.ts` phải có ít nhất các trường hợp sau, mỗi trường hợp một bài:
  1. Bấm "Tiếng Việt" hay "English" ở màn chờ thì sang màn 2 với đúng tiếng.
  2. Chưa chọn đủ gói và số người thì "Tiếp tục" không đi.
  3. Đổi sang gói có số tối đa nhỏ hơn số đã chọn thì bỏ chọn số người.
  4. Gói `digital = false` đi thẳng màn 2 sang màn 4; gói có bản số thì qua màn 3.
  5. Màn 3: số sai thì không đi; số đúng mà chưa tick đồng ý thì không đi; số đúng và tick thì đi, gửi `zaloPhone` dạng 84; bỏ qua thì gửi `zaloPhone: null`, `zaloConsent: false`.
  6. Vào màn 4 khi ngân hàng chạy thì sinh việc tạo đơn `bank`; khi ngân hàng gián đoạn thì vào 4c, không tạo đơn.
  7. Tạo đơn bị `paymentOffline` thì vào 4c.
  8. Đơn có `ticket` thì sang màn 5, ở mọi trạng thái đơn.
  9. Bảng ở mục 6.2 kế hoạch: mỗi `order.status` cho đúng màn.
  10. Mã QR qua `bank.expiresAt` thì sang 4b; 4b không ai chạm `qrExpiredReturnSec` giây thì về màn chờ và sinh việc báo rời.
  11. Màn 2, 3: không chạm 60 giây thì hiện lớp nhắc; thêm 15 giây thì về màn chờ; chạm thì tính lại.
  12. Màn 4: không hiện lớp nhắc dù không chạm 5 phút.
  13. Màn 5 tự về màn chờ sau `doneReturnSec`; bấm "Xong" về ngay.
  14. Màn phụ A: tự về sau `cashReturnSec`; nếu đơn có vé trước lúc đó thì sang màn 5.
  15. Nhân viên đưa về màn chờ: về màn chờ, có đơn đang chờ tiền thì sinh việc báo rời, xóa mã đơn đã lưu.
  16. Ngân hàng gián đoạn khi đang 4a thì sang trạng thái ẩn mã QR có mã đơn.
  17. Đang 4a mà lỗi mạng `hubLostAfterFails` lần liền thì hiện dải "Đang mất kết nối", mã QR vẫn còn; quá `hubLostOnPaymentGraceSec` thì sang màn phụ C có mã đơn.
  18. Ở màn khác mà lỗi mạng `hubLostAfterFails` lần liền thì sang màn phụ C; gọi được lại thì chạy khôi phục.
  19. Lỗi 401 ở bất kỳ đâu thì sang màn phụ C, lý do chưa cấp quyền.
  20. Về màn chờ thì quay về tiếng Việt, xóa lựa chọn, xóa số điện thoại, tải lại danh sách gói.
  21. Bước khôi phục: mỗi nhánh ở mục 6.3 kế hoạch một bài.

**Kiểm tra:** `npm run check` qua.

**Commit:** "Ticket page screen flow controller with tests".

## Giai đoạn 6. Giao diện

- [ ] Giao diện chép từ roomio (kế hoạch mục 4, phần "Giao diện chung"; đọc roomio ở `~/Desktop/xxx/roomio` trên máy PO, hoặc repo `betallsoph/roomio`):
  - Đọc đủ các tệp gốc trong bảng của kế hoạch.
  - Chép nguyên văn các quy tắc CSS của `layout.css` vào `src/styles/global.css`, giữ nguyên tên lớp, không đổi con số nào.
  - Chép phông Google Sans (400, 500, 700) vào `public/fonts/`, khai báo `@font-face` y như roomio.
  - Viết hook `src/components/useRoomioTap.ts` (hoặc tên tương đương) làm y hệt ba hàm toàn trang trong `+layout.svelte` và `tap-target.ts`: cùng sự kiện, cùng 100ms, chỉ với chạm, cùng bộ chọn phần tử.
  - Gắn đúng kiểu cho từng thứ: nút chính, nút phụ, thẻ gói, thẻ VIP Đêm, thanh bước, bộ chọn số người, khung cửa sổ, nền lưới (theo kế hoạch).
  - Thẻ gói: màu nền theo bậc gói đúng bảng ở màn 2 của kế hoạch; thẻ đang chọn ở dáng đang bấm của roomio, kèm nhãn `pkg.selected`.
- [ ] `src/styles/global.css` (phần riêng của trang mua vé):
  - Chữ thường 20px, tiêu đề 36 tới 44px, số thứ tự và PIN 72px trở lên; số dùng `font-variant-numeric: tabular-nums`.
  - Nút cao tối thiểu 64px, cách nhau đủ xa cho ngón tay.
  - Chặn kiểu máy bán vé: `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none`, `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation`, `overscroll-behavior: none`. Chặn menu khi bấm giữ (`contextmenu`).
  - Chừa khoảng an toàn bằng `env(safe-area-inset-*)`.
  - `prefers-reduced-motion`: tắt mọi chuyển động.
- [ ] Các mảnh dùng chung trong `src/components/`: `Button` (nút thật `<button>`), `StepBar`, `LangToggle`, `QrCode` (vẽ SVG từ chuỗi; chế độ giả thì đè chữ `pay.mockQr`), `Keypad`, `Countdown`, `IdleWarning`, `AutoReturn` (dòng "Tự về màn chờ sau {s} giây"), `MockBanner`.
- [ ] 8 màn trong `src/screens/`, làm đúng mục 4 kế hoạch, từng chữ lấy từ `t()`:
  - [ ] `Idle`: ảnh mẫu chạy nối nhau `slideSec` giây, hai nút bắt đầu, dòng hàng chờ (ba kiểu câu, hoặc ẩn).
  - [ ] `Package`: thanh bước, 5 thẻ gói, gói VIP Đêm nổi, hàng nút số người, "Tiếp tục", "Quay lại". Để ngang 5 thẻ một hàng, để dọc danh sách dọc.
  - [ ] `Info`: ô hiện số, bàn phím số, câu báo số sai, ô đồng ý, "Tiếp tục", "Bỏ qua, không dùng Zalo" kèm chữ giải thích, "Quay lại".
  - [ ] `Payment`: trạng thái đang tạo, tạo lỗi, 4a, 4b, 4c (hai kiểu câu), 4d. Đặt `aria-live="polite"` cho dòng trạng thái.
  - [ ] `Done`: số thứ tự, PIN tách đôi, ba dòng hướng dẫn, dòng Zalo (che giữa số), "Xong", dòng tự về.
  - [ ] `Cash`: màn phụ A.
  - [ ] `Counter`: màn phụ B với ba lý do.
  - [ ] `Paused`: màn phụ C với hai lý do, có mã đơn khi có.
- [ ] Không có thẻ `<input>` gõ chữ nào, không `<textarea>`, không đường dẫn ra ngoài. Ô đồng ý làm bằng nút bật tắt (`role="checkbox"`, `aria-checked`), không dùng `<input type="checkbox">` nhỏ khó bấm.
- [ ] `<html lang>` đổi theo tiếng đang dùng.
- [ ] Chế độ giả: `MockBanner` ở mép dưới; `&panel=1` hiện `Panel.tsx` ở cạnh phải, các nút đúng mục 9 kế hoạch, và dòng nhịp báo trạng thái gần nhất.

**Kiểm tra:** `npm run check` qua. Tự mở `npm run dev`, đi hết từng màn ở cả hai tiếng, cả hai hướng (thu nhỏ trình duyệt về 1180×820 và 820×1180).

**Commit:** "Ticket page UI: 5 main screens and 3 side screens".

## Giai đoạn 7. Ráp và chạy như máy bán vé

- [ ] Nhịp báo trạng thái chạy thật: mỗi `heartbeatSec` giây gửi màn hiện tại theo tên ở mục 7 kế hoạch, tiếng, mã đơn, `build`.
- [ ] `build` lấy từ `version` trong `package.json` cộng mã commit ngắn lúc dựng nếu lấy được (ví dụ `pos-0.1.0+abc1234`), đưa vào lúc dựng bằng `define` của Vite.
- [ ] Kênh báo liền tay chạy thật; đứt thì hỏi định kỳ theo mục 8.5 kế hoạch.
- [ ] Bước khôi phục chạy lúc mở trang và lúc nối lại máy chủ.
- [ ] Danh sách gói tải lại khi về màn chờ, khi có sự kiện `catalog`, và mỗi `catalogRefreshMin` phút lúc đang ở màn chờ.
- [ ] Ảnh mẫu ở màn chờ dừng chuyển khi trang bị ẩn.

**Kiểm tra:** `npm run check` qua. Chạy tay các kịch bản `demo`, `stream-down`, `hub-drop`, `reset` bằng `npm run dev` và `?demo=...&panel=1`.

**Commit:** "Wire heartbeat, live stream and recovery into the ticket page".

## Giai đoạn 8. Kiểm thử trên trình duyệt

- [ ] `playwright.config.ts`:
  - Chạy trên bản dựng thật của chế độ giả: `npm run build && npm run preview -- --port 4173`.
  - Hai dự án: `ipad-ngang` dùng `devices["iPad Pro 11 landscape"]`, `ipad-doc` dùng `devices["iPad Pro 11"]`, trình duyệt WebKit.
  - Các bài luồng chạy ở `ipad-ngang`; bài bố cục và chụp màn chạy ở cả hai.
- [ ] Dùng đồng hồ giả của Playwright (`page.clock.install()` trước khi mở trang, rồi `page.clock.fastForward(...)` hoặc `runFor(...)`) để tua giờ, không ngồi chờ thật.
- [ ] Điều khiển máy chủ giả qua `window.__posMock` khi cần chính xác; kịch bản `?demo=` dùng cho các bài theo kịch bản có sẵn.
- [ ] Các bài phải có (mỗi dòng ít nhất một bài):

| # | Bài | Mong đợi |
|---|---|---|
| 1 | `demo`, tiếng Việt, gói Nhóm Bạn, 3 người, số Zalo đúng, tick đồng ý | Màn chờ có "Đang chờ: 2 nhóm, khoảng 15 phút"; màn 4 có mã QR, chữ "MÃ THỬ", "99.000đ"; tua 8 giây thì màn 5 có số thứ tự, PIN 6 số, dòng Zalo che giữa số; tua 30 giây thì về màn chờ |
| 2 | Gói Học Sinh | Bỏ qua màn 3; thanh bước không có chữ Zalo; đơn gửi `zaloPhone: null` |
| 3 | Tiếng Anh từ đầu; đổi tiếng giữa chừng | Chữ tiếng Anh, "39,000 VND"; đổi tiếng không mất gói và số người đã chọn |
| 4 | Bỏ qua Zalo | Màn 5 không có dòng Zalo |
| 5 | Số sai (`0212345678`), số đúng mà chưa tick | "Tiếp tục" không đi; câu báo số sai hiện ra |
| 6 | Số người | Có 8 nút số; đổi gói giữ hoặc bỏ chọn đúng quy tắc |
| 7 | Bỏ dở ở màn 2 | 60 giây hiện lớp nhắc; bấm "Tôi vẫn đang chọn" thì ở lại; lần sau thêm 75 giây không chạm thì về màn chờ |
| 8 | `expire` | Trước 20 giây không có lớp nhắc; sau 20 giây sang 4b; bấm "Tạo mã mới" thì có mã QR mới, đồng hồ chạy lại; để yên 60 giây ở 4b thì về màn chờ |
| 9 | `cash` | Bấm "Trả tiền mặt ở quầy" thì màn phụ A có mã đơn; 10 giây sau sang màn 5 |
| 10 | `cash-late` | Màn phụ A tự về màn chờ sau 30 giây |
| 11 | `late` | 4b rồi sang màn 5 |
| 12 | `late-counter` | Màn phụ B, câu tiền về trễ |
| 13 | `wrong` | Màn phụ B, câu sai số tiền |
| 14 | `duplicate` | Màn 5 giữ nguyên, không lỗi |
| 15 | `bank-off` | Màn 4 chỉ có nút trả tiền mặt, không có mã QR |
| 16 | `bank-drop` | 5 giây sau mã QR biến mất, hiện câu có mã đơn |
| 17 | `hub-down` | Màn phụ C; 30 giây sau về màn chờ |
| 18 | Mất máy chủ khi đang ở màn 4 (dùng `__posMock.hub(false)`) | Dải "Đang mất kết nối", mã QR còn; quá 60 giây sang màn phụ C có mã đơn; `hub(true)` thì khôi phục về màn 4 |
| 19 | `stream-down` | Tiền về vẫn sang màn 5 trong vòng 8 + 3 giây |
| 20 | `reset` | Đang ở màn 2 thì về màn chờ |
| 21 | `staff-cancel` | Màn phụ B, câu nhân viên hủy |
| 22 | `unauthorized` | Màn phụ C, câu chưa cấp quyền |
| 23 | Tải lại trang khi đang ở màn 4 (`slow`) | Về lại màn 4, cùng mã đơn, đồng hồ chạy tiếp |
| 24 | Tải lại trang trong 30 giây sau khi có vé; và sau 30 giây | Lần đầu về màn 5 với số giây còn lại; lần sau về màn chờ |
| 25 | Nhịp báo trạng thái | Đi qua từng màn, `__posMock.heartbeats()` có đúng tên màn, cách nhau không quá 5 giây |
| 26 | Máy bán vé | Không có `input` gõ chữ, `textarea`, đường dẫn `http`; thẻ viewport có `user-scalable=no` |
| 27 | Bố cục, cả hai hướng | Ở mọi màn: không cuộn ngang, không cuộn dọc (trang không cao hơn màn hình); mọi nút nằm trọn trong màn hình, kể cả khi có dải chữ chạy thử; dải chữ không che nút nào; các nút chính cao từ 64px; mọi chữ khách thấy cỡ từ 20px (trừ dải chữ chạy thử, chữ đè trên mã QR giả, bảng giả lập) |
| 28 | Chụp màn | Chờ trang đổi xong rồi mới chụp. Chụp mọi màn và trạng thái con, cả hai tiếng, cả hai hướng, lưu vào `test-results/screens/` để đính kèm báo cáo |
| 29 | Giống roomio | Mở trang showcase của roomio và trang mua vé cạnh nhau (chạy được roomio thì chạy, không thì dựng CSS của roomio bằng đúng bản Tailwind). Với nút chính, nút trắng, thẻ, thẻ xanh, tab, bộ chọn liền khối, khung cửa sổ: đọc `getComputedStyle` (màu nền, màu chữ, viền, bo góc, bóng, phông, độ đậm, chuyển động) lúc thường, lúc đang chạm, lúc đang nảy, lúc hover. Lập bảng so, mọi dòng phải giống trừ cỡ chữ và chiều cao; chụp cùng một nút, một thẻ của hai bên đặt cạnh nhau |

**Kiểm tra:** `npm run e2e` qua hết.

**Commit:** "Browser tests for the ticket page".

## Giai đoạn 9. Dung lượng, README, bàn giao

- [ ] `scripts/check-size.mjs`:
  - Dựng bản thật với `VITE_POS_API=/api/payment/pos` vào một thư mục riêng.
  - Tính dung lượng sau khi nén gzip của JS và CSS mà `index.html` tải lúc đầu.
  - Báo lỗi nếu JS quá 100KB hoặc CSS quá 15KB, hoặc nếu bản dựng thật còn chứa chuỗi `MAU THU` (tức là lỡ kèm code giả).
  - In ra dung lượng để ghi vào README.
- [ ] `README.md` (tiếng Việt) và `README.en.md` (tiếng Anh) của trang, khớp từng mục, theo cách viết của README trang gửi ảnh nền:
  - Trang làm gì (vài dòng).
  - Chạy thử: `npm install`, `npm run dev`, mở `http://localhost:5173/?demo=demo&panel=1`.
  - Mở thử trên iPad thật: máy Mac và iPad cùng mạng, chạy `npm run dev`, trên iPad mở `http://<địa chỉ IP của Mac>:5173/?demo=demo&panel=1`.
  - Bảng kịch bản (chép mục 9 kế hoạch).
  - Hợp đồng API: trỏ tới `shared-contracts/api/pos.md` và `pos.en.md`.
  - Cài iPad ở cửa: các bước ở mục 10 kế hoạch.
  - Các con số tạm và chữ tạm: nằm ở `src/config.ts` và `src/i18n.ts`, chờ PO chốt (trỏ tới mục 13 kế hoạch).
  - Số bản React, Vite, TypeScript, Playwright đã dùng; dung lượng đo được.
  - Việc phần chạy phía sau và bảng nhân viên phải khớp: trỏ tới mục 12 kế hoạch.
- [ ] Viết báo cáo bàn giao bằng tiếng Anh (để trong lời nhắn cuối, không tạo tệp mới) theo mẫu ở bản tiếng Anh của tệp này.

**Kiểm tra cuối:** `npm run check` và `npm run e2e` qua hết trên máy sạch (xóa `node_modules`, cài lại).

**Commit:** "Ticket page README, size budget and handover".

---

## Khi nào gọi là xong

- [ ] Mọi ô ở các giai đoạn 0 tới 9 đã tick.
- [ ] `npm run check` và `npm run e2e` qua hết.
- [ ] Đủ 5 màn chính, 3 màn phụ, lớp nhắc; cả hai tiếng; cả hai hướng iPad.
- [ ] Đủ 19 kịch bản giả ở mục 9 kế hoạch và bảng giả lập.
- [ ] Giao diện giống roomio, có bảng so ở bài 29 (chỉ khác cỡ chữ và chiều cao).
- [ ] Không emoji, không biểu tượng; mọi chữ trong `i18n.ts`; mọi con số tạm trong `config.ts`.
- [ ] Mọi màn vừa một màn hình iPad ở cả hai hướng, không phải cuộn.
- [ ] Bản dựng thật không kèm code giả, đúng giới hạn dung lượng.
- [ ] Hợp đồng và bảng 5 gói nằm trong `shared-contracts`, máy chủ giả đọc từ đó, bài kiểm tra hợp đồng qua.
- [ ] Không đụng tới thư mục nào ngoài `shared-contracts/` và `web/customer-portal/pos/`.

## Mẫu báo cáo bàn giao

Báo cáo viết bằng tiếng Anh theo mẫu ở bản tiếng Anh; dưới đây là nội dung mẫu bằng tiếng Việt để PO đọc.

```
Trang mua vé: xong / chưa xong

Đã làm:
- ...

Chạy thử:
- npm install && npm run dev, mở http://localhost:5173/?demo=demo&panel=1

Kết quả kiểm tra:
- npm run check: qua (... bài)
- npm run e2e: qua (... bài, trình duyệt: WebKit / Chromium)
- Dung lượng: JS ... KB, CSS ... KB (sau gzip)

Ảnh chụp các màn: test-results/screens/ (đính kèm)

Giống roomio:
- Đã chép từ tệp nào của roomio: ...
- Bảng so giá trị (bài 29): ...
- Ảnh đặt cạnh nhau: ...

Chỗ làm khác kế hoạch, và lý do:
- ...

Câu hỏi cho PO (chỗ kế hoạch không nói tới, đã tạm làm thế nào):
- ...
```
