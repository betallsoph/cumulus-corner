# Các bước làm: Checklist mở cửa và đóng cửa trên bảng nhân viên

Tệp này ghi các bước làm hai checklist. Claude viết code ngày 25/12 nên các ô dưới đây đã đánh dấu; để lại cho người làm tiếp biết đã làm gì, theo thứ tự nào, kiểm bằng cách nào.

- Kế hoạch (làm gì, vì sao): [`16-checklist-mo-dong-cua.md`](16-checklist-mo-dong-cua.md). Hai tệp nói khác nhau thì theo kế hoạch.
- Bản tiếng Anh: [`16-checklist-mo-dong-cua-implement.en.md`](16-checklist-mo-dong-cua-implement.en.md) và [`16-checklist-mo-dong-cua.en.md`](16-checklist-mo-dong-cua.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.
- Cách chạy, cài đặt, mã nằm ở đâu: `services/core-services/payment/README.md`, `services/media-offload-services/cloud-uploader/README.md` và `web/staff-portal/README.md`.

---

## Luật cho agent sửa tiếp

1. Không bao giờ hiện màu xanh cho thứ chưa kiểm. Phần nào tiệm chưa có thì là `off`, dịch vụ nào không trả lời thì là `problem`.
2. Không ghi cứng số buồng, số máy in hay số iPad. Danh sách luôn dựng từ cài đặt và từ câu trả lời của các dịch vụ.
3. Mục nào cũng phải có giới hạn thời gian, kể cả câu hỏi tới database. Một dịch vụ treo chỉ được làm đỏ mục của nó.
4. Kiểm là chỉ xem. Không mục nào được tạo mã QR, in giấy, đụng tới tiền hay sửa dữ liệu của dịch vụ khác.
5. Máy chủ gửi mã, bảng nhân viên giữ câu chữ. Thêm một `reason` mới thì thêm một câu nói rõ nhân viên phải làm gì.
6. Cho qua mục nào cũng phải có tên người bấm và đi vào danh sách báo quản lý.
7. Tệp migration đã chạy rồi thì không sửa, thêm tệp mới.
8. Thêm hay đổi một mục thì sửa hợp đồng trước, cả hai thứ tiếng, tệp OpenAPI và schema. Rồi sửa dịch vụ thật, máy chủ giả và dữ liệu giả của bảng cùng lúc.

## Giai đoạn 1. Hợp đồng

- [x] `shared-contracts/api/staff.md` mục 8.5, `staff.openapi.yaml`, `schemas/staff.schema.json`: các lần gọi `checklists`, tin `checklists`, và loại báo `checklist_skip` trong `GET /alerts`.
- [x] `shared-contracts/api/media.md`, `media.openapi.yaml`, `schemas/media.schema.json`: `GET /shop/outbox`.

## Giai đoạn 2. Dịch vụ đẩy ảnh

- [x] `src/outbox.ts`: số lượt chưa gửi, bị lỗi, đang nhận dở, và lượt mới nhất mỗi buồng đã gửi xong. Thêm `?before=` để buổi sáng chỉ hỏi ảnh hôm qua.
- [x] `src/cloud.ts`: hỏi thử cloud có trả lời không, và nhớ lần cuối cloud trả lời.
- [x] Lượt cũ gửi trễ không che mất lượt mới hơn.

## Giai đoạn 3. Dịch vụ thanh toán

- [x] `migrations/0005_checklists.sql`: hai bảng `checklist_runs`, `checklist_items`, và chỗ cho tin báo cho qua một mục trong bảng báo lệch két.
- [x] `src/settings.ts`: nhóm `checklists` và `services`. Dịch vụ nào để `null` là tiệm chưa có.
- [x] `src/checks.ts`: từng mục máy tự kiểm, chạy cùng lúc, có giới hạn thời gian.
- [x] `src/checklists.ts`: ghép với việc của nhân viên, tick, cho qua, xong, làm lại.
- [x] `src/alerts.ts`: một chỗ cho cả báo lệch két lẫn báo cho qua một mục.
- [x] `src/providers/`: mỗi cổng thanh toán có thêm cách hỏi thử mà không đổi gì.

## Giai đoạn 4. Máy chủ thanh toán giả

- [x] `api-gateway/devtools/fakepay/store_checklists.go`: cùng hợp đồng, có cài đặt `checklists.silent` để thử mục đỏ.
- [x] Bài hợp đồng của dịch vụ thanh toán chạy được với cả máy chủ giả (`npm run test:fake`).

## Giai đoạn 5. Bảng nhân viên

- [x] `src/api/types.ts`, `src/api/client.ts`: kiểu dữ liệu và các lần gọi.
- [x] `src/checklists.ts`: mã nào thành câu nào, mục nào có nút gì. `src/copy.ts` giữ câu chữ.
- [x] `src/state/checklist.svelte.ts`: hỏi lại khi đang mở. Câu trả lời cũ về trễ không đè lên lần bấm mới.
- [x] `ChecklistBar.svelte`, `ChecklistDialog.svelte`, `SkipItemDialog.svelte`; dải đỏ hiện thêm tin cho qua một mục.
- [x] Dữ liệu giả `src/api/mock/checklist-store.ts`, mở bằng `?checklist=` với `ok`, `offline`, `services-down`, `low-disk`, `big-shop`, `opened`, `closing`, `closing-busy`.

## Giai đoạn 6. Chạy cả tiệm

- [x] `api-gateway/scripts/dev-up.sh`: thêm `MEDIA=fake` để chạy dịch vụ đẩy ảnh với cloud giả.
- [x] Đi trọn một ngày: mở cửa, bán một vé, chụp, in, gửi ảnh, đóng ca, đóng cửa. Tắt rồi bật lại từng dịch vụ, xem mục của nó đỏ rồi xanh.

## Cách kiểm

```bash
export TEST_DATABASE_URL=postgres://...
cd services/core-services/payment && npm run check
cd services/media-offload-services/cloud-uploader && npm run check
cd api-gateway && gofmt -l . && go vet ./... && go test -race ./...
cd web/staff-portal && npm run check && npm run e2e -- --trace off
```

## Còn lại trước khi cho nhân viên xài

- [ ] PO trả lời các câu hỏi ở mục 12 của kế hoạch, trước hết là có khóa bán vé hay không, và giờ mở cửa thật.
- [ ] Trên máy của tiệm: đặt `checklists.diskPath` vào ổ chứa ảnh, đặt tên các iPad và buồng, đặt địa chỉ dịch vụ in và dịch vụ đẩy ảnh trong `services`.
- [ ] Đi hết hai checklist với máy in, iPad và cloud thật. Rút dây mạng, mở nắp máy in, tắt app buồng để xem từng mục có nói đúng không.
- [ ] App buồng báo tình trạng về máy chủ, để mục "Khách trong buồng" không phải suy ra, và có mục cho camera.
- [ ] Khi có phần nhận nền mới và bản app mới thì thêm hai mục đó.
- [ ] Gửi tin báo tới quản lý khu vực thật, chung một đường với báo lệch két.
