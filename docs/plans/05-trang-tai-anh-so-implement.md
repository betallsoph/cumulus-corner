# Các bước làm: Trang tải ảnh số, bản đầu

Tệp này dành cho agent viết code. Làm theo thứ tự các giai đoạn; đánh dấu hết các ô của một giai đoạn rồi mới sang giai đoạn sau.

- Kế hoạch (làm gì, vì sao): [`05-trang-tai-anh-so.md`](05-trang-tai-anh-so.md). Tệp này chỉ nói làm thế nào. Hai tệp lệch nhau thì theo kế hoạch và ghi chỗ lệch vào báo cáo.
- Bản tiếng Anh: [`05-trang-tai-anh-so-implement.en.md`](05-trang-tai-anh-so-implement.en.md) và [`05-trang-tai-anh-so.en.md`](05-trang-tai-anh-so.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.
- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`.
- Mẫu để làm theo: trang gửi ảnh nền `web/customer-portal/upload/` và hợp đồng của nó `shared-contracts/api/upload.md`.

---

## Quy tắc cho agent

1. **Không tự nghĩ ra tính năng.** Chỉ làm những gì kế hoạch nói. Chỗ nào kế hoạch không nói thì chọn cách đơn giản nhất và ghi thành câu hỏi trong báo cáo.
2. **Không đổi chỗ nào ghi "Đã chốt".** Hạn link và giá lấy từ máy chủ, không viết cứng trong trang.
3. **Không sửa** gì trong `docs/` hay tệp `.docx` nào. Thư mục được sửa: `web/download-portal/` (mới), `shared-contracts/` (hợp đồng mới của trang này, và sửa đường dẫn cũ trong `upload.md`, `upload.en.md`).
4. **Git**: làm trên nhánh `download-page`, tạo từ `origin/main`. Không đẩy lên `main`. Chỉ làm trong thư mục repo; không tạo repo, worktree hay bản sao ở chỗ khác.
5. **Xong mỗi giai đoạn phải qua hết các bước kiểm** của trang: `npm run check` (kiểm kiểu, bài kiểm nhỏ, dựng trang, đo dung lượng). Từ giai đoạn 4, thêm `npm run e2e`.
6. **Không bỏ qua, chạy lại hay nới bài kiểm** cho qua.
7. **Ngôn ngữ**: code, comment, tên, tên bài kiểm, lời commit và báo cáo viết tiếng Anh. README và tài liệu hợp đồng có hai bản: tên gốc là tiếng Việt, tệp `.en.md` là tiếng Anh, khớp từng mục.
8. **Trang**: không emoji, không biểu tượng; không mã của bên thứ ba, phông chữ ngoài hay công cụ đếm lượt xem.

## Công cụ

- Node 22.17 trở lên. Máy chưa có thì cài trước.
- Cùng bản SvelteKit, Svelte, Vite, TypeScript, vitest, Playwright với trang gửi ảnh nền.
- Trình duyệt cho bài kiểm: `npx playwright install --with-deps chromium webkit`.

## Cây thư mục khi xong

```text
shared-contracts/
  api/download.md, download.en.md, download.openapi.yaml
  schemas/download.schema.json
web/download-portal/
  README.md, README.en.md
  package.json, vite.config.ts, tsconfig.json, vitest.config.ts
  playwright.config.ts, playwright.fake.config.ts
  scripts/ (sinh ảnh mẫu, đo dung lượng, máy chủ giả)
  src/ (routes, lib: api, mock, i18n, định dạng ngày và tiền)
  static/
  tests/ (bài kiểm nhỏ, bài kiểm hợp đồng)
  e2e/ (bài kiểm trên trình duyệt)
```

## Giai đoạn 0. Đọc trước

- [ ] Đọc kế hoạch `05-trang-tai-anh-so.md`.
- [ ] Đọc trang gửi ảnh nền và hợp đồng của nó để làm giống cách làm.

## Giai đoạn 1. Hợp đồng

- [ ] Viết `download.schema.json` làm nguồn duy nhất cho các kiểu: `DownloadSession`, `DownloadFile`, `UnlockPayment`, `UnlockStatus`.
- [ ] Viết `download.md`, `download.en.md` và `download.openapi.yaml` với ba đường: `GET /download-sessions/{code}`, `POST /download-sessions/{code}/unlock`, `GET /download-sessions/{code}/unlock/{paymentId}`, kèm các mã lỗi 404, 409, 429.
- [ ] Ghi rõ trong hợp đồng: mỗi lần mở trang gọi lại `GET` để có link mới; kho lưu trữ phải cho trang lấy file (CORS).
- [ ] Sửa `upload.md` và `upload.en.md`: đường dẫn `src/scripts/api.ts` cũ thành `src/lib/api.ts`, cùng một commit.

## Giai đoạn 2. Khung trang

- [ ] Tạo `web/download-portal/` theo cách làm của trang gửi ảnh nền: SvelteKit dựng trang tĩnh, `ssr = false`, mọi đường `/s/<mã>` trả cùng một trang, trang đọc mã từ đường link. Cổng chạy thử 4322.
- [ ] Gọi API theo `PUBLIC_DOWNLOAD_API`; để trống thì dùng dữ liệu giả trong trình duyệt.
- [ ] Thẻ `noindex, nofollow` và `referrer` là `no-referrer`.
- [ ] Tiếng Việt và tiếng Anh: mặc định theo ngôn ngữ khách chọn lúc mua vé nếu có, không thì theo máy; nút đổi Việt/Anh; nhớ lựa chọn.
- [ ] Bước đo dung lượng: JavaScript tải lúc đầu tối đa 35 KB sau khi nén.

## Giai đoạn 3. Các màn và dữ liệu giả

- [ ] Đủ các màn ở mục 6 của kế hoạch: đang xử lý, sẵn sàng, chưa mở khóa, hết hạn, không tìm thấy, thử quá nhiều, lỗi mạng.
- [ ] Nút Lưu: máy có bảng chia sẻ cho tệp thì lấy tệp về rồi mở bảng chia sẻ; không thì tải về như thường. Lấy tệp bị 403 thì gọi lại phiên một lần rồi thử lại.
- [ ] Phần mua bản số: ảnh mã QR kèm lời nhắn bấm giữ để lưu, các dòng thông tin chuyển khoản có nút chép, hỏi máy chủ mỗi 3 giây, đã trả thì mở khóa.
- [ ] Ngày theo giờ Việt Nam, tiền theo kiểu Việt Nam.
- [ ] Dữ liệu giả với các mã `ready`, `processing`, `locked`, `expired`, `toomany`, và `window.__downloadMock.pay()` cho bài kiểm. Ảnh mẫu do tệp lệnh sinh ra, nhỏ.

## Giai đoạn 4. Máy chủ giả và bài kiểm

- [ ] Máy chủ giả làm đúng hợp đồng (404, 409, 429, CORS), như `playwright.fake.config.ts` của trang gửi ảnh nền.
- [ ] Bài kiểm nhỏ và bài kiểm hợp đồng như mục 8 của kế hoạch.
- [ ] Bài kiểm trên trình duyệt, iPhone Safari và Android Chrome, chạy cả dữ liệu giả lẫn máy chủ giả, như mục 8 của kế hoạch.

## Giai đoạn 5. README và báo cáo

- [ ] `README.md` và `README.en.md`: cách chạy, các mã giả, biến môi trường, chỗ ra bản dựng, máy chủ web phải làm gì (trả trang cho mọi đường `/s/*`, gửi `X-Robots-Tag: noindex`, kho lưu trữ bật CORS).
- [ ] Ghi tệp báo cáo theo mẫu dưới, đẩy lên làm commit cuối, chỉ có tệp đó.

## Thế nào là xong

- `npm run check` và `npm run e2e` của trang tải ảnh số qua hết, trên cả iPhone Safari và Android Chrome.
- `npm run check` của trang gửi ảnh nền vẫn qua.
- Không đụng `docs/`, không đẩy lên `main`.

## Mẫu báo cáo bàn giao

Chạy khối lệnh dưới ở gốc repo. Nó ghi nguyên kết quả các lệnh kiểm và mã commit đã kiểm vào tệp báo cáo. Thêm một mục ngắn "## What I changed" vào cuối tệp, commit riêng tệp đó, đẩy nhánh `download-page`. Trong khung chat chỉ ghi mã commit đã kiểm và mã commit của báo cáo.

```bash
R=agent-reports/2026-12-19-download-page.md
mkdir -p agent-reports
run() { echo; echo "\$ $1"; (bash -c "$1") 2>&1; echo "[exit code $?]"; }
{
  echo "# Download page"; echo; echo "Tested commit: $(git rev-parse HEAD)"; echo; echo '~~~text'
  run 'node --version'
  run 'cd web/download-portal && npm ci && npm run check'
  run 'cd web/download-portal && npm run e2e'
  run 'cd web/customer-portal/upload && npm ci && npm run check'
  run 'git status --short'
  echo '~~~'
} > "$R"
```
