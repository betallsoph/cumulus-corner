# Kế hoạch: Đưa ảnh lên cloud

Tệp này là kế hoạch cho đường đi của ảnh số: từ buồng qua máy chủ trong tiệm, lên cloud, rồi tới điện thoại của khách. Nó lấp chỗ trống phía sau trang tải ảnh của kế hoạch 05, xưa giờ trang đó chỉ chạy dữ liệu giả. Các bước làm nằm ở [`14-dua-anh-len-cloud-implement.md`](14-dua-anh-len-cloud-implement.md).

Bản tiếng Anh: [`14-dua-anh-len-cloud.en.md`](14-dua-anh-len-cloud.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc: `docs/cumulus-plan-context-global.docx`, mục 10.2 (cloud), và những gì PO nói ngày 25/12.
- Hợp đồng: `shared-contracts/api/media.md` (buồng, tiệm, cloud) và `download.md` (trang của khách).
- Tình trạng: viết ngày 25/12. Cả đường đi chạy qua hết bài kiểm trên một máy, với kho ảnh giả. **Chưa chạy lần nào trên tài khoản Cloudflare hay Supabase thật**, vì chưa có tài khoản.

**Cách đọc tệp này**

- **Đã chốt**: PO đã chốt. Agent không được đổi.
- **Đề xuất**: Claude gợi ý, PO chưa chốt. Các con số nằm trong cài đặt để đổi một chỗ.

---

## 1. Phần này làm gì

1. Buồng tạo một mã, báo ngay cho máy chủ của tiệm, rồi in mã đó thành mã QR.
2. Buồng giao tệp cho máy chủ của tiệm. Từ lúc đó ảnh không mất nữa, có mạng hay không cũng vậy.
3. Khi các buồng rảnh, máy chủ của tiệm đẩy tệp lên cloud, từng tệp một.
4. Khách quét mã. Chưa đủ tệp thì trang báo đang chuẩn bị ảnh, đủ rồi thì hiện ảnh.
5. Khách chưa có bản số thì thấy ảnh nhỏ có tên tiệm in chìm. Mua ở quầy xong thì cũng trang đó mở ra.
6. Sau 30 ngày thì xóa tệp.

## 2. Những gì đã chốt

- **Đã chốt** (PO, 23/12): ảnh để ở Cloudflare R2, phần cloud chạy trên Cloudflare Workers, database ở Supabase.
- **Đã chốt** (PO, 25/12): link mở khoảng 30 ngày cho người không phải thành viên; mỗi lần chụp một mã QR; ảnh lưu ở tiệm trước, rảnh mới đẩy lên; trang web vẫn giữ kể cả khi app thành chỗ tải ảnh chính.
- **Đã chốt**: luôn là tiệm gọi lên cloud, không có chiều ngược lại.
- **Đã chốt**: sau này có thêm một kho dự phòng ở Việt Nam. Chưa chọn nhà cung cấp.

## 3. Chưa làm trong phần này, và vì sao

| Chưa làm | Vì sao |
|---|---|
| Chạy trên tài khoản thật | PO phải tự mở. Danh sách nằm ở `infrastructure/cloudflare/download-api/README.md` |
| Mua ngay trên trang | Tiền là việc của dịch vụ thanh toán trong tiệm, mà cloud thì không gọi vào tiệm được. Khách ở nhà trả tiền cách nào thì chưa chốt. Trang nói là chưa mở bán và mời khách hỏi ở quầy |
| Bản lưu ở Việt Nam | Chưa chọn nhà cung cấp. Chỗ để gắn vào đã chừa sẵn, xem mục 9 |
| App buồng gửi tệp | Là phần của app buồng. Hợp đồng đã sẵn |
| Đường `/api/media/` ở cổng API | Làm trong phần của cổng |
| Thành viên | Kế hoạch 12 |

## 4. Hai chương trình (đề xuất chi tiết)

| Chương trình | Chạy ở đâu | Làm gì |
|---|---|---|
| `services/media-offload-services/cloud-uploader` | máy chủ trong tiệm | nhận tệp từ các buồng, làm ảnh nhỏ và tệp nén, đẩy hết lên |
| `infrastructure/cloudflare/download-api` | Cloudflare Workers | cấp link đẩy lên cho tiệm, cấp link xem cho trang, xóa đồ cũ |

Bản thân trang (`web/download-portal`) cũng do Cloudflare phát, bằng tệp cấu hình nhỏ trong `infrastructure/cloudflare/download-page`.

Tệp không đi qua Worker. Worker chỉ ký link, còn tiệm và điện thoại nói chuyện thẳng với kho ảnh. Nhờ vậy Worker nhẹ tiền, và video 200 MB vẫn đi lọt.

## 5. Ở tiệm (đề xuất chi tiết)

- Tệp tới đâu ghi xuống đĩa tới đó, kiểm cỡ và mấy byte đầu, ép ghi hẳn xuống đĩa, xong mới đặt tên thật. Buồng rớt mạng giữa chừng thì không để lại tệp dở dang.
- Ảnh nhỏ chỉ làm sau khi buồng báo đã xong, từng tấm một trên một nhân của máy, để không làm chậm lượt chụp đang diễn ra.
- Ảnh nhỏ cho trang: cạnh dài 640. Ảnh xem trước có chữ chìm: cạnh dài 1280, tên tiệm lặp lại khắp tấm hình.
- GIF và video: thay bằng một tấm hình đứng yên. Muốn bản xem trước cũng chạy được thì máy trong tiệm phải mã hóa lại từng video. Lấy hình từ video cần chương trình `ffmpeg`; không có thì hiện một tấm trơn có tên tiệm.
- Tệp nén chứa đủ bản gốc và không nén, vì ảnh với video có nén cũng không nhỏ đi. Đẩy lên xong thì xóa khỏi đĩa của tiệm.

## 6. Trên đường lên cloud (đề xuất chi tiết)

- Có lần chụp mới, hay khách vừa mua bản số, thì báo cloud ngay, kể cả khi đang đẩy dở một video lớn.
- Thứ tự tệp: ảnh nhỏ, ảnh và GIF, video, cuối cùng là tệp nén. Từng tệp một.
- Trước mỗi tệp, máy đợi tới khi 5 giây liền không buồng nào gửi gì, nhưng không đợi quá 60 giây.
- Mất mạng thì 2 giây sau thử lại, rồi thưa dần, thưa nhất là 60 giây một lần. Lần chụp nào cứ đứt hoài thì xếp ra sau mấy lần khác.
- Đứt mạng hay tắt máy bật lại thì chỉ đẩy phần còn thiếu. Tệp bị đứt giữa chừng thì đẩy lại từ đầu tệp đó. Lớn nhất thường là tệp nén, 100 tới 150 MB, khoảng một phút với mạng 20 Mbit/s, nên chưa đáng viết thêm code để đẩy từng khúc.
- Cloud từ chối một lần chụp, hoặc tệp trên đĩa đã mất, thì để lần đó qua một bên một tiếng, ghi lỗi vào nhật ký, mấy lần khác vẫn đi tiếp.
- Trang chỉ mở sau khi cloud tự nhìn vào kho và thấy đủ tệp, đúng cỡ.
- 30 ngày tính từ lúc trang mở, không tính từ lúc chụp. Tiệm có mất mạng thì khách cũng không bị mất ngày nào.

## 7. Lưu những gì, ai đọc được

| Ở đâu | Cái gì | Có để nguyên chữ không |
|---|---|---|
| Máy chủ của tiệm, đĩa | bản gốc, ảnh nhỏ | có, trong thư mục tên ngẫu nhiên, không dính gì tới mã |
| Máy chủ của tiệm, database | mã, buồng, gói, giờ giấc, cỡ tệp | có. Tiệm cần đúng cái mã đó để gọi cloud. Link hết hạn và tệp đã xóa thì xóa luôn |
| Máy chủ của tiệm, biến môi trường | khóa của tiệm | có, và chỉ ở đó |
| Cloud, database | buồng, ngôn ngữ, giờ chụp, đã mua bản số chưa, tên và cỡ tệp | có |
| Cloud, database | mã của lần chụp và khóa của tiệm | **không, chỉ giữ bản băm SHA-256**. Ai lấy được database này cũng không mở được trang nào và không đẩy được gì lên |
| Cloud, kho ảnh | bản gốc, ảnh nhỏ, tệp nén | có, kho đóng kín. Thư mục mang tên ngẫu nhiên, nên có danh sách trong kho cũng không mở được trang nào |

- Băm thường, không thêm muối, là đủ, vì hai thứ này đều ngẫu nhiên và dài (128 và 256 bit). Không thể dò ngược từ bản băm như với mật khẩu.
- Phần này không gửi tên, số điện thoại hay số vé nào lên cloud.
- Khóa của tiệm được so với mọi tiệm đã biết, lần nào cũng tốn thời gian bằng nhau. Mã của lần chụp được tìm theo bản băm qua chỉ mục, nên nhanh hay chậm cũng không lộ gì về mã.
- Mọi bảng nằm trong schema riêng tên `media`, là chỗ Supabase không mở ra cho trình duyệt. Bảng nào cũng bật Row Level Security, và các vai trò Supabase dành cho trình duyệt không có quyền gì. Worker đăng nhập bằng vai trò riêng `media_api`, ra khỏi schema này thì không làm được gì.
- Xóa tệp xong thì dòng của lần chụp vẫn còn, nhưng không còn tên tệp, để link cũ báo "hết hạn" chứ không báo "không tìm thấy".

## 8. Lần chụp còn khóa, dò mã và nhật ký

- Lúc còn khóa, câu trả lời chỉ có link tới ảnh xem trước có chữ chìm, ngoài ra không có gì. Worker không đưa ra link nào tới bản gốc, ảnh nhỏ không chữ chìm hay tệp nén, và có biết tên mấy tệp kia thì không có chữ ký cũng không lấy được.
- Link sống 24 giờ, và không bao giờ lâu hơn chính lần chụp đó. Mỗi lần mở trang là xin link mới.
- Mỗi địa chỉ mạng gọi được 120 lần một phút. Sai mã thì tính 20 lần, nên mỗi phút dò cỡ 6 mã là bị chặn. Mã có tới 2 mũ 128 khả năng nên có dò cũng không ra; làm vậy là để đỡ mệt database. Mọi điện thoại xài Wi-Fi của tiệm chung một địa chỉ: máy nào đang đợi ảnh thì hỏi 6 lần một phút, nên cỡ 20 máy đợi cùng lúc thì vẫn lọt. Tiệm đông hơn vậy thì nâng con số lên.
- Trình duyệt chỉ gọi được API từ đúng địa chỉ của trang.
- Nhật ký ghi nhiều nhất 4 ký tự đầu của mã, không bao giờ ghi khóa hay link đã ký. Dòng nhật ký Cloudflare tự ghi cho mỗi lời gọi đã tắt, vì nó chứa nguyên địa chỉ, tức là có cả mã.

## 9. Chừa chỗ cho phần sau

- **Kho thứ hai ở Việt Nam**: mọi thứ đụng tới kho nằm trong một tệp `src/storage.ts`, và chỉ xài tiếng S3 chung, không xài thứ gì riêng của R2. Đổi nhà cung cấp thì đổi địa chỉ và khóa.
- **Thành viên (kế hoạch 12)**: mỗi lần chụp có `id` riêng để bảng khác trỏ tới. Máy dọn mỗi ngày chỉ đụng thư mục `visits/`, nên ảnh thành viên giữ lại thì để ở thư mục khác là an toàn. Schema tên `media`, còn chừa tên `member`.
- **Thêm tiệm**: lần chụp nào cũng thuộc về một tiệm, tiệm nào cũng có khóa riêng. Tiệm này không xem, không sửa được của tiệm kia.

## 10. Tốn bao nhiêu

Một buồng, 20 lần chụp một ngày, mỗi lần 100 tới 150 MB, link mở 30 ngày. Giá đọc ngày 25/12/2026.

| Khoản | Mỗi tháng | Giá |
|---|---|---|
| Bản gốc trong kho | 600 lần chụp, 60 tới 90 GB | |
| Cũng những tệp đó, nằm thêm trong tệp nén | 60 tới 90 GB | |
| Ảnh nhỏ và ảnh xem trước | khoảng 3 GB | |
| **Cộng tiền kho R2** | 123 tới 183 GB, miễn phí 10 GB | 0,0185 USD mỗi GB từ 01/01/2027: **2,1 tới 3,2 USD** |
| Lời gọi tới R2 | dưới 50.000 lần ghi, cỡ 100.000 lần đọc | miễn phí tới 1 triệu và 10 triệu |
| Khách tải về | bao nhiêu cũng được | R2 không tính tiền |
| Cloudflare Workers | thấp hơn nhiều so với 10 triệu lần gọi có sẵn | **5 USD**, một lần cho mọi tiệm |
| Supabase Pro | vài MB dữ liệu | **25 USD**, một lần cho mọi tiệm, xài chung với kế hoạch 12 |
| **Tổng** | | **khoảng 32 tới 33 USD** |

- Thêm một buồng thì thêm khoảng 2,3 tới 3,4 USD, gần như chỉ là tiền kho.
- Một nửa tiền kho là tệp nén. Đợi khách bấm tải mới ghép thì đỡ được khoảng 1 tới 1,7 USD mỗi tháng cho một buồng, đổi lại Worker phải thêm nhiều code. Bây giờ chưa đáng.
- Mỗi ngày tiệm đẩy lên 4 tới 6 GB. Mạng lên 20 Mbit/s thì hết tổng cộng 27 tới 40 phút.
- Đĩa ở tiệm: 14 ngày bản gốc, 28 tới 42 GB mỗi buồng.
- Supabase có gói miễn phí, nhưng gói đó không có bản sao lưu và tự ngưng sau một tuần không ai xài.

Trang giá: [R2](https://developers.cloudflare.com/r2/pricing/), [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Supabase](https://supabase.com/pricing).

## 11. Các con số tạm

| Ở đâu | Khóa | Tạm lấy |
|---|---|---|
| Cloud, `wrangler.jsonc` | `KEEP_DAYS` | 30 ngày |
| | `LINK_HOURS` | 24 giờ |
| | `ratelimits` | 120 lần gọi một phút cho một địa chỉ mạng |
| | `triggers` | dọn lúc 3 giờ sáng |
| Tiệm, tệp cài đặt | `upload.quietSeconds`, `upload.maxWaitSeconds` | 5 và 60 giây |
| | `keep.localDays`, `keep.unfinishedDays` | mỗi thứ 14 ngày |
| | `watermark.text` | Cumulus Corner |

Giới hạn cho một tệp (200 MB) và một lần chụp (60 tệp, 2 GB) nằm trong hợp đồng.

## 12. Bài kiểm

- **Phía tiệm**: chạy với một cloud giả biết hỏng đủ kiểu trong mục 6: mất mạng, đứt giữa chừng một tệp, đường dây im luôn, câu trả lời bị lạc, một lần chụp bị từ chối.
- **Phía cloud**: đúng code của Worker, chạy với PostgreSQL và một kho giả nhỏ tự kiểm từng chữ ký. Một bài chạy Worker trong đúng môi trường của Cloudflare ngay trên máy này, kèm việc dọn mỗi ngày.
- **Hợp đồng**: cùng một bài kiểm chạy với Worker và với cloud giả, để hai bên không lệch nhau.
- **Cả đường đi**: lời gọi của buồng, đúng chương trình đẩy ảnh, Worker, hai database và trang đã dựng mở trong Chromium. Khách quét sớm, lưu một tấm và lưu cả tệp nén; lần chụp còn khóa rồi được mua; đứt mạng giữa một tấm ảnh; cúp điện lúc đang đẩy; link hết hạn; mã không có thật.

## 13. Phải kiểm lại khi có tài khoản thật

Kho giả không trả lời được mấy câu này:

1. R2 có trả về đúng tên tệp nén trên điện thoại không. Tên được lưu cùng tệp lúc đẩy lên, vì tài liệu của Cloudflare không nhắc tới cách đặt tên theo từng link.
2. R2 có cho trang đọc tệp từ tên miền của mình không (CORS), trên iPhone và Android.
3. Lời gọi đầu tiên từ Việt Nam mất bao lâu, với database ở Singapore.
4. Video có chạy trên trang bằng iPhone thật không.
5. Công cụ `wrangler` của Cloudflare giờ khuyên xài công cụ mới tên `cf`. Mọi thứ ở đây xài `wrangler`; có nên đổi hay không thì chưa tìm hiểu.

## 14. Câu hỏi đợi PO

1. Lấy tên miền nào? Trang và API mỗi bên cần một tên trong đó, và tên của trang được in lên mọi tấm ảnh, nên sau này không nên đổi.
2. Khách chụp xong mới ra quầy mua bản số thì ai báo cho hệ thống? Hiện giờ nó mở khi buồng báo lại lần chụp đó là "đã mua". Một nút trên bảng nhân viên thì tự nhiên hơn, và cần nối thêm một chút từ dịch vụ thanh toán.
3. Có cho khách ở nhà trả tiền ngay trên trang không? Nếu có thì phía cloud phải có một bên thu tiền.
4. Chữ chìm và kiểu của nó: "Cumulus Corner" màu trắng, rải khắp tấm hình. Vậy được chưa?
5. Ảnh của khách sẽ nằm ngoài Việt Nam. Cùng với mục 10.2 của docx, câu này phải hỏi người rành luật trước khi mở cửa.
