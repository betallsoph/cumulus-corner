# Các bước làm: Giữ lượt chụp cho khách ra quầy rồi vô lại

Tệp này ghi các bước cho [`18-giu-luot-chup.md`](18-giu-luot-chup.md). Bản tiếng Anh: [`18-giu-luot-chup-implement.en.md`](18-giu-luot-chup-implement.en.md).

## Giai đoạn 1: hợp đồng và máy chủ

- [x] `RedeemedTicket` có thêm `resume`, hai mã lỗi `reshoot_not_paid` và `other_booth`.
- [x] Dịch vụ thanh toán: phiên giữ mã vé, giờ ra ngoài, giờ quay lại; không phát trùng mã đang giữ.
- [x] Máy chủ giả làm y vậy. Bài kiểm chung chạy trên cả hai.

## Giai đoạn 2: app buồng

- [x] Bấm "Xác nhận" thì cất lượt, hiện câu mời ra quầy, rồi về màn nhập mã.
- [x] Nhập mã vé cũ thì mở lại lượt, chụp thêm đúng số tấm.
- [x] Chưa trả tiền, nhầm buồng, không còn lượt để mở: mỗi cái một câu trên màn nhập mã.
- [x] Quá 45 phút thì ghép và in ngầm.
- [x] Tắt ngang rồi bật lại thì lượt đã cất vẫn còn.

## Giai đoạn 3: quầy

- [x] Thẻ đơn chụp lại trên bảng nhân viên nhắc mời khách vô lại buồng bằng mã vé cũ.

## Giai đoạn 4: kiểm

- [ ] Bài kiểm của dịch vụ thanh toán, máy chủ giả, bảng nhân viên và app đều xanh trên GitHub.
- [ ] Chạy thử trên Mac thật: khách A ra ngoài, khách B chụp trọn lượt, khách A quay lại.

## Giai đoạn 5: hai buồng

- [ ] Chờ PO coi mục 7 của kế hoạch.
