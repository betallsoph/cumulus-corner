# Các bước làm: Thanh toán thật, phần 1

Tệp này ghi các bước làm dịch vụ `payment`. Claude viết code ngày 22/12, nên các ô dưới đây đã đánh dấu xong; giữ lại để ai sửa tiếp biết đã làm gì, theo thứ tự nào, và kiểm bằng gì.

- Kế hoạch (làm gì, vì sao): [`07-thanh-toan-that.md`](07-thanh-toan-that.md). Hai tệp nói khác nhau thì theo kế hoạch.
- Bản tiếng Anh: [`07-thanh-toan-that-implement.en.md`](07-thanh-toan-that-implement.en.md) và [`07-thanh-toan-that.en.md`](07-thanh-toan-that.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.
- Cách chạy, cài đặt, mã nằm ở đâu: `services/core-services/payment/README.md`.

---

## Luật cho agent sửa tiếp

1. Chỉ làm đúng điều kế hoạch ghi. Chỗ nào kế hoạch không nói thì chọn cách đơn giản nhất và ghi thành câu hỏi.
2. Con số nào cũng nằm trong cài đặt (`src/settings.ts`), giá nằm trong `shared-contracts/data/`. Không viết cứng trong code.
3. Tiền là số nguyên đồng. Đổi tiền, trạng thái đơn và vé phải nằm chung một lần ghi (`tx` trong `src/db.ts`).
4. Mã vé 6 số và số Zalo đầy đủ không được vào nhật ký, không được ra bảng nhân viên.
5. Tệp SQL trong `migrations/` đã lên `main` thì không sửa, chỉ thêm tệp mới. Dịch vụ từ chối chạy nếu tệp cũ bị đổi.
6. Bài kiểm dùng đồng hồ giả, không chờ giờ thật. Không bỏ qua, không chạy lại, không nới bài kiểm để cho qua.
7. Đổi câu trả lời của một đường gọi thì sửa hợp đồng (vi, en, OpenAPI), máy chủ giả và dịch vụ thật trong cùng một nhánh. `contract.test.ts` chạy trên cả hai để bắt chỗ lệch.

## Giai đoạn 1. Hợp đồng

- [x] `booth`: đổi mã vé lấy phiên chụp, lỗi 404 `ticket_not_usable` và 429 `too_many_attempts` kèm `Retry-After`.
- [x] `staff`: danh sách tiền chưa rõ đơn, đóng một khoản, buồng bị khóa, vé đã vào chụp.
- [x] Mã đơn mẫu trong `pos` đổi thành `DL1-417`.

## Giai đoạn 2. Khung dịch vụ

- [x] Node.js 22.18, TypeScript chạy thẳng, Fastify, `pg`, PostgreSQL 16.
- [x] Tệp SQL đánh số, chạy lúc bật dịch vụ, có dấu kiểm để biết tệp cũ bị đổi.
- [x] Cài đặt đọc từ JSON, gõ sai tên mục thì không chạy.
- [x] Hai cổng mạng riêng: 7001 cho cổng API, 7002 cho tin báo của ngân hàng.

## Giai đoạn 3. Đơn, tiền về, vé

- [x] Đơn vé với đủ trạng thái như máy chủ giả, giá chép vào đơn.
- [x] Ghép tiền theo bảng ở mục 4 của kế hoạch, một mã giao dịch chỉ ghi một lần.
- [x] Ngân hàng giả ký tin y như ngân hàng thật, có lệnh `npm run fake-bank`.
- [x] Mã 6 số, đổi một lần, gửi lại trong 2 phút, khóa buồng sau 5 lần sai, xóa mã khi hết dùng.

## Giai đoạn 4. Ca làm, mua thêm, sao lưu

- [x] Ca, két, báo lệch, đơn mua thêm như bảng nhân viên phần 2.
- [x] Kênh liền tay cho iPad và bảng nhân viên.
- [x] Chép bản dự phòng sau khi đóng ca, giữ 14 ngày.

## Giai đoạn 5. Bảng nhân viên và máy chủ giả

- [x] Thẻ tiền chưa rõ đơn, thẻ buồng bị khóa, dòng "Vào chụp" trong chi tiết đơn.
- [x] Máy chủ giả và buồng giả biết đổi mã vé (`fake-booth -redeem`).
- [x] Sửa bốn lỗi cũ thấy được khi chạy thật: hộp thoại nằm dưới đáy trang, bảng đơn bị ép mất khi mở chi tiết, số phút chờ đứng yên, thẻ bị hụt khi tin mới tới đúng lúc bảng đang tải lại.

## Giai đoạn 6. Chạy cả tiệm và kiểm trên GitHub

- [x] `PAYMENT=real ./api-gateway/scripts/dev-up.sh` bật cả tiệm với dịch vụ thật.
- [x] Bài kiểm trọn luồng qua cổng chạy với cả hai máy chủ; bản thật có thêm bài tắt ngang giữa ca rồi bật lại.
- [x] GitHub chạy bộ kiểm trên PostgreSQL thật và bài hợp đồng trên máy chủ giả.

## Kiểm lại

```bash
cd services/core-services/payment && TEST_DATABASE_URL=... npm run check
cd api-gateway && go vet ./... && go test -race -count=1 ./...
cd web/staff-portal && npm run check && npm run e2e
cd api-gateway/e2e && npm run e2e && DATABASE_URL=... npm run e2e:real
```

## Còn lại trước khi chạy ở tiệm

- [ ] Chạy thử trên máy Mac với Docker Desktop hoặc OrbStack (lúc viết chỉ chạy được trên Linux với PostgreSQL cài sẵn, tệp `compose.yaml` mới kiểm cú pháp).
- [x] Viết phần nối payOS và SePay, thử với bản giả: [`11-noi-payos-sepay-implement.md`](11-noi-payos-sepay-implement.md).
- [ ] Thử payOS và SePay bằng tài khoản thật. payOS cho cá nhân mở bằng CCCD, chưa cần giấy phép kinh doanh (docx 8.2). PO chốt tài khoản nhận tiền.
- [x] Đóng gói để chạy trên máy chủ của tiệm, tự bật lại khi có điện, chỗ để bản sao lưu ở ổ khác: [`15-cai-tiem-len-mot-may.md`](15-cai-tiem-len-mot-may.md). Chưa cài trên máy thật.
- [ ] Tuần đầu có khách: đối chiếu sao kê ngân hàng với bảng mỗi cuối ngày.
