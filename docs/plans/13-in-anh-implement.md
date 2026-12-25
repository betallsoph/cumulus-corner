# Các bước làm: Phần in ảnh

Tệp này ghi các bước dựng `print-worker` và nối nó với các phần khác. Claude viết code ngày 25/12 nên các ô dưới đây đã đánh dấu; để lại cho người làm tiếp biết đã làm gì, theo thứ tự nào, kiểm bằng cách nào.

- Kế hoạch (làm gì, vì sao): [`13-in-anh.md`](13-in-anh.md). Hai tệp nói khác nhau thì theo kế hoạch.
- Bản tiếng Anh: [`13-in-anh-implement.en.md`](13-in-anh-implement.en.md) và [`13-in-anh.en.md`](13-in-anh.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.
- Cách chạy, cài đặt, mã nằm ở đâu: `services/core-services/print-worker/README.md`.

---

## Luật cho người sửa tiếp

1. Không bao giờ nới luật "chỉ gửi lại một tờ khi chắc chắn hình chưa tới hàng chờ in". Không ai biết chắc thì để nhân viên quyết.
2. Dòng trong bảng `print.sheets` phải được lưu trước khi CUPS nghe tới tờ đó, và số lệnh của CUPS phải được lưu trước khi gửi hình. Giữ đúng thứ tự này.
3. Bài kiểm đếm số tờ ra thật, không chỉ nhìn câu trả lời.
4. Tệp migration đã chạy rồi thì không sửa, thêm tệp mới.
5. Muốn đổi cách buồng hay bảng nhân viên nói chuyện với chương trình này thì sửa hợp đồng trước: cả hai thứ tiếng, tệp OpenAPI và schema.
6. Bài kiểm không đụng tới CUPS của máy. Nó tự bật một CUPS riêng trong thư mục tạm.

## Giai đoạn 1. Hợp đồng

- [x] `shared-contracts/api/print.md`, `print.openapi.yaml`, `schemas/print.schema.json`.

## Giai đoạn 2. Nói chuyện với máy in

- [x] `internal/ipp`: sáu câu mà chương trình cần hỏi, qua HTTP hoặc socket trong máy của CUPS, không gọi lệnh `lp`.
- [x] `internal/fakeprinter` và `cmd/fake-printer`: máy in giả biết hết giấy, kẹt, biến mất, in chậm, hay cắt ngang đường truyền.

## Giai đoạn 3. Hàng chờ

- [x] `internal/pictures`: kiểm hình và ép xuống đĩa rồi mới lưu lệnh.
- [x] `internal/queue/migrations/0001_init.sql`: bảng lệnh in, từng tờ, máy in.
- [x] `internal/queue`: mỗi máy in một người lo, các máy thay phiên nhau, đếm giấy, xóa hình cũ.
- [x] `internal/api`: các đường gọi và kênh báo liền tay.

## Giai đoạn 4. Kiểm

- [x] Tắt ngang chương trình vào lúc bất kỳ khi đang in; tờ nào cũng ra đúng một lần hoặc đợi nhân viên.
- [x] Cũng những luật đó với CUPS thật, kể cả lúc CUPS quên mất lệnh.
- [x] Việc `print-worker` trong `.github/workflows/checks.yml`.

## Giai đoạn 5. Nối các phần khác

- [x] Gateway: `/api/print/` và `/api/media/`, mỗi đường một mức dung lượng riêng.
- [x] `api-gateway/scripts/dev-up.sh` với `PRINT=fake`.
- [x] Bảng nhân viên: máy in, lệnh kẹt, danh sách in hôm nay (kế hoạch 06, mục 12).
- [x] App buồng: gửi tờ ảnh đã ghép với một mã chỉ tạo một lần (kế hoạch 08).

## Cách kiểm

```bash
export TEST_DATABASE_URL=postgres://...
cd services/core-services/print-worker && go vet ./... && go test -race ./...
cd api-gateway && go vet ./... && go test -race ./...
```

## Còn lại trước khi in thật ở tiệm

- [ ] PO mua L8050 và trả lời các câu hỏi ở mục 12 của kế hoạch.
- [ ] Đi hết mục 11 của kế hoạch với máy in thật, ghi câu trả lời vào README.
- [ ] Bỏ đúng tên khổ giấy, chất lượng, in tràn viền vào cài đặt.
- [x] Cho `print-worker` tự bật cùng Mac mini: [`15-cai-tiem-len-mot-may.md`](15-cai-tiem-len-mot-may.md). Chưa cài trên máy thật.
