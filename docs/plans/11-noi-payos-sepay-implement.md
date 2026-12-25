# Các bước làm: Nối payOS và SePay

Tệp này ghi các bước nối hai bên thu tiền vào dịch vụ `payment`. Claude viết code ngày 25/12 nên các ô dưới đây đã đánh dấu; để lại cho người làm tiếp biết đã làm gì, theo thứ tự nào, kiểm bằng cách nào.

- Kế hoạch (làm gì, vì sao): [`11-noi-payos-sepay.md`](11-noi-payos-sepay.md). Hai tệp nói khác nhau thì theo kế hoạch.
- Bản tiếng Anh: [`11-noi-payos-sepay-implement.en.md`](11-noi-payos-sepay-implement.en.md) và [`11-noi-payos-sepay.en.md`](11-noi-payos-sepay.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.
- Cách chạy, cài đặt, mã nằm ở đâu: `services/core-services/payment/README.md`.

---

## Luật cho agent sửa tiếp

Bảy luật trong [`07-thanh-toan-that-implement.md`](07-thanh-toan-that-implement.md) vẫn áp dụng, thêm:

1. Đọc lại tài liệu mới nhất của payOS và SePay trước khi sửa phần của họ, rồi ghi ngày đọc vào đầu tệp trong `src/providers/`.
2. Không gọi ra ngoài khi đang mở một lần ghi vào cơ sở dữ liệu.
3. Không ghi câu trả lời, khóa hay nguyên văn tin báo của hai bên vào nhật ký.
4. Bài kiểm không bao giờ gọi payOS hay SePay thật.

## Giai đoạn 1. Dữ liệu

- [x] `migrations/0002_providers.sql`: bảng `payment_requests` (mã QR nào của đơn nào); thêm cột đường báo, số tài khoản, mã ngân hàng, và "cùng khoản với tin nào" cho `bank_transfers`.
- [x] Thử chạy trên dữ liệu có sẵn từ bản trước.

## Giai đoạn 2. Từng bên

- [x] `src/providers/provider.ts`: mỗi bên phải biết tạo mã, đọc tin báo, trả lời, và hỏi lại.
- [x] `src/providers/payos.ts`, `src/providers/sepay.ts`, phần dùng chung trong `read.ts`.
- [x] `src/providers/from-env.ts`: đọc khóa từ biến môi trường, thiếu là dừng.

## Giai đoạn 3. Ráp vào đơn

- [x] `src/qr.ts`: thử lần lượt từng bên, cho bên hỏng nghỉ, nhớ mã nào của đơn nào.
- [x] `src/orders.ts`, `src/addons.ts`: xin mã trước, rồi mới ghi đơn.
- [x] `src/bank.ts`: tìm đơn theo con số riêng, nhận ra hai tin cùng một khoản.
- [x] `src/ask.ts`: tự hỏi lại.

## Giai đoạn 4. Kiểm

- [x] `test/fake-providers.ts`: payOS giả và SePay giả. `test/providers.test.ts`: các bài kiểm ở mục 10 của kế hoạch.
- [x] README, `.env.example`, `settings.example.json`.

## Kiểm lại

```bash
cd services/core-services/payment && TEST_DATABASE_URL=... npm run check
cd api-gateway/e2e && DATABASE_URL=... npm run e2e:real
```

## Còn lại trước khi thu tiền thật

- [ ] PO mở tài khoản payOS và SePay, tự bỏ khóa vào máy chủ.
- [ ] Gateway trên cloud: nhận tin báo, lưu, trả lời từng bên đúng câu họ đòi, rồi đẩy xuống cổng 7002 của tiệm. Phải giữ nguyên văn tin báo và hai dòng `X-SePay-Signature`, `X-SePay-Timestamp`, vì tiệm kiểm chữ ký lại lần nữa.
- [ ] Đăng ký địa chỉ nhận tin báo với hai bên.
- [ ] Thử SePay ở chế độ thử của họ, rồi thử cả hai bên bằng tiền thật, số nhỏ. Đi hết danh sách ở mục 11 của kế hoạch.
