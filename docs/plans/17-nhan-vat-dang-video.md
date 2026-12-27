# Kế hoạch: Nhân vật, trò khớp dáng, da mịn, video tua nhanh

Mấy món phụ trong buồng chụp, làm sẵn để coi trước. PO kêu làm ngày 27/12: "implement sẵn AI đồ vào xem đi, vô mấy phần phụ đồ luôn xem". Các bước làm nằm trong [`17-nhan-vat-dang-video-implement.md`](17-nhan-vat-dang-video-implement.md).

Bản tiếng Anh: [`17-nhan-vat-dang-video.en.md`](17-nhan-vat-dang-video.en.md). Hai bản khớp nhau từng mục, sửa bản này thì sửa luôn bản kia trong cùng một commit.

Chỗ nào ghi **PO chốt** là PO đã nói. Còn lại là đề xuất của Claude, đổi được.

## 1. Tóm tắt

- Làm bằng đồ có sẵn trong macOS với shader của mình. Không tải mô hình AI nào về.
- Mỗi món có một công tắc. Buồng nào yếu hay tiệm không muốn thì tắt, khách không thấy gì.
- Mới thử bằng hình vẽ và camera giả. Mặt người thật, tóc thật thì chưa, chờ PO nhắn "đo đi" lúc trời sáng.

## 2. Công tắc theo từng buồng

- Tệp `booth.json` của mỗi buồng có thêm danh sách `features`. Không ghi thì buồng mở hết những gì app làm được. Ghi `[]` thì tắt hết.
- Mã của từng món: `character` (nhân vật), `pose-game` (khớp dáng), `smooth-skin` (da mịn), `video` (video tua nhanh).
- App gặp một mã lạ thì vẫn chạy, và hiện mã đó trong menu "Máy chủ" cho nhân viên thấy.
- Tắt cả nhân vật lẫn khớp dáng thì bước đó biến mất, và khách được dồn thời gian đó qua bước chọn ảnh, vì họ trả tiền cho đủ số phút.

## 3. Nhân vật đứng cạnh khách

- Khách chọn ở bước "Chọn nhân vật và dáng". Nhân vật hiện liền trong gương và nằm trong ảnh in.
- Mỗi nhân vật có hai hình: **thân** đứng sau khách, **tay** nằm trước khách, nên nhìn như đang khoác vai thật.
- Không đổi nền vẫn có nhân vật được: chỗ nào không có nhân vật thì vẫn là phông thật của tiệm.
- Tiệm bỏ hình thật vô thư mục `Characters` trên máy buồng, mỗi nhân vật một thư mục tên kiểu "Gấu - Bear", trong có `body.png` và `arm.png`, nền trong suốt. Không cần bản app mới.
- Thư mục đó trống thì app xài hai nhân vật vẽ tạm là gấu và bò sữa.
- Đồ treo sau lưng khách bị máy cắt ra như một người. PO nói buồng thật không treo gì sau lưng nên kệ nó (27/12); app không làm gì thêm.

## 4. Trò khớp dáng

- Khách chọn một hay nhiều dáng. Mỗi tấm một dáng, hết vòng thì quay lại dáng đầu.
- Lúc chụp, một hình người mờ hiện trên gương cho khách làm theo, kèm số phần trăm giống tới đâu. Giống từ 75% trở lên thì hình đổi màu và đồng hồ đếm rút xuống còn 3 giây.
- Không làm theo cũng được: đếm hết giờ thì máy vẫn chụp như thường. Không ai bị phạt.
- Máy chỉ coi hướng của cánh tay, nên cao thấp hay đứng xa đứng gần đều như nhau. Có nhiều người thì lấy người làm giống nhất.
- Chụp xong một tấm khách có ít nhất 3 giây để đổi dáng.
- Bốn dáng đang có là dáng mẫu: khoác vai trái, khoác vai phải, giơ hai tay, chống nạnh.

## 5. Da mịn

- Một nút ở bước chọn nền. Lúc đầu luôn tắt, vì không nên sửa mặt khách mà khách không biết.
- Chỉ làm mịn da mặt. Mắt, lông mày, môi, tóc, áo và cảnh nền giữ nguyên nét.
- Đang để mức một nửa. Chưa thử trên mặt thật nên con số này sẽ còn đổi.

## 6. Video tua nhanh và ảnh động

- Hai gói lớn (VIP Đêm và Thượng Lưu) đã hứa có video tua nhanh, nên app giờ làm thật.
- Trong lúc chụp, cứ nửa giây máy giữ một hình đúng như khách thấy trong gương, nhưng không bị lật. Lúc phát thì nhanh gấp 15 lần: 7 phút chụp thành khoảng 28 giây.
- Bảng bấm có một câu báo cho khách biết máy đang quay, vì khách có thể thay đồ giữa hai tấm.
- Làm xong video thì mấy trăm tấm hình nhỏ bị xóa. Video nằm chung chỗ với ảnh số và gửi đi cùng.
- **Sửa một lỗi cũ:** app gửi ảnh động GIF mà ghi nhầm loại tệp là JPEG, nên máy đẩy ảnh lên cloud từ chối, và cả bộ ảnh số của lượt đó bị kẹt lại. Giờ mỗi tệp được gửi đúng loại của nó.

## 7. Để sau

**PO chốt 27/12:** "vậy 2 cái đó tạm skip đã, nhớ note lại". Hai món đó là AI vẽ (nhân vật, cảnh nền) và ánh sáng theo hướng. Khi PO nhắc lại thì bắt đầu từ đây:

| Món | Vì sao chưa làm | Mô hình hợp |
|---|---|---|
| AI vẽ nhân vật và cảnh nền | Hàm vẽ có sẵn của Apple (`ImageCreator`) bị bỏ từ macOS 27. Phải tự đem mô hình về, khoảng 16 GB, và chạy cần khoảng 13 GB bộ nhớ, nên con Mac mini 16 GB không vừa | FLUX.2 klein 4B, giấy phép Apache 2.0, bán hàng được |
| Ánh sáng theo hướng | Phải biết chỗ nào gần chỗ nào xa. macOS không có sẵn cho hình từ camera thường | Depth Anything 3 bản nhỏ, giấy phép Apache 2.0, khoảng 0,14 GB |
| AI đánh sáng lại sau khi chụp | Chưa thấy mô hình nào vừa tốt vừa cho bán hàng | chưa có |

Không dùng được vì giấy phép: FLUX.2 klein 9B (không cho kinh doanh), DepthPro2 của Apple (chỉ cho nghiên cứu), IC-Light (không ghi giấy phép).

Cả hai đều phải tải về, và PO phải đồng ý trước khi tải.

## 8. Đo được gì

Trên MacBook Air M4 của PO, cắm sạc, chỉ xài hình vẽ:

| Trong gương | Hình mỗi giây | GPU cho một hình |
|---|---|---|
| Một người đứng trước cảnh nền | 30 | 11,3 ms |
| Thêm tay nhân vật | 30 | 10,9 ms |
| Thêm tay và da mịn | 30 | 16,9 ms |

- Một tấm ảnh in có cảnh nền mất 186 ms, thêm tay và da mịn thì 214 ms.
- Bật hết một lượt, thêm trò khớp dáng với quay video: vẫn 30 hình mỗi giây, không rớt hình nào. Dò một dáng mất khoảng 9 ms, mỗi giây chừng năm lần.
- Phần dò người và dò mặt thường mất 22 tới 29 ms, lâu lâu lên 40 ms, trong khi một hình chỉ có 33 ms. Chưa rớt hình nhưng cũng không còn dư, nên người thật mà nặng hơn hình vẽ thì tắt bớt một món.
- App ăn khoảng 1,2 GB bộ nhớ, mười lượt khách liền không phình thêm.

**Với camera thật (tối 27/12, PO ngồi sát máy):** số đo soi gương nằm ở kế hoạch 10, mục 6. Coi ba tấm ảnh chụp thử thì thấy:

- Viền tóc sạch, coi ở cỡ nhỏ.
- Tay con bò che mũi với miệng khách. Đã sửa: mặt khách luôn nằm trên tay nhân vật.
- Vai cạnh con bò trắng bị nhòa. Đã sửa: ánh sáng của cảnh hắt lên viền người chỉ được một mức vừa phải.
- Chụp lại bốn tấm sau khi sửa: tay nhân vật dừng ở mép cằm, vai có mép, mấy ngón tay xòe ra rõ từng ngón.
- Lượt chụp lại lòi thêm một chấm trắng sát cằm. Đoán là cảnh nền lọt qua chỗ mép mặt với cánh tay cùng mờ một nửa. Đã sửa cho cánh tay nằm giữa mặt và cảnh nền, chờ coi lại bằng camera thật.
- Ngồi sát máy thì hình người mẫu của trò khớp dáng che hết nửa mặt. Khách đứng xa hơn, nên chờ coi với người đứng thật.

## 9. Câu hỏi cho PO

1. Gói nào có nhân vật, trò khớp dáng, da mịn? Đang để gói nào cũng có.
2. Nhân vật của tiệm là ai? Gấu và bò chỉ là hình vẽ tạm.
3. Mấy dáng nào? Bốn dáng đang có là dáng mẫu.
4. Quay video từ lúc vô bước chụp như vậy được không, hay chỉ quay lúc đang đếm giờ cho kín đáo hơn?
