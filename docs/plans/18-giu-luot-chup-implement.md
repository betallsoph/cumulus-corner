# Các bước làm: Chụp lại trả tiền ở quầy, và giữ lượt chụp trên máy chủ của tiệm

Tệp này ghi các bước cho [`18-giu-luot-chup.md`](18-giu-luot-chup.md). Bản tiếng Anh: [`18-giu-luot-chup-implement.en.md`](18-giu-luot-chup-implement.en.md).

## Giai đoạn 1: hợp đồng và máy chủ

- [x] Gỡ cách "ra trả tiền rồi nhập lại mã vé" ra khỏi hợp đồng, dịch vụ thanh toán, máy chủ giả.
- [x] Một đơn chứa được chụp lại cùng với in thêm và ảnh số; đơn mới thay mọi đơn chưa trả của phiên.
- [x] Máy chủ giả làm y vậy. Bài kiểm chung chạy trên cả hai.

## Giai đoạn 2: app buồng

- [x] Bấm "Chụp luôn" là chụp liền, xong tự về bước chọn ảnh.
- [x] Ghép hai tờ, giữ lại chờ tiền; có tiền in tờ chính, hủy thì in tờ dự phòng.
- [x] Bước mua thêm và màn cuối nhắc khoản cần trả; mua thêm gì thì chung một đơn.
- [x] Tắt ngang, rớt mạng, mất câu trả lời: không in hai lần, không mất tờ ảnh.

## Giai đoạn 3: quầy

- [x] Thẻ nói đơn này đang giữ ảnh chưa in; bấm "Hủy" thì cửa sổ nói máy sẽ in tờ nào.

## Giai đoạn 4: kiểm

- [x] Bài kiểm của dịch vụ thanh toán, máy chủ giả, bảng nhân viên và app đều xanh trên GitHub.
- [ ] Chạy thử trên Mac thật, từ mua vé tới lúc in: một lượt trả tiền, một lượt hủy.

## Giai đoạn 5: hai buồng

- [ ] PO coi mục 7 của kế hoạch và trả lời câu 3 ở mục 9.
- [ ] Làm trước khi buồng thứ hai chạy, đo trên hai máy thật.
