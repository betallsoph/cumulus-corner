# Các bước làm: Đưa ảnh lên cloud

Tệp này ghi các bước làm đường đi của ảnh số từ buồng tới điện thoại của khách. Claude viết code ngày 25/12 nên các ô dưới đây đã đánh dấu; để lại cho người làm tiếp biết đã làm gì, theo thứ tự nào, kiểm bằng cách nào.

- Kế hoạch (làm gì, vì sao): [`14-dua-anh-len-cloud.md`](14-dua-anh-len-cloud.md). Hai tệp nói khác nhau thì theo kế hoạch.
- Bản tiếng Anh: [`14-dua-anh-len-cloud-implement.en.md`](14-dua-anh-len-cloud-implement.en.md) và [`14-dua-anh-len-cloud.en.md`](14-dua-anh-len-cloud.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.
- Cách chạy, cài đặt, mã nằm ở đâu: `services/media-offload-services/cloud-uploader/README.md` và `infrastructure/cloudflare/download-api/README.md`.

---

## Luật cho agent sửa tiếp

1. Mọi thứ đụng tới kho ảnh phải đi qua `src/storage.ts` của Worker. Trong đó không được xài thứ gì chỉ R2 mới có.
2. Lúc lần chụp còn khóa, không câu trả lời nào được dẫn tới bản gốc, ảnh nhỏ không chữ chìm hay tệp nén. Bài kiểm cho chuyện này phải giữ.
3. Không bao giờ ghi nguyên mã của lần chụp, khóa hay link đã ký vào nhật ký, tên tệp hay câu báo lỗi.
4. Không gọi ra ngoài khi đang mở một lần ghi vào database.
5. Tệp migration đã chạy rồi thì không sửa, thêm tệp mới. Bảng mới trong schema `media` phải bật Row Level Security và chỉ cấp đúng quyền Worker cần.
6. Bài kiểm không bao giờ gọi tài khoản Cloudflare hay Supabase thật.
7. Muốn đổi cách hai bên nói chuyện thì sửa hợp đồng trước, cả hai thứ tiếng, tệp OpenAPI và schema. Rồi sửa Worker và cloud giả cùng lúc.

## Giai đoạn 1. Hợp đồng

- [x] `shared-contracts/api/media.md`: mấy chi tiết bản đầu còn bỏ ngỏ (danh sách ghi trong commit), cùng `media.openapi.yaml`, `schemas/media.schema.json`.
- [x] `download.md` và tệp OpenAPI của nó: 503 `not_available` khi chưa mở bán, và một tệp còn khóa thì trông ra sao.

## Giai đoạn 2. Phía cloud

- [x] `migrations/0001_init.sql`: schema `media`, Row Level Security, vai trò `media_api`. `scripts/migrate.ts`, `scripts/shop-key.ts`.
- [x] `src/storage.ts`: liệt kê, link đẩy lên, link tải về, xóa.
- [x] `src/ingest.ts`: phần tiệm gọi. `src/page.ts`: phần trang gọi.
- [x] `src/app.ts`: các đường gọi, giới hạn, CORS. `src/index.ts`: cài đặt và việc dọn mỗi ngày.
- [x] `test/fake-s3.ts`: một kho nhỏ tự kiểm chữ ký, vì R2 chạy tại chỗ của `wrangler` không có link đã ký.

## Giai đoạn 3. Phía tiệm

- [x] `migrations/0001_init.sql`, `src/disk.ts`, `src/visits.ts`, `src/http/`: nhận tệp từ các buồng.
- [x] `src/pictures.ts`, `src/zip.ts`: ảnh nhỏ, chữ chìm, tệp nén.
- [x] `src/cloud.ts`, `src/upload.ts`, `src/quiet.ts`, `src/loop.ts`: đường lên cloud. `src/clean.ts`: dọn chỗ trên đĩa.
- [x] `test/fake-cloud.ts`: một cloud muốn hỏng lúc nào cũng được.

## Giai đoạn 4. Trang của khách

- [x] Nói là chưa mở bán và mời khách ra quầy. Video còn khóa thì hiện thành hình.
- [x] Khách quay lại trang còn khóa thì trang tự hỏi lại, nên mua ở quầy xong là nó tự mở.
- [x] `static/_headers`, và `infrastructure/cloudflare/download-page` để phát trang.

## Giai đoạn 5. Cả đường đi

- [x] `services/media-offload-services/cloud-uploader/e2e`: các bài ở mục 12 của kế hoạch.
- [x] Việc `photos-to-cloud` trong `.github/workflows/checks.yml`.

## Cách kiểm

```bash
export TEST_DATABASE_URL=postgres://...
cd services/media-offload-services/cloud-uploader && npm run check
cd infrastructure/cloudflare/download-api && npm run check
cd services/media-offload-services/cloud-uploader/e2e && npm run e2e
```

## Còn lại trước khi cho khách xài

- [ ] PO trả lời các câu hỏi ở mục 14 của kế hoạch, trước hết là tên miền.
- [ ] PO mở các tài khoản, rồi làm theo các bước trong `infrastructure/cloudflare/download-api/README.md`.
- [x] App buồng gửi tệp theo mục 2 của `media.md`, và in mã QR với địa chỉ của trang (kế hoạch 08).
- [ ] Bỏ mã thiết bị của các buồng vào cài đặt của `cloud-uploader` (cổng API đã chuyển `/api/media/` tới cổng 7003).
- [ ] Đi hết danh sách ở mục 13 của kế hoạch bằng một lần chụp thật, trên iPhone và máy Android, bằng Wi-Fi của tiệm và bằng 4G.
- [ ] Phải có người biết khi việc đẩy ảnh bị đứng. Bảng nhân viên chưa có báo hiệu này, nên tạm thời chỉ có `/healthz` và nhật ký.
