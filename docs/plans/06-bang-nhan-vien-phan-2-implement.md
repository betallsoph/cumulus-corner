# Các bước làm: Bảng nhân viên, phần 2 (đối soát tiền mặt theo ca, đơn mua thêm từ buồng)

Tệp này dành cho agent viết code. Làm theo thứ tự các giai đoạn; đánh dấu hết các ô của một giai đoạn rồi mới sang giai đoạn sau.

- Kế hoạch (làm gì, vì sao): [`06-bang-nhan-vien-phan-2.md`](06-bang-nhan-vien-phan-2.md). Tệp này chỉ nói làm thế nào. Hai tệp lệch nhau thì theo kế hoạch và ghi chỗ lệch vào báo cáo.
- Bản tiếng Anh: [`06-bang-nhan-vien-phan-2-implement.en.md`](06-bang-nhan-vien-phan-2-implement.en.md) và [`06-bang-nhan-vien-phan-2.en.md`](06-bang-nhan-vien-phan-2.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.
- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`.
- Code để làm tiếp: bảng nhân viên phần 1 `web/staff-portal/`, máy chủ thanh toán giả `api-gateway/devtools/fakepay/`, cổng API `api-gateway/`, hợp đồng `shared-contracts/api/staff.md` và `shared-contracts/schemas/staff.schema.json`.

---

## Quy tắc cho agent

1. **Không tự nghĩ ra tính năng.** Chỉ làm những gì kế hoạch nói. Chỗ nào kế hoạch không nói thì chọn cách đơn giản nhất và ghi thành câu hỏi trong báo cáo.
2. **Không đổi chỗ nào ghi "Đã chốt".** Ngưỡng 10.000đ, việc đếm két đầu ca, hai người nhận báo và giá mua thêm đã chốt; chúng nằm trong cài đặt hoặc `addons.json`, không viết cứng trong phần xử lý.
3. **Không sửa** gì trong `docs/` hay tệp `.docx` nào. Thư mục được sửa: `shared-contracts/`, `api-gateway/`, `web/staff-portal/`.
4. **Git**: làm trên nhánh `staff-board-part2`, tạo từ `origin/main`. Không đẩy lên `main`. Chỉ làm trong thư mục repo; không tạo repo, worktree hay bản sao ở chỗ khác.
5. **Xong mỗi giai đoạn phải qua hết các bước kiểm**: trong `api-gateway/`: `gofmt -l .` không in gì, `go vet ./...`, `go test -race -count=1 ./...`; trong `web/staff-portal/`: `npm run check`, từ giai đoạn 4 thêm `npm run e2e`; từ giai đoạn 5 thêm `npm run e2e` trong `api-gateway/e2e`.
6. **Không bỏ qua, chạy lại hay nới bài kiểm** cho qua. Bài kiểm phần 1 vẫn phải qua; chỉ sửa bài kiểm phần 1 khi phần 2 cố ý đổi cách chạy đó (ví dụ bấm thu tiền mặt giờ cần ca đang mở), và ghi rõ bài nào trong báo cáo.
7. **Ngôn ngữ**: code, comment, tên, tên bài kiểm, lời commit và báo cáo viết tiếng Anh. Tài liệu hợp đồng và README có hai bản: tên gốc là tiếng Việt, tệp `.en.md` là tiếng Anh, khớp từng mục.
8. **Trang**: không emoji, không biểu tượng; giữ giao diện và cỡ chữ của bảng nhân viên phần 1.
9. **Tiền**: chỉ dùng số nguyên đồng, không dùng số thập phân.

## Công cụ

- Go theo `api-gateway/go.mod` (1.27.0). Node 22.17 trở lên. Máy chưa có thì cài trước.
- `npm ci` trong `web/staff-portal`, `web/customer-portal/pos` và `api-gateway/e2e`.
- Trình duyệt cho bài kiểm: `npx playwright install --with-deps chromium webkit`.

## Cây thư mục khi xong

```text
shared-contracts/
  data/addons.json                      bảng giá mua thêm (mới)
  schemas/addon.schema.json             khuôn của bảng giá (mới)
  schemas/staff.schema.json             + Shift, CashEntry, ShiftCloseResult, DiscrepancyAlert, AddonOrder
  schemas/booth.schema.json             yêu cầu và trả lời của buồng (mới)
  api/staff.md, staff.en.md, staff.openapi.yaml       + đường gọi ca, báo lệch, mua thêm
  api/booth.md, booth.en.md, booth.openapi.yaml       (mới)
  api/gateway.md, gateway.en.md         loại booth được gọi /api/payment/booth/
api-gateway/
  config.example.json                   allowedPrefixes của booth
  devtools/fakepay/                     ca, báo lệch, mua thêm, đường gọi của buồng, bài kiểm Go
  cmd/fake-booth/                       lệnh buồng giả (mới)
  scripts/dev-up.sh                     tạo thêm khóa buồng và in cách chạy buồng giả
  e2e/                                  luồng phần 2
web/staff-portal/
  src/ thanh ca, hộp mở ca và chốt ca, thẻ mua thêm, dải báo đỏ, ca hôm nay
  src/api/mock/                         dữ liệu giả trong trình duyệt có thêm ca và mua thêm
  tests/, e2e/                          bài kiểm phần 2
```

## Giai đoạn 0. Đọc trước

- [ ] Đọc kế hoạch `06-bang-nhan-vien-phan-2.md`.
- [ ] Đọc `staff.md`, `gateway.md`, máy chủ thanh toán giả (`store.go`, `store_ops.go`, `server.go`, `sse.go`) và `src/api/` của bảng nhân viên để làm theo cùng kiểu.

## Giai đoạn 1. Hợp đồng

- [ ] `addons.json` có hai món `extra_print` (15000 đồng mỗi tấm, tối đa 10 tấm mỗi đơn) và `digital_upgrade` (10000 đồng), kèm `addon.schema.json`.
- [ ] Thêm vào `staff.schema.json`: `Shift` (mã, tiệm, tên người trực, giờ mở, số đầu ca, giờ chốt, số đếm được, ghi chú, trạng thái), `CashEntry` (giờ, số tiền, nguồn: đơn vé, vé tay hoặc mua thêm, mã tham chiếu), `ShiftCloseResult` (phải có, đếm được, chênh lệch, mức `match` | `small` | `alert`, danh sách khoản thu, báo lệch), `DiscrepancyAlert` (mã, ca, tiệm, loại `close` | `handover`, phải có, đếm được, chênh lệch, ghi chú, người nhận, giờ tạo), `AddonOrder` (mã, số buồng, món, tổng tiền, cách trả `cash` | `qr`, trạng thái `awaiting_cash` | `awaiting_payment` | `paid` | `cancelled`, lý do hủy, trạng thái in, đã mở bản số, giờ tạo, giờ trả).
- [ ] Viết các đường gọi mới của bảng nhân viên ở mục 6 kế hoạch vào `staff.md`, `staff.en.md`, `staff.openapi.yaml`, với mã lỗi `shift_already_open`, `no_open_shift`, và 409 cho đơn không còn chờ thu. Ghi rõ `confirm-cash` và `POST tickets` giờ trả 409 `no_open_shift`. Thêm `shift`, `addon`, `alert` vào sự kiện của kênh trực tiếp.
- [ ] Viết `booth.schema.json`, `booth.md`, `booth.en.md`, `booth.openapi.yaml` với ba đường gọi trong kế hoạch. Số buồng lấy từ khóa thiết bị, không lấy từ nội dung gửi lên; thiết bị buồng lạ bị 403 `unknown_booth`.
- [ ] `gateway.md`, `gateway.en.md`: loại booth được gọi `/api/payment/booth/`.

## Giai đoạn 2. Máy chủ thanh toán giả

- [ ] Cài đặt có ngưỡng (10000), người nhận (quản lý khu vực và chủ tiệm, tên mẫu), thời gian tự trả của đơn quét mã, bảng đối chiếu thiết bị buồng; đọc giá từ `addons.json`.
- [ ] Ca như mục 4 kế hoạch: mỗi tiệm một ca đang mở; mở ca với tên và số đầu ca; so với số đếm lúc chốt của ca trước (lệch giữa hai ca); khoản tiền mặt tính lúc bấm thu (đơn vé, vé tay, đơn mua thêm tiền mặt); 409 `no_open_shift`; chốt ca tính phải có, chênh lệch và mức; ca đã chốt không sửa được.
- [ ] Báo lệch: mức `alert` khi trị tuyệt đối của chênh lệch ≥ ngưỡng; ghi vào hộp thư giả (lưu lại, ghi log, đọc được qua `GET alerts?day`), có đủ hai người nhận.
- [ ] Mua thêm như mục 5 kế hoạch: đường gọi của buồng; giá lấy từ máy chủ; tiền mặt vào trạng thái chờ thu; quét mã tự coi như đã trả sau khoảng chờ, dùng đồng hồ của kho; bấm thu và hủy (hủy phải có lý do); trả xong thì ghi trạng thái in "chờ in" và đã mở bản số; buồng chỉ xem được đơn của mình.
- [ ] Kênh trực tiếp gửi `shift`, `addon`, `alert`.
- [ ] Bài kiểm Go như mục 9 kế hoạch, chạy bằng đồng hồ giả (`SetNowFunc`), không chờ đồng hồ thật: ngay mép 9.999đ là lệch nhỏ, 10.000đ và −10.000đ là báo, 0 là khớp.

## Giai đoạn 3. Cổng API và buồng giả

- [ ] `config.example.json`: `booth` có `allowedPrefixes: ["/api/payment/booth/"]`.
- [ ] Cổng đã chuyển sẵn `X-Device-Id` và `X-Device-Kind`. Máy chủ giả đổi mã thiết bị của buồng thành số buồng bằng một bảng trong cài đặt; thiết bị buồng lạ bị 403 `unknown_booth`. `dev-up.sh` ghi bảng đó cho khóa buồng nó tạo.
- [ ] Bài kiểm Go của cổng: khóa buồng gọi đường của bảng nhân viên hay iPad bị 403, khóa bảng nhân viên hay iPad gọi đường của buồng bị 403.
- [ ] `cmd/fake-booth`: lệnh đọc địa chỉ cổng và khóa buồng từ cờ hoặc biến môi trường rồi tạo đơn mua thêm, ví dụ `fake-booth -prints 1 -pay cash`, xong in đơn ra. Không bao giờ in khóa.
- [ ] `dev-up.sh` tạo thêm một khóa buồng tên "Booth 1" và in sẵn lệnh chạy buồng giả, khóa chỉ nằm trong dòng đặt biến môi trường, không nằm trong log.

## Giai đoạn 4. Bảng nhân viên

- [ ] Các màn ở mục 7 kế hoạch: thanh ca, hộp mở ca, hộp chốt ca có danh sách khoản tiền mặt, thẻ mua thêm ở cột "Cần xử lý", phần mua thêm trong bảng đơn, dải báo đỏ, phần "Ca hôm nay".
- [ ] Chưa mở ca thì các nút thu tiền mặt hiện "Mở ca trước khi thu tiền mặt" thay vì gọi máy chủ.
- [ ] Ô nhập tiền dùng bàn phím số và định dạng tiền Việt; thẻ mua thêm đổi màu nhắc sau số phút trong `config.ts`.
- [ ] Dữ liệu giả trong trình duyệt: ca, mua thêm, báo lệch, có nút trên bảng điều khiển giả để tạo đơn mua thêm tiền mặt và quét mã.
- [ ] Bài kiểm nhỏ cho phần tính toán và định dạng; bài kiểm trên trình duyệt cho mở ca, thu tiền mặt, đơn mua thêm, chốt ca khớp, lệch nhỏ, lệch phải báo có dải đỏ.

## Giai đoạn 5. Luồng trọn vẹn

- [ ] Mở rộng bài kiểm trọn luồng qua cổng: mở ca trên bảng, buồng giả dùng khóa buồng tạo đơn mua thêm tiền mặt qua cổng, thẻ hiện ra, bấm "Đã thu", mua một vé tiền mặt trên trang mua vé rồi bấm "Đã thu", chốt ca với số đếm lệch 20.000đ, dải đỏ hiện và báo lệch có đủ hai người nhận.
- [ ] Chỉ dùng kiểu kiểm có chờ (`await expect(...)`), không kiểm ngay sau khi mở trang.

## Giai đoạn 6. README và báo cáo

- [ ] Cập nhật README (tiếng Việt và tiếng Anh) của `web/staff-portal` và `api-gateway`: ca, mua thêm, lệnh buồng giả, cài đặt ngưỡng và người nhận.
- [ ] Xóa nhánh `gateway-e2e-url` và `gateway-e2e-url-gw` trên GitHub, mỗi nhánh chỉ xóa khi `git merge-base --is-ancestor origin/<branch> origin/main` qua.
- [ ] Đẩy nhánh `staff-board-part2` và chờ GitHub Actions chạy xanh ở lần lưu code cuối.
- [ ] Viết tệp báo cáo bằng cách **chạy** khối lệnh dưới (không tự gõ báo cáo), thêm mục ngắn "## What I changed", rồi đẩy lên thành lần lưu cuối, chỉ chứa tệp đó.

## Giai đoạn 7. Vé tay trả bằng chuyển khoản, và thẻ máy in (thêm ngày 26/12)

Mục 12 của kế hoạch ghi làm gì và vì sao. Đã làm trên nhánh `staff-print`:

- [x] Hợp đồng: `method` và `repeatCode` trong `POST /tickets`, câu trả lời `{ order, handover }`, thông tin chuyển khoản trong `StaffOrder.bank`, `POST /repeat-offers`, ở `staff.md`, `staff.en.md`, tệp OpenAPI và schema.
- [x] Dịch vụ thanh toán và máy chủ thanh toán giả bằng Go, kiểm bằng cùng một bộ bài kiểm hợp đồng. Luật tiền chạy trên PostgreSQL thật: đúng và sai số tiền, về trễ, trả hai lần, hai cổng cùng báo một khoản, hủy rồi tiền mới về.
- [x] Bảng nhân viên: chọn tiền mặt hay chuyển khoản, hộp mã QR, mã vé tự hiện, mở lại hoặc hủy, mã vé cũ.
- [x] Thẻ máy in theo mục 4 của `print.md`, có `VITE_PRINT_API`, máy in giả cho mọi trạng thái (`?print=`), bài kiểm nhỏ và bài kiểm trên trình duyệt.
- [ ] Dựng bảng với địa chỉ in và cho phép địa chỉ đó ở cổng, khi `print-worker` đã gộp vào.
- [ ] Thử cả hai trên máy của tiệm: chuyển khoản thật qua payOS và SePay, máy in thật.

## Thế nào là xong

- Phần kiểm Go, `npm run check` và `npm run e2e` của bảng nhân viên, bài kiểm trọn luồng qua cổng đều qua, trên máy agent và trên GitHub Actions.
- Phần kiểm của trang mua vé, trang gửi ảnh nền và trang tải ảnh số vẫn qua trên GitHub Actions.
- Không đụng gì trong `docs/`, không đẩy gì lên `main`.

## Mẫu báo cáo bàn giao

Chạy khối lệnh dưới từ thư mục gốc của repo. Nó ghi nguyên kết quả các bước kiểm và mã lần lưu đã kiểm vào tệp báo cáo. Thêm mục ngắn "## What I changed" ở cuối tệp, commit riêng tệp đó, rồi đẩy nhánh `staff-board-part2`. Trong khung chat chỉ ghi mã lần lưu đã kiểm và mã lần lưu báo cáo.

```bash
R=agent-reports/2026-12-20-staff-board-part2.md
mkdir -p agent-reports
run() { echo; echo "\$ $1"; (bash -c "$1") 2>&1; echo "[exit code $?]"; }
{
  echo "# Staff board part 2"; echo; echo "Tested commit: $(git rev-parse HEAD)"; echo; echo '~~~text'
  run 'go version; node --version'
  run 'cd api-gateway && gofmt -l . && go vet ./... && go test -race -count=1 ./...'
  run 'cd web/staff-portal && npm ci && npm run check'
  run 'cd web/staff-portal && npm run e2e'
  run 'cd web/customer-portal/pos && npm ci'
  run 'cd api-gateway/e2e && npm ci && npm run e2e'
  run 'git ls-remote --heads origin'
  run 'gh run list --branch staff-board-part2 --limit 3'
  run 'git status --short'
  echo '~~~'
} > "$R"
```
