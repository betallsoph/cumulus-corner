# Kế hoạch: In ảnh

Tệp này là kế hoạch cho `print-worker` (`services/core-services/print-worker/`), chương trình nhận hình đã ghép xong từ các buồng rồi đem in. Các bước làm nằm ở [`13-in-anh-implement.md`](13-in-anh-implement.md).

Bản tiếng Anh: [`13-in-anh.en.md`](13-in-anh.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`, mục 3.8 (máy in), 4.2 (dịch vụ) và 7.4 tới 7.6 (ở quầy, lúc có sự cố).
- Hợp đồng với buồng chụp và bảng nhân viên: `shared-contracts/api/print.md`.
- Tình trạng: viết ngày 25/12, code chạy qua hết bài kiểm với máy in giả và CUPS thật. **Chưa thử với máy in thật**, vì chưa mua máy.

**Cách đọc tệp này**

- **Đã chốt**: PO đã chốt. Agent không được đổi.
- **Đề xuất**: Claude gợi ý, PO chưa chốt. Con số nào cũng nằm trong cài đặt để đổi một chỗ.

---

## 1. Phần này làm gì

1. Nhận hình đã ghép xong (PNG, 1200 × 1800 điểm) từ buồng và cất cho chắc, cúp điện cũng không mất.
2. Đưa cho máy in từng tờ một, và không bao giờ tự in một tờ hai lần.
3. Báo bảng nhân viên từng lệnh, từng máy in đang ra sao: hết giấy, kẹt giấy, in quá lâu, còn bao nhiêu tờ.
4. Cho nhân viên thử lại, in lại hoặc hủy một lệnh.

## 2. Những gì đã chốt

- **Đã chốt** (PO): máy in là Epson EcoTank L8050, in 4x6 tràn viền qua CUPS trên máy Mac. Máy không tự cắt.
- **Đã chốt** (PO): tiệm đầu có một Mac mini và một máy in. Sau này thêm máy thứ hai thì hai máy xoay vòng.
- **Đã chốt** (PO): app ở buồng ghép ảnh vô khung. Chương trình này chỉ lo in.
- **Đã chốt** (PO): lệnh nào lỗi hoặc quá 60 giây thì đẩy cho nhân viên.
- **Đã chốt** (PO, 18/12): viết bằng Go.
- **Đã chốt** (PO, 23/12): hàng đợi giữa các dịch vụ là Redis Streams. Bản này chưa dùng tới, xem mục 4.

## 3. Chưa làm trong bản này, và vì sao

| Chưa làm | Vì sao |
|---|---|
| In trên máy L8050 thật | Chưa có máy. Mục 11 là danh sách cho ngày đầu |
| Redis Streams | Chỉ có một chương trình gửi, một chương trình in, xem mục 4 |
| Nút "In ở máy quầy" và máy in thứ ba cắm vào máy Windows | Tiệm đầu chưa có hai thứ đó. Lệnh lỗi nằm đợi trên bảng nhân viên |
| Đợi tiền của phần in thêm | Chương trình này không biết chuyện tiền. Đơn mua thêm thu tiền xong thì buồng mới gửi hình |
| Vạch cắt và cắt giấy | App vẽ sẵn vạch cắt vào hình. L8050 không có dao cắt; sau này có máy DNP thì cắt là thêm một tùy chọn trong cài đặt |
| Tờ kiểm tra đầu phun mỗi sáng | Tạm thời bấm ngay trên máy in |
| Tự chạy khi bật máy Mac | Làm lúc cài máy Mac mini |

## 4. Hàng đợi nằm ở đâu (đề xuất)

**Đề xuất:** bản này hàng đợi chỉ là một bảng trong PostgreSQL. Redis Streams vẫn là lựa chọn cho lúc nhiều dịch vụ cần nghe chung một tin.

- Chỉ có một chương trình đọc hàng đợi này, nên Redis lúc này chỉ là thêm một thứ phải chạy, phải sao lưu, và có thể mất.
- Docx cũng đã thấy chỗ nguy (4.3): tiền ghi vào PostgreSQL xong mà Redis chết đúng lúc đó thì lệnh in rớt. Chỉ có một database thì không có kẽ hở này.
- Khi các dịch vụ bắt đầu dùng chung tin, `print-worker` thêm một phần nhỏ ghi "đã in" và "đang kẹt" vào Redis. Bảng và hợp đồng giữ nguyên.

**Đề xuất:** chương trình chạy thẳng trên macOS, không nằm trong Docker như mục 3.8 của docx. macOS chỉ bật CUPS khi có ai gọi vào đường nội bộ của nó, mà Docker không với tới đường đó. Chạy trong Docker vẫn được, bằng cách bỏ trống `cupsSocket` và gọi cổng 631, nhưng lúc đó phải giữ CUPS thức suốt và mở nó ra mạng.

## 5. Không bao giờ in hai lần (đề xuất chi tiết)

Ảnh giấy đã ra thì không lấy lại được, còn mất một tờ thì khách phải đợi. Nên luật là: **biết chắc tờ đó chưa ra thì gửi lại; không ai biết chắc thì hỏi nhân viên.**

- Id của lệnh do buồng đặt. Gửi lại đúng id đó thì nhận lại đúng lệnh đó, không in thêm gì.
- Hình đã nằm trên ổ đĩa và lệnh đã nằm trong PostgreSQL thì mới trả lời 201. Cúp điện sau đó không mất gì.
- Tờ nào cũng được ghi lại trước khi CUPS biết tới nó. Chính database không cho thử lần hai với một tờ vẫn còn có thể ra.
- Giao một tờ theo hai bước: CUPS cấp số lệnh, ghi số đó lại, rồi mới gửi hình. Nếu chương trình chết giữa chừng, lúc bật lại nó tìm lệnh đó trong CUPS theo tên và biết hình tới nơi chưa.
- Hình chưa tới: hủy lệnh đó trong CUPS rồi gửi tờ này thành lệnh mới, tối đa 3 lần. Không bao giờ gửi hình lần hai vào cùng một lệnh CUPS, vì CUPS sẽ in cả hai.
- Hình đã tới: chỉ theo dõi thôi.
- CUPS làm mất lệnh đã có hình, bỏ cuộc, hoặc in lại từ đầu: `stuck`, lý do `unknown`. Lời nhắn bảo nhân viên coi khay giấy ra, rồi bấm thử lại hoặc hủy.

Còn một trường hợp chưa bịt được. Cúp điện xong có điện lại, CUPS tự in lại tờ đang dở, có khi trước lúc chương trình của mình kịp chạy. Chương trình nhận ra và báo nhân viên, nhưng không chặn được.

## 6. Nhiều bản: mỗi tờ là một lệnh riêng trong CUPS (đề xuất)

CUPS biết in 3 bản trong một lệnh, nhưng khi đó nó chỉ nói "xong" hoặc "lỗi" cho cả ba. Hết giấy sau tờ thứ hai thì không ai biết đã ra mấy tờ.

Mỗi tờ một lệnh CUPS thì:

- số giấy trừ đi đúng một cho mỗi tờ đã ra, không bao giờ đoán;
- bị lỗi thì chỉ in phần còn thiếu;
- máy kia có thể in tiếp phần còn lại của lệnh.

Cái giá là mỗi bản phải gửi hình một lần. Hình khoảng 2 tới 4 MB, đi trong cùng một máy Mac, chẳng đáng gì so với 12 tới 25 giây in.

## 7. Hai máy xoay vòng và lúc có chuyện (đề xuất chi tiết)

- Mỗi máy in chỉ giữ một tờ. Lệnh xếp hàng chung của cả tiệm, cũ trước mới sau, nên lệnh chưa bắt đầu thì đi máy nào cũng được.
- Hai máy cùng rảnh thì máy nào nghỉ lâu hơn nhận lệnh kế.
- Máy bị dừng thì giữ lại tờ đang có, vì tờ đó vẫn có thể ra. Mọi lệnh khác đi qua máy kia.
- Hết giấy, kẹt giấy, mở nắp, hết mực: lệnh hiện `stuck` kèm lý do. Nhân viên sửa xong thì đúng tờ đó tự chạy tiếp.
- Một tờ quá 60 giây: `too_slow`. Chương trình không hủy, vì tờ đó vẫn có thể ra. Mỗi tờ có 60 giây riêng, nếu không thì lệnh 6 bản lúc nào cũng thành "quá lâu".
- Không máy nào chạy được trong 60 giây thì lệnh đang chờ cũng hiện `stuck`. Có máy chạy lại thì tự vô hàng lại.

## 8. Giấy và mực (đề xuất chi tiết)

- Nhân viên bấm "đã nạp giấy" và ghi số tờ. Mỗi tờ in ra thì trừ một. Còn 2 tờ thì bảng nhắc.
- Số này có thể lệch khi có người rút giấy bằng tay hoặc tờ giấy bị rách. Máy in mà nói hết giấy thì tin máy in hơn tin số đếm.
- Mức mực hiện ra nếu driver có báo.

Thư mục `printer-poller` tạm để trống: chương trình in đằng nào cũng hỏi máy in mỗi giây, thêm một chương trình nữa cùng hỏi chỉ thêm việc.

## 9. Nối với phần còn lại

- Gateway chuyển `/api/print/` tới cổng **7004**. Ban đầu định dùng 7002, nhưng phần thanh toán đã dùng cổng đó để nhận tin báo của ngân hàng.
- Gateway cho qua 20 MB với hình in và 200 MB với file số (`/api/media/`, cổng 7003); còn lại vẫn 1 MB. File được chuyển đi từng phần.
- Buồng chỉ thấy lệnh của chính nó. Nhân viên thấy mọi lệnh của tiệm.

Con số tạm, nằm hết trong cài đặt:

| Mục | Số tạm |
|---|---|
| `slowLimitSeconds` | 60 giây cho mỗi tờ |
| `keepHoursAfterDone` | xóa hình 48 giờ sau khi lệnh xong, đủ để hôm sau còn in lại |
| `maxPictureBytes` | 20 MB |
| `pollSeconds` | 1 giây |
| `trayCapacity`, `paperLowAt` | 20 tờ, còn 2 tờ thì nhắc |

Ba số nằm trong code vì không có lý do để đổi theo tiệm: thử tối đa 3 lần với tờ chưa tới được CUPS, 5 giây không trả lời thì coi như mất máy in, tối đa 12 bản (theo hợp đồng).

## 10. Bài kiểm

- Có một máy in giả nói cùng thứ tiếng với CUPS và ghi mỗi tờ thành một tệp. Nó biết hết giấy, kẹt giấy, biến mất, in chậm, và đứt dây ở ba chỗ khác nhau lúc đang giao hình. Bài nào cũng đếm số tờ.
- Một bài tắt ngang chương trình chừng 25 lần vào lúc bất kỳ khi đang in, rồi kiểm tờ nào cũng ra đúng một lần, hoặc đang đợi nhân viên.
- Cũng các luật đó chạy với CUPS thật, kể cả lúc CUPS mất danh sách lệnh vì cúp điện và lúc nó tự in lại một tờ.
- Câu trả lời nào cũng được so với hợp đồng, danh sách đường gọi cũng vậy.
- Gateway: thiết bị nào được gọi gì, giới hạn kích thước của từng đường, file đi qua được ngay cả khi chưa gửi xong, kênh live không bị ngắt.

## 11. Ngày đầu có máy in thật

Làm từ từ, câu trả lời nào cũng ghi vào README của `print-worker`. Thử bằng MacBook Air là được.

1. Cắm USB. Cài driver mới nhất cho macOS 27 từ trang của Epson. Ghi lại máy Mac có đòi Rosetta không. README có sẵn những gì đã biết về driver và nguồn.
2. Thử luôn cách không cần driver: `lpadmin -p TEST -E -v ipp://<địa chỉ máy in>/ipp/print -m everywhere`. Bảng thông số ghi không có AirPrint nên chắc là không được. Nếu được thì đây là cách tốt hơn, vì khỏi phụ thuộc driver của Epson.
3. `lpoptions -p L8050_1 -l`: tìm tên của 4x6 tràn viền, giấy ảnh, chất lượng. Điền vào cài đặt. Rồi kiểm là chúng ăn thật khi gửi kèm lệnh in, chứ không phải chỉ ăn mặc định của hàng đợi.
4. In hình mẫu của máy in giả. Lấy thước đo mỗi cạnh bị xén mất bao nhiêu, đưa số đó cho người vẽ khung.
5. Đo thời gian một tờ ở từng mức chất lượng. Epson ghi 11 giây ở mức nháp, khoảng 25 giây ở mức chuẩn. Nếu tờ đẹp mất hơn 40 giây thì mốc 60 giây quá sát.
6. Coi lúc nào CUPS báo xong: khi tờ giấy đã nằm trong khay, hay sớm hơn. Nếu sớm hơn thì phải coi lại chỗ đếm giấy và luật "không in hai lần".
7. Rút giấy, mở nắp, rút dây USB, tắt máy in, mỗi thứ thử cả lúc tờ đang chờ lẫn lúc đang in. Ghi lại CUPS nói gì, và tờ đó có tự chạy tiếp không.
8. Rút điện máy Mac lúc đang in. Đếm lại số tờ.
9. Coi mức mực có báo về không.
10. In liền 50 tờ: có kẹt không, có chậm dần không, số đếm có đúng không.
11. Làm lại với Wi-Fi, chỉ khi ở quầy không cắm USB được.

## 12. Câu hỏi còn chờ PO

1. In chất lượng nào? Mức nháp khoảng 12 giây, mức chuẩn khoảng 25 giây. Docx đang tính theo 12. Nên coi cả hai trên giấy thật rồi hãy chọn.
2. Bản này hàng đợi in chỉ dùng PostgreSQL, Redis Streams để sau: vậy có được không?
3. Giữ hình đã in 48 giờ có đủ không? Giữ lâu hơn thì trễ mấy ngày vẫn in lại được, giữ ngắn hơn thì an toàn cho ảnh của khách.
4. Khi không ai biết chắc tờ đó đã ra chưa thì nhân viên quyết. Hay PO muốn in lại luôn, chịu dư một tờ?
