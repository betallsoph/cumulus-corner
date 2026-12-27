# Các bước làm: Đo coi buồng cần máy nào

Tệp này ghi các bước làm bản đo, theo thứ tự. Mỗi ô là một việc làm xong, kiểm được. Làm xong ô nào thì đánh dấu ô đó trong cùng commit với code.

- Kế hoạch (làm gì, vì sao): [`10-do-may-buong.md`](10-do-may-buong.md). Hai tệp nói khác nhau thì theo kế hoạch.
- Bản tiếng Anh: [`10-do-may-buong-implement.en.md`](10-do-may-buong-implement.en.md) và [`10-do-may-buong.en.md`](10-do-may-buong.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.
- Luật cho agent: theo mục "Luật cho agent" của [`08-app-buong-chup-implement.md`](08-app-buong-chup-implement.md).

Đầu mỗi giai đoạn: mở [`apple-docs.md`](../../cumulus-corner-app/docs/apple-docs.md), đọc lại các trang liên quan coi Apple có đổi gì không, ghi ngày đọc rồi mới viết code.

PO chọn ngày 25/12: dùng Vision trước, không tải mô hình nào.

---

## Giai đoạn 1. Viết code (làm trên cloud, máy Mac của GitHub dựng thử)

- [x] Ghi rõ bản ngôn ngữ shader (4.1) trong khối chạy shader.
- [x] Dời phần camera từ nhánh đang cất vào khối `BoothCamera`.
- [x] Khối `BoothMatte` với một cửa chung và bản Vision ba mức.
- [x] Khúc ghép trong `BoothRender`: cảnh nền, bóng, người, viền sáng, khớp màu.
- [x] Phóng lên 5120 × 2880 bằng MetalFX.
- [x] ShaderLab có thêm màn "Soi gương": camera, chọn mức Vision, thanh kéo, nút "Đo 2 phút" và "Đo 20 phút" ghi tệp số theo mục 5 của kế hoạch.
- [x] Bài kiểm dùng camera giả phát ảnh vẽ, không cần người đứng trước máy.

**Xong khi**: GitHub chạy xanh. Máy Mac của GitHub không có GPU chạy Metal 4 nên chưa kiểm được hình ra đúng hay chưa.

## Giai đoạn 2. Chạy trên máy Mac của PO

- [x] Chạy hết bài kiểm, kể cả bài vẽ hình mà GitHub bỏ qua, sửa cho đúng rồi mới gộp.
- [x] PO cho phép camera, ngồi trước máy, thấy mình trong cảnh nền.
- [x] Đo với camera thật: mức Nhanh và mức Vừa, mỗi mức 1 phút. Mức Kỹ đã loại, vì con Air chỉ được 16 hình một giây. Giữ mức Vừa.
- [ ] PO nhìn viền tóc, tay, kính ở cỡ ảnh in.

## Giai đoạn 3. Chỉ làm khi viền của Vision không đẹp

- [ ] Hỏi PO trước khi tải mô hình. Đọc tệp LICENSE đi kèm, ghi tên, nguồn, giấy phép, mã SHA-256 vào `cumulus-corner-app/models/README.md`. Tệp mô hình nằm ngoài git.
- [ ] Coi máy của PO có `metal-package-builder` chưa. Cần tải thêm Metal Toolchain thì hỏi PO trước.
- [ ] Đổi mô hình, chạy trong chuỗi lệnh Metal 4, so với chạy bằng Core AI.
- [ ] Thêm đoán độ sâu 1 trên 3 khung và tô sáng theo độ sâu.

## Giai đoạn 4. Đo liền 5 phút

- [x] Chạy liền 5 phút trên MacBook Air M4 bằng hình vẽ.
- [x] Đo cả buồng làm việc cùng lúc bằng `ShaderLab --booth`: soi gương, dựng ảnh, tờ in, GIF, bộ nhớ sau mười lượt khách.
- [x] Chạy liền 5 phút bằng camera thật, có người ngồi trước máy, bật da mịn và tay nhân vật: rớt 2,6% số hình.
- [x] Đo lại một phút sau khi cho việc tìm mặt chạy riêng: rớt đúng 1 hình.
- [ ] Chạy lại lượt 5 phút.

## Giai đoạn 5. Kết luận

- [ ] Ghi bảng số và kết luận vào docx mục 3.4 và 3.10, bỏ chữ "ước" ở chỗ đã có số thật.
- [ ] Nói rõ cho PO: mua được máy nào, còn thiếu số nào.
