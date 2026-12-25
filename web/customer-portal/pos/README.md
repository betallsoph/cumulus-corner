# Trang mua vé trên iPad

Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

Khách chọn gói chụp, nhập Zalo khi gói có bản số, thanh toán VietQR hoặc tiền mặt ở quầy, rồi nhận số thứ tự và mã PIN sáu số trên iPad cửa hàng. Trang chạy trên mạng nội bộ tiệm; chưa cấu hình API thật thì dùng máy chủ giả theo hợp đồng chung.

Chữ khách thấy nằm trong `src/i18n.ts` (tiếng Việt và tiếng Anh).

## Chạy thử

Cần Node 22.17 trở lên.

```bash
npm install
npm run dev          # mở http://localhost:5173/?demo=demo&panel=1
npm run check        # typecheck, lint, test, build, dung lượng
npm run e2e          # Playwright (build + preview)
```

Chưa cấu hình `VITE_POS_API` (xem `.env.example`) thì trang tự chạy bằng dữ liệu giả. Đổi mã sau `?demo=` để thử từng tình huống; thêm `&panel=1` để hiện bảng giả lập bên phải.

### Mở thử trên iPad thật

Mac và iPad cùng Wi-Fi: chạy `npm run dev` trên Mac, trên iPad mở `http://<IP của Mac>:5173/?demo=demo&panel=1`.

## Kịch bản giả (`?demo=`)

| Mã | Tình huống |
|---|---|
| `demo` | Hàng chờ 2 nhóm, ~15 phút. Mã QR hết hạn sau 5 phút. Tiền về sau 8 giây |
| `empty` | Hàng chờ 0 nhóm |
| `busy` | Hàng chờ 6 nhóm, ~45 phút |
| `slow` | Tiền về sau 50 giây |
| `cash` | Luồng tiền mặt; nhân viên xác nhận sau 10 giây |
| `cash-late` | Giống `cash` nhưng xác nhận sau 60 giây (iPad đã về màn chờ) |
| `expire` | Không tự trả; mã QR hết hạn sau 20 giây |
| `late` | Hết hạn 20 giây; tiền về thêm 10 giây; máy chủ cấp vé |
| `late-counter` | Giống `late` nhưng không cấp vé |
| `wrong` | Sai số tiền sau 8 giây |
| `duplicate` | Đã trả có vé; trùng giao dịch sau 5 giây |
| `bank-off` | Ngân hàng lỗi ngay từ đầu |
| `bank-drop` | Ngân hàng lỗi 5 giây sau khi có mã QR |
| `hub-down` | Máy chủ im 30 giây đầu, sau đó online |
| `hub-drop` | Máy chủ rớt 5 giây sau QR, về sau 40 giây; trả tiền lúc 20 giây |
| `stream-down` | Kênh báo liền tay lỗi; tiền về vẫn cập nhật qua hỏi định kỳ |
| `reset` | Nhân viên đưa về màn chờ sau 15 giây kể từ lúc rời màn chờ |
| `staff-cancel` | Nhân viên hủy đơn sau 10 giây kể từ khi có QR |
| `unauthorized` | Mọi lời gọi trả 401 |

Bảng giả lập (`&panel=1`): trả tiền đúng / sai số tiền / trễ có hoặc không vé / xác nhận tiền mặt / reset / hủy / ngân hàng / máy chủ / kênh / hàng chờ ±1 nhóm; dòng nhịp báo trạng thái gần nhất.

## Trang làm gì

- Năm màn chính (chờ, chọn gói, Zalo, thanh toán, xong) và ba màn phụ (tiền mặt, quầy, tạm ngưng).
- Tiếng Việt và tiếng Anh; nút đổi ngôn ngữ trên các màn sau màn chờ.
- Không có biểu tượng hay emoji. Màu và chữ gom ở đầu `src/styles/global.css`.
- Chặn phóng to, kéo tràn, chọn chữ, bấm giữ; không có đường dẫn ra ngoài; hỗ trợ Thêm vào Màn hình chính qua `manifest.webmanifest`.

## Hợp đồng API

Tài liệu: [`shared-contracts/api/pos.md`](../../../shared-contracts/api/pos.md) và [`pos.en.md`](../../../shared-contracts/api/pos.en.md). OpenAPI: [`shared-contracts/api/pos.openapi.yaml`](../../../shared-contracts/api/pos.openapi.yaml). Tóm tắt ở đầu `src/api/client.ts`. api-gateway và payment phải trả đúng hợp đồng.

## Cài iPad ở cửa

1. Mở địa chỉ bản chạy thật, **Thêm vào Màn hình chính**, mở từ biểu tượng (toàn màn hình).
2. Bật **Truy cập hướng dẫn** và khóa vào trang này.
3. Tự khóa màn hình: **Không bao giờ**. Chỉnh độ sáng phù hợp.
4. Nên giới hạn sạc 80% nếu iPad cắm điện cả ngày.

## Cấu hình và chữ

Con số tạm: `src/config.ts`. Chữ khách thấy: `src/i18n.ts`. Chỗ PO chưa chốt: mục 13 trong [`docs/plans/02-trang-mua-ve.md`](../../../docs/plans/02-trang-mua-ve.md).

## Phần chạy phía sau và bảng nhân viên

payment, api-gateway và bảng nhân viên phải khớp mục 12 kế hoạch (ping kênh báo 15 giây, VietQR thật, giữ đơn đến `expiresAt`, vé, Zalo, nhịp báo trạng thái, lệnh nhân viên đưa iPad về màn chờ, luồng tiền mặt hiện số thứ tự và PIN trên bảng nhân viên, v.v.).

## Kiểm thử tự động

`npm run e2e` chạy **bốn** project Playwright, đều nằm ngang: **`ipad-13`** (1366×1024, cỡ iPad ở cửa) và **`ipad-11`** (máy thế tạm) dùng **Chromium**; **`ipad-13-webkit`** và **`ipad-11-webkit`** cùng hai cỡ đó với **`browserName: webkit`**. Biến **`PW_USE_WEBKIT`** cũ đã bỏ, đặt cũng không có tác dụng.

`npm run size` (hoặc sau `npm run check`) đo JS/CSS gzip tải lúc đầu từ `index.html`: JS ≤ 100 KB, CSS ≤ 15 KB; bản thật không được chứa chuỗi giả `MAU THU`.

### So khớp roomio (bài e2e 29)

Bài 29 đọc **`layout.css`** từ repo roomio (biến **`ROOMIO_DIR`**, mặc định `~/Desktop/xxx/roomio`; dấu `~` mở bằng `os.homedir()`), biên dịch bằng **`@tailwindcss/cli` 4.3.3** (cài sẵn trong `devDependencies`, gọi qua `process.execPath`, không `npm exec`, không tải mạng lúc chạy test), rồi so `getComputedStyle` với trang POS (trừ cỡ chữ và chiều cao). Nếu thiếu `ROOMIO_DIR/apps/web/src/routes/layout.css`, bài 29 **bỏ qua** với lý do tiếng Việt — không làm fail cả bộ.

Chụp ảnh trước/sau roomio (ngoài bộ mặc định): `playwright test -c playwright.roomio-capture.config.ts` khi preview POS đang chạy.