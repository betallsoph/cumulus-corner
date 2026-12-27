# Kế hoạch: Đo coi buồng cần máy nào

Tệp này nói cách đo trên MacBook Air M4 để biết máy của buồng phải mạnh cỡ nào, trước khi bỏ tiền mua. Các bước làm nằm ở [`10-do-may-buong-implement.md`](10-do-may-buong-implement.md).

Bản tiếng Anh: [`10-do-may-buong.en.md`](10-do-may-buong.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc: `docs/cumulus-plan-context-global.docx`, mục 3.4 (việc nào chạy ở khối nào), 3.10 (Air làm máy thử), 5.9 (Metal 4).
- Tình trạng: **PO chọn ngày 25/12: đo bằng Vision có sẵn trong máy trước, không tải mô hình nào về. Viền không đẹp mới tính tiếp.** Các chi tiết còn lại trong tệp này là đề xuất của Claude.

---

## 1. Câu hỏi cần trả lời

Máy của buồng gánh hai loại việc khác hẳn nhau, nên phải đo riêng:

| Loại việc | Khi nào chạy | Cái gì quyết định |
|---|---|---|
| **A. Khách soi màn** | liền tay, 30 hình mỗi giây, suốt phiên | có kịp 33 mili giây mỗi hình không, có nóng rồi chậm lại không |
| **B. AI nặng sau khi chụp** (tạo nhân vật, đánh sáng lại) | từng lần, lúc camera đã tắt | khách phải chờ mấy giây |

Theo ước tính trong docx mục 3.4, phần A thì Mac mini M6 cũng kham được; phần B mới là lý do mua M5 Max. Phần A đo trước, vì không có nó thì không có buồng. Phần B để sau (mục 7).

## 2. Đo bằng cái gì

Làm tiếp ShaderLab, không đẻ thêm app thứ ba. ShaderLab có thêm:

- **Nguồn hình là camera**, bên cạnh ảnh thử và ảnh của PO.
- **Tách nền và ghép cảnh**: PO đứng trước máy, thấy mình trong một cảnh nền, soi như gương. Kéo thanh để chỉnh viền, khớp màu, đánh sáng. Đây là lúc nó hết giống app chỉnh ảnh mà giống buồng của mình.
- **Nút "Đo 20 phút"**: chạy một mạch rồi ghi ra một bảng số.

Hình từ camera không được lưu, không gửi đi đâu. Tệp kết quả chỉ có số.

## 3. Một khung hình đi qua những gì

1. Camera 1552 × 1552, 30 hình mỗi giây, đi thẳng vào GPU.
2. Tách người khỏi nền, mọi khung.
3. Đoán độ sâu, 1 trên 3 khung. **Lượt này chưa có**, vì phải tải mô hình.
4. Ghép: cảnh nền, bóng, người, viền sáng, khớp màu, tô sáng theo độ sâu (chờ bước 3).
5. Màu phim, hạt phim, tối góc (ba hiệu ứng đã có).
6. Phóng lên 5120 × 2880, bằng cỡ màn Studio Display. Màn của Air nhỏ hơn nên phần này vẽ vào bộ nhớ rồi mới thu lại để hiện.

## 4. Mô hình tách nền

**Lượt này chỉ dùng Vision** (PO chọn 25/12). Bảng dưới để dành, viền của Vision không đẹp thì chọn tiếp trong đó.

| Mô hình | Giấy phép | Hợp ở đâu | Dở ở đâu |
|---|---|---|---|
| **Vision** (có sẵn trong macOS) | dùng thoải mái | không phải làm gì, chạy trên Neural Engine | hộp kín, không đưa vào chuỗi lệnh Metal 4 được |
| **MODNet** | Apache 2.0, cả mô hình lẫn code | gọn, làm riêng cho chân dung | xem từng khung riêng lẻ nên viền có thể chớp |
| **Robust Video Matting** | GPL 3.0 | làm cho video, nhớ khung trước nên viền êm; trả luôn màu người đã sạch nền; có sẵn bản Core ML | đưa app cho người khác (nhượng quyền) thì phải đưa kèm code của app |
| **BackgroundMattingV2** | MIT | chụp sẵn một tấm buồng trống rồi so, hợp với buồng có phông và đèn cố định | camera phải đứng yên tuyệt đối, nặng hơn |
| MatAnyone 2 | giấy phép S-Lab, chưa rõ có cho kinh doanh | viền rất đẹp | cần chỉ sẵn người ở khung đầu, bản chính thức chạy ngoại tuyến. Bỏ |
| BiRefNet bản chân dung | MIT | nét tới sợi tóc | quá nặng để chạy mỗi khung. Để dành cho lúc in |

Vision có ba mức: nhanh, vừa, kỹ. Đo cả ba. Nếu mức kỹ vẫn chưa đẹp thì đề xuất thử tiếp MODNet, rồi Robust Video Matting (muốn dùng thật thì PO phải quyết vụ giấy phép), rồi BackgroundMattingV2.

Đoán độ sâu, để sau: Depth Anything V2 bản nhỏ, giấy phép Apache 2.0, Apple có sẵn bản Core ML (24,6 ms trên M3 Max, 32,8 ms trên M1 Max, chạy bằng Neural Engine).

Lúc dùng tới mô hình riêng thì có hai đường để chạy, đo cả hai:

- **Trong chuỗi lệnh Metal 4** (như docx đang ghi): đổi mô hình Core ML sang gói Metal, chạy xen giữa các khúc vẽ, không phải chờ CPU. Apple ghi rõ hệ thống **tự chọn** GPU hay Neural Engine cho từng mô hình, chưa thấy chỗ nào cho mình chọn.
- **Core AI**, bộ công cụ mới của macOS 27: chọn được chạy ở đâu, có công cụ soi riêng. Nhưng nó nhận hàng lệnh Metal kiểu cũ (`MTLCommandQueue`), chưa thấy tài liệu nói nhận hàng lệnh Metal 4, nên ghép vô chuỗi có thể tốn thêm một nhịp chờ.

## 5. Đo những số nào

Ghi mỗi giây một dòng, tóm tắt ở phút 1, 2, 5, 10, 20:

- Số hình mỗi giây, số hình bị rớt.
- Mili giây của từng khúc ở mục 3, lấy mức giữa và mức chậm nhất trong 100 hình.
- Trễ từ lúc camera chụp tới lúc hình lên màn. Trên 100 mili giây là soi gương thấy ì.
- Mô hình chạy ở GPU hay Neural Engine, vì hệ thống tự chọn. Coi bằng Metal System Trace trong Instruments.
- Mức nóng macOS báo (bình thường, hơi nóng, nóng, quá nóng).
- Bộ nhớ đang dùng.

Mỗi mức của Vision chạy một lượt 2 phút để so. Mức được chọn thì chạy liền 5 phút (PO chốt 25/12, thay cho 20 phút: máy tính mua có quạt, nên số lúc máy còn mát mới là số để tính). Viền tóc, tay, kính thì PO nhìn bằng mắt.

Điều kiện: cắm sạc, tắt app khác, màn sáng tối đa, để máy trên bàn cứng, ghi nhiệt độ phòng. Hai lượt khác nhau nhiều thì chạy thêm.

## 6. Ra số rồi thì quyết ra sao

| Air M4 chạy phần A | Nghĩa là |
|---|---|
| Đủ 30 hình suốt 5 phút, còn dư thời gian cho độ sâu | Phần soi màn không phải lý do để mua máy to. M5 Max chắc chắn dư, Mac mini M6 nhiều khả năng cũng đủ. Chọn máy theo phần B |
| Đủ lúc đầu, nóng lên rồi tụt | Air không có quạt nên dễ bị vậy; Mac mini và Mac Studio có quạt. Lấy số lúc máy còn mát để tính |
| Dưới 30 ngay từ đầu | Coi khúc nào ăn nhiều nhất, làm nhẹ khúc đó rồi đo lại. Làm hết cách vẫn đuối mới tính máy to hơn |

Quy từ Air qua máy khác chỉ là ước, và **không được lấy một con số chia cho tất cả**. Từ đời M5, mỗi lõi GPU có thêm bộ tăng tốc AI mà M4 không có: Apple nói M5 Pro và M5 Max mạnh hơn đời M4 cùng hạng trên 4 lần ở phần AI, còn vẽ hình chỉ hơn khoảng 20 phần trăm. Nên phải quy riêng khúc vẽ và khúc AI. Khúc nào chạy bằng Neural Engine cũng quy riêng.

Trước khi mua cho cả tiệm phải chạy đúng bản đo này trên một máy thật cùng đời, ví dụ mượn, hoặc mua một máy trước.

**Số đã có (khuya 25/12, Air M4, mức Vừa, hình vẽ, 5 phút):** đủ 30 hình, không rớt hình nào, phút 5 vẫn như phút 1 (Vision 19,8 ms, GPU 14,8 ms), máy không nóng. Rơi vào dòng đầu của bảng. Mac mini M4 cùng con chip và có quạt, nên nhiều khả năng đủ cho phần A. Còn phải chạy lại với camera thật và người đứng trước máy.

**Đo cả buồng làm việc cùng lúc (tối 26/12, Air M4, hình vẽ):** lệnh `ShaderLab --booth` vừa soi gương vừa làm hết việc của một lượt khách, nhịp 10 giây một tấm, ảnh 12MP.

| Việc | Mất bao lâu (mức giữa / chậm nhất) |
|---|---|
| Dựng xong một tấm ảnh có cảnh nền | 0,34 / 0,42 giây |
| Vẽ tờ in và xuất tệp cho máy in | 0,13 giây |
| Chép 8 tấm ảnh số cho điện thoại | 0,43 giây |
| Làm GIF | 0,08 giây |

- Gương trong lúc đó: 29,9 hình một giây, rớt 5 hình trong 78 giây, giây tệ nhất còn 29 hình.
- Bộ nhớ của app: cao nhất khoảng 1,2 GB, mười lượt khách liền không phình thêm. Cả năm dịch vụ của tiệm lúc vắng khách cộng lại khoảng 0,35 GB (đo trên máy Mac của GitHub).
- Viền cắt mới chạy liền 5 phút vẫn đủ 30 hình, không nóng; GPU vẽ một hình mất 20,5 ms, trước đó là 14,8 ms.
- Ảnh vẽ ít chi tiết hơn ảnh thật, nên mở, lưu ảnh và làm GIF ngoài đời sẽ chậm hơn một chút.

Tính mua máy nào thì chạy lệnh này trên máy đó trước.

**Đo bằng camera thật (tối 27/12, Air M4, PO ngồi trước máy, đèn phòng, chạy pin):** camera có sẵn của máy, hình 1552 × 1552.

| | Nhanh, 1 phút | Vừa, 1 phút | Vừa, thêm da mịn và tay nhân vật, 5 phút |
|---|---|---|---|
| Hình mỗi giây | 30 | 30 | 29,4 ở phút đầu, 28,6 ở phút cuối |
| Hình bị rớt | 0 | 0 | 232, khoảng 2,6% |
| Vision (ms, mức giữa / chậm nhất) | 20,7 / 34,7 | 19,2 / 23,1 | khoảng 31 / 57, có cả tìm mặt |
| GPU vẽ một hình (ms) | 18,0 / 28,0 | 17,3 / 22,3 | khoảng 17 / 23 |
| Trễ từ camera ra màn (ms) | 117 / 153 | 137 / 155 | 145 tới 173 |
| Bộ nhớ | 995 MB | 964 MB | khoảng 1 GB |

- Máy không nóng trong suốt các lượt.
- Mức Vừa chạy đều hơn mức Nhanh, nên giữ mức Vừa cho gương.
- Thêm da mịn thì rớt hình, càng về cuối càng nhiều, vì gương phải chờ tìm mặt xong mới vẽ.

**Đo lại sau khi cho việc tìm mặt chạy riêng bên cạnh (cũng tối 27/12, một phút, lần này cắm sạc):** mức Vừa, có da mịn và tay nhân vật, đủ 30 hình một giây, rớt đúng 1 hình. Phút đầu của lượt trước rớt 34 hình.

| Việc | Mức giữa / chậm nhất (ms) |
|---|---|
| Vision tách người | 20,5 / 49,4 |
| Tìm mặt, chạy bên cạnh | 25,5 / 30,0 |
| GPU vẽ một hình | 16,6 / 22,7 |
| Trễ từ camera ra màn | 143 / 193, trong đó riêng camera đã mất 77 / 94 |

- Trễ ra màn cao hơn mốc 100 ms ở mục 5, mà hơn một nửa nằm ở camera, app không rút được. Coi PO với khách có thấy ì không rồi mới tính sửa phần còn lại.
- Lượt 5 phút chưa đo lại sau khi sửa.

## 7. Phần B để sau, và vì sao

Tạo nhân vật và đánh sáng lại bằng AI chưa chốt dùng mô hình nào, và câu "gói rẻ có đánh sáng lại bằng AI không" còn mở (docx 1.6). Chốt xong mới đo: chạy một lần trên Air, đếm giây, rồi chia theo mục 3.10 của docx.

## 8. Khối nào trong khung app

Theo [`09-khung-app.md`](09-khung-app.md):

- `BoothCamera`: lấy lại từ nhánh đang cất, vì tới lúc dùng.
- `BoothMatte`, khối mới: tách nền và đoán độ sâu. Mọi mô hình đứng sau cùng một cửa nên đổi mô hình không đụng chỗ khác. Vision và Core ML chỉ nằm trong khối này.
- `BoothRender`: thêm khúc ghép. App buồng sau này dùng lại y nguyên.
- Tệp mô hình không bỏ vào git vì nặng. Trong repo chỉ có tên, nguồn, giấy phép và mã kiểm tra của tệp.

## 9. Không làm trong phần này

Không đụng app buồng, không in, không lưu ảnh, không nhân vật AI.

## 10. Câu hỏi cho PO

1. Cảnh nền để thử: mày có tấm hình Đà Lạt nào tự chụp, khổ ngang, từ 3000 điểm ảnh trở lên không? Chưa có thì xài tạm cảnh vẽ bằng code.

Đã trả lời 25/12: làm bản đo, dùng Vision trước, chưa tải mô hình nào.

## 11. Tài liệu Apple đọc ngày 25/12 làm đổi gì trong kế hoạch

Chi tiết từng trang ở [`apple-docs.md`](../../cumulus-corner-app/docs/apple-docs.md).

| Apple nói | Mình làm |
|---|---|
| Ngôn ngữ shader lên bản 4.1 cùng macOS 27 | Ghi rõ số bản trong khối chạy shader, để Xcode lên đời không tự đổi cách dịch |
| Bản 4.1 đọc được nhiều điểm ảnh một lần, đọc sát mép không bị lố | Xài cho khúc làm mềm viền và bóng đổ, là hai khúc đọc nhiều điểm nhất |
| macOS 27 sửa lỗi đọc sát mép ảnh ra màu đen | Giữ mức thấp nhất là macOS 27 như đang có |
| WWDC26 chỉ cách chạy một mạng nhỏ khớp màu ngay trong chuỗi vẽ | Ghi lại cho khúc khớp màu người với nền. Đo bản thường trước |
| Có công cụ soi từng lớp của mô hình ngay trong Xcode | Dùng khi mô hình đổi xong mà ra kết quả sai |

## 12. Nguồn

Đọc ngày 25/12/2026: [Robust Video Matting](https://github.com/PeterL1n/RobustVideoMatting), [BackgroundMattingV2](https://github.com/PeterL1n/BackgroundMattingV2), [MODNet](https://github.com/ZHKKKe/MODNet), [MatAnyone 2](https://github.com/pq-yang/MatAnyone2), [BiRefNet bản chân dung](https://huggingface.co/ZhengPeng7/BiRefNet-portrait), [Depth Anything V2 bản Core ML của Apple](https://huggingface.co/apple/coreml-depth-anything-v2-small), [chạy mô hình trong chuỗi lệnh Metal 4](https://developer.apple.com/documentation/metal/running-a-machine-learning-model-on-the-gpu-timeline), [Core AI](https://developer.apple.com/documentation/coreai). Giấy phép phải đọc lại tệp LICENSE đi kèm lúc tải về.
