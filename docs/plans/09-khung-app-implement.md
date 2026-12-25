# Các bước làm: Khung của app buồng chụp

Tệp này ghi các bước dựng khung, theo thứ tự. Mỗi ô là một việc làm xong, kiểm được. Làm xong ô nào thì đánh dấu ô đó trong cùng commit với code.

- Kế hoạch (làm gì, vì sao): [`09-khung-app.md`](09-khung-app.md). Hai tệp nói khác nhau thì theo kế hoạch.
- Bản tiếng Anh: [`09-khung-app-implement.en.md`](09-khung-app-implement.en.md) và [`09-khung-app.en.md`](09-khung-app.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.
- Luật cho agent: theo mục "Luật cho agent" của [`08-app-buong-chup-implement.md`](08-app-buong-chup-implement.md).

---

## Giai đoạn 1. Dời nhà, không đổi hình

Khách và PO không thấy gì khác. Dời code đang có vào đúng chỗ, sửa hai chỗ sau này dễ gãy (mục 10 của kế hoạch).

- [x] Đổi tên khối lõi `BoothKit` thành `BoothCore`, chia vào `Flow/` và `Booth/`. Thư mục gói vẫn tên `BoothKit`.
- [x] Bước mang mã bằng chữ, không mang số thứ tự. Thứ tự là một danh sách riêng; bước không tự biết trước nó và sau nó là ai.
- [x] Những gì khách đã chọn chia theo bước (`BoothCore/Steps/`), không dồn hết vào `FlowModel`. Khách mới vào là thay nguyên bộ, không xóa từng món.
- [x] Tách `PanelUI` thành `BoothDesign` (phông, màu, nút, ô giữ chỗ) và `BoothScreens`.
- [x] `BoothScreens/Steps/`: chín thư mục, mỗi thư mục có màn trên bảng bấm, màn trên màn lớn và câu chữ của bước đó. Câu chữ chung nằm ở `Shell/`.
- [x] App `CumulusCorner` chỉ còn phần mở app và hai cửa sổ.
- [x] Bài kiểm dời theo khối. Bài bấm trọn luồng giữ nguyên, không sửa một chữ nào.
- [x] `cumulus-corner-app/docs/README.md`: bảng "muốn làm gì thì vô đâu", lệnh chạy bài kiểm, cách mở ShaderLab.

**Xong khi**: bài kiểm cũ qua hết, ảnh chụp chín màn trước và sau giống nhau.

## Giai đoạn 2. ShaderLab

- [x] Khối `BoothRender`: đọc tệp `.json` của hiệu ứng, dựng shader từ tệp nguồn lúc đang chạy, chạy một hiệu ứng lên một ảnh bằng Metal 4, trả ảnh ra và số mili giây GPU.
- [x] `Shared/`: phần chung cho shader, có ghi chú ngắn để PO đọc hiểu.
- [x] Gói `ShaderLab` như mục 6 của kế hoạch, mở bằng Terminal hoặc bằng Xcode.
- [x] Ba hiệu ứng mẫu trong `Drafts/`: `Grade`, `Grain`, `Vignette`. Mỗi tệp có ghi chú từng dòng quan trọng, vì PO sẽ đọc và sửa.
- [x] Nút "Hiệu ứng mới": hỏi tên, tạo thư mục có hai tệp mẫu chạy được ngay.
- [x] Bài kiểm theo mục 8 của kế hoạch.
- [x] Đo trên MacBook Air M4 của PO: từ lúc lưu tệp tới lúc ảnh đổi, và GPU tốn bao lâu cho từng mẫu ở 1552 × 1552 và ở 5120 × 2880.
- [x] Thêm phần này vào việc `booth-app` trên GitHub. Thêm lời nhắc ghi chú `PATCH(` quá 90 ngày, chỉ nhắc, không chặn.

**Xong khi**: PO bấm chạy ShaderLab, kéo thanh, sửa một số trong tệp `.metal`, lưu, thấy ảnh đổi ngay.

## Giai đoạn 3. Đưa hiệu ứng đầu tiên vào buồng

**Chờ PO** chọn hiệu ứng và cho làm tiếp phần camera.

- [ ] Dời hiệu ứng đã ưng qua `BoothRender/Effects/`, thêm ảnh mẫu.
- [x] Lấy phần camera ở nhánh riêng về thành khối `BoothCamera`.
- [ ] Hiệu ứng chạy trên hình soi, nằm sau công tắc.

## Giai đoạn 4. Máy chủ của tiệm

Làm ngày 25/12; nó làm những gì thì xem giai đoạn 6 của [`08-app-buong-chup-implement.md`](08-app-buong-chup-implement.md).

- [x] Khối `BoothServer`: tệp cài đặt, một chỗ gọi mạng, mỗi việc một cửa, mọi lỗi nằm trong một danh sách.
- [x] Hàng đợi trong `BoothStore`: mỗi việc một tệp nhỏ, nằm trong thư mục của lượt khách.
- [x] Thư mục `Shop/` trong app nối hai khối đó; khối này không biết khối kia.
- [x] `ImportTests` kiểm khối mới được dùng những gì.

## Lệnh chạy

```
cd cumulus-corner-app/BoothKit && swift test
cd cumulus-corner-app/ShaderLab && swift run ShaderLab
```
