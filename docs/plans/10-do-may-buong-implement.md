# Các bước làm: Đo coi buồng cần máy nào

Tệp này ghi các bước làm bản đo, theo thứ tự. Mỗi ô là một việc làm xong, kiểm được. Làm xong ô nào thì đánh dấu ô đó trong cùng commit với code.

- Kế hoạch (làm gì, vì sao): [`10-do-may-buong.md`](10-do-may-buong.md). Hai tệp nói khác nhau thì theo kế hoạch.
- Bản tiếng Anh: [`10-do-may-buong-implement.en.md`](10-do-may-buong-implement.en.md) và [`10-do-may-buong.en.md`](10-do-may-buong.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.
- Luật cho agent: theo mục "Luật cho agent" của [`08-app-buong-chup-implement.md`](08-app-buong-chup-implement.md).

Đầu mỗi giai đoạn: mở [`apple-docs.md`](../../cumulus-corner-app/docs/apple-docs.md), đọc lại các trang liên quan coi Apple có đổi gì không, ghi ngày đọc rồi mới viết code.

**Chờ PO gật** ba câu ở mục 10 của kế hoạch rồi mới bắt đầu.

---

## Giai đoạn 1. Chuẩn bị mô hình (làm trên cloud, không cần máy Mac)

- [ ] Tải ba mô hình từ trang chính thức, đọc tệp LICENSE đi kèm, ghi tên, nguồn, giấy phép, mã SHA-256 vào `cumulus-corner-app/models/README.md`. Tệp mô hình nằm ngoài git.
- [ ] Đổi MODNet và Robust Video Matting sang Core ML ở cỡ cố định, số 16 bit. Thử hai cỡ vào: 512 và 768 điểm ảnh.
- [ ] So kết quả bản gốc với bản đã đổi trên cùng vài ảnh vẽ sẵn, lệch quá 1 phần trăm thì coi lại.

## Giai đoạn 2. Thấy mình trong cảnh nền (trên máy Mac)

- [ ] Ghi rõ bản ngôn ngữ shader (4.1) trong khối chạy shader, kèm bài kiểm.
- [ ] Dời phần camera từ nhánh đang cất vào khối `BoothCamera`. ShaderLab chọn được nguồn hình là camera, xin quyền camera đàng hoàng.
- [ ] Khối `BoothMatte` với bản Vision trước.
- [ ] Khúc ghép trong `BoothRender`: cảnh nền, người, viền. Thanh kéo cho độ mềm viền và khớp màu.
- [ ] Bài kiểm dùng camera giả phát ảnh vẽ, không cần người đứng trước máy.

**Xong khi**: PO đứng trước máy, thấy mình trong cảnh nền, cử động mượt.

## Giai đoạn 3. Mô hình chạy trong Metal 4

- [ ] Coi máy của PO có `metal-package-builder` chưa, và gói Metal có nạp được lúc app đang chạy không. Cần tải thêm Metal Toolchain thì hỏi PO trước.
- [ ] Đổi mô hình sang gói Metal bằng `metal-package-builder`, chạy trong chuỗi lệnh Metal 4. Không đổi được hay chạy sai thì ghi lại lý do và đo tạm bằng Core ML.
- [ ] Chạy cùng mô hình đó bằng Core AI, so tốc độ và độ trễ với đường Metal 4.
- [ ] Nút đổi qua lại giữa Vision, MODNet, Robust Video Matting ngay lúc đang soi.
- [ ] Mỗi mô hình đo 2 phút, ra bảng so. PO nhìn viền rồi chọn.

## Giai đoạn 4. Đủ bộ rồi đo 20 phút

- [ ] Đoán độ sâu 1 trên 3 khung, tô sáng theo độ sâu, bóng, viền sáng.
- [ ] Phóng lên 5120 × 2880.
- [ ] Nút "Đo 20 phút", ghi tệp số theo mục 5 của kế hoạch.
- [ ] Chạy hai lần trên MacBook Air M4.

## Giai đoạn 5. Kết luận

- [ ] Ghi bảng số và kết luận vào docx mục 3.4 và 3.10, bỏ chữ "ước" ở chỗ đã có số thật.
- [ ] Nói rõ cho PO: mua được máy nào, còn thiếu số nào.
