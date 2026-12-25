# Kế hoạch: Thành viên và tấm collection

Tệp này nói backend cho thành viên gồm những gì, đặt ở đâu, và chuyện đếm lần, giữ ảnh, in collection chạy ra sao. Đây là bản thiết kế, chưa có dòng code nào. Tệp các bước làm viết khi tới lượt làm phần này.

Bản tiếng Anh: [`12-thanh-vien.en.md`](12-thanh-vien.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc: `docs/cumulus-plan-context-global.docx`, mục 14.5 (collection), 14.1 (app cho khách), 10.2 (cloud), 9 (Zalo).
- Tình trạng: **PO chốt ngày 25/12:** có thành viên trên app; phải là thành viên mới được xem lại ảnh cũ và mở collection; 4 lần thì được một tấm (chốt tạm); không phải thành viên thì như bình thường; đăng ký miễn phí, mỗi lần giữ một tấm, giữ trọn bộ một năm vẫn 10k; làm app iPhone native (Swift) trước, app Android native (Kotlin) sau; trong lúc chờ thì trang tải ảnh có ô đăng ký cho khách Android. Mọi chi tiết còn lại trong tệp này là đề xuất của Claude.

---

## 1. Đang có gì, thiếu gì

| Phần | Nằm ở đâu | Tình trạng |
|---|---|---|
| Thanh toán, vé, bảng nhân viên | máy chủ trong tiệm | đã viết |
| Cổng API trong tiệm | máy chủ trong tiệm | đã viết |
| Đẩy ảnh lên, trang tải ảnh bằng QR | cloud | trang đã viết, chạy dữ liệu giả; máy chủ chưa viết |
| **Thành viên, đếm lần, collection** | cloud | chưa có |

Khách mở app ở nhà, nên phần thành viên phải nằm trên cloud. Máy chủ trong tiệm không mở ra cho internet gọi vào.

## 2. Ai được gì

| | Không phải thành viên | Thành viên |
|---|---|---|
| Ảnh in | có | có |
| Link tải bằng QR (gói có bản số) | có, 30 ngày | có, 30 ngày |
| Xem lại ảnh cũ sau 30 ngày | không, ảnh bị xóa | có, mỗi lần một tấm |
| Giữ trọn bộ một năm (10k) | không, phải đăng ký trước | có |
| Tấm collection | không | đủ 4 lần |

Nhờ vậy tiệm không phải giữ lâu ảnh của người chưa đồng ý cho giữ.

## 3. Đặt ở đâu

- **Database và đăng nhập**: Supabase (PO chốt 23/12). Bảng nào của khách cũng bật Row Level Security.
- **API**: Cloudflare Workers, viết bằng TypeScript. App và trang tải ảnh chỉ gọi vào đây, không gọi thẳng database.
- **Ảnh**: Cloudflare R2, trong thư mục riêng cho ảnh giữ lâu, để máy dọn 30 ngày không đụng tới.
- **Code**: thư mục mới `services/cloud-services/member/`, hợp đồng ở `shared-contracts/api/member.md`.
- **App iPhone**: Swift, xài lại phần ghép khung (`BoothSheets`) và phần hiệu ứng (`BoothRender`) của buồng. `BoothKit` đã khai iOS 27 nhưng mới dựng thử trên macOS. Điện thoại của khách nhiều máy chưa lên iOS 27, nên phải coi hạ xuống bản nào được.
- **App Android**: Kotlin, làm sau, xài chung backend và tệp khung. Hiệu ứng viết bằng Metal thì Android không chạy được, phải viết lại rồi so màu với buồng.

Tiệm luôn là bên gọi lên cloud, cloud không gọi ngược vào tiệm. Mất mạng thì tiệm xếp hàng, có mạng lại gửi tiếp.

## 4. Khách đi qua những bước nào

1. Chụp xong, màn cuối và tờ ảnh có mã QR của lần chụp đó.
2. Khách quét. Máy có app thì mở thẳng app ngay lần chụp đó; máy chưa có thì mở trang tải ảnh. App là chỗ tải ảnh chính, trang web giữ lại để mời khách qua app (PO chốt 25/12). Khách thấy ảnh của mình, kèm lời mời: "Đăng ký để giữ ảnh. Đủ 4 lần được in một tấm collection."
3. Khách đăng ký bằng số điện thoại, nhập mã xác thực, bấm đồng ý cho giữ ảnh. Làm trong app, hoặc ngay ở ô đăng ký trên trang tải ảnh. Nhờ ô này mà khách Android vẫn được đếm và giữ ảnh trong lúc chờ app Android.
4. Lần chụp đó tự vô tài khoản. Những lần trước **còn trong 30 ngày** mà mua vé bằng đúng số đó cũng tự vô theo.
5. Lần sau tới chụp, khai số điện thoại lúc mua vé là tự đếm. Quên khai thì quét mã QR là được.
6. Đủ 4 lần, app hiện nút mở collection. Khách coi trước, đổi tấm nếu muốn, rồi lấy một mã 6 số.
7. Tới tiệm đưa mã, nhân viên nhập, máy trong tiệm ghép và in.

## 5. Đếm lần

- Một ngày tính một lần, theo giờ Việt Nam. Chụp lại nguyên lượt trong ngày (giảm 20%) không cộng thêm.
- Có hai cách để một lần chụp vô tài khoản: đúng số điện thoại trên vé, hoặc quét mã QR của lần đó.
- Quét QR giải được chuyện đi nhóm: bạn nào cũng quét và cũng được tính. Số người được nhận tối đa bằng số người khai lúc mua vé, để không ai đem mã lên mạng cho người lạ quét.
- Vé đã hoàn tiền thì không tính.

## 6. Tấm collection

- Mỗi lần chụp giữ một tấm. Máy tự lấy tấm đầu tiên khách đã chọn để in; khách đổi được trong 30 ngày, lúc trọn bộ còn đó.
- Đủ 4 lần: khung 4 ô. Đủ 8 lần: khung 8 ô, từ tấm đầu tiên tới tấm hôm đó, đúng ý PO. Mỗi ô ghi ngày chụp.
- Khung là tệp mẫu giống khung của buồng (`BoothSheets/Layouts`), và ghép bằng đúng đoạn code của buồng, nên in ra giống nhau.
- Mã 6 số sống 30 ngày, xài một lần. In hư thì nhân viên bấm in lại, không cần mã mới.
- Mỗi mốc in tặng một tấm. Muốn thêm thì tính như in thêm, 15k.

## 7. Bảng dữ liệu

| Bảng | Giữ gì |
|---|---|
| `members` | mã thành viên, số điện thoại, ngày đăng ký |
| `consents` | đồng ý điều gì, bản nào, lúc nào, rút lại lúc nào |
| `visits` | tiệm, mã phiên trong tiệm, mã QR, giờ chụp, số người, số điện thoại trên vé, ngày hết hạn, đã trả 10k giữ một năm chưa |
| `photos` | thuộc lần nào, tệp nằm đâu, loại gì, cỡ bao nhiêu, giữ tới khi nào |
| `visit_members` | thành viên nào nhận lần nào, tấm nào để dành cho collection |
| `collections` | của ai, mốc 4 hay 8, khung nào, tình trạng (đủ, đã lấy mã, đã in), in ở tiệm nào |
| `collection_photos` | ô số mấy là ảnh nào |

Mã 6 số chỉ lưu dạng băm. Mọi bảng gắn mã tiệm để sau này mở chuỗi.

## 8. Các đường gọi

Cho app và ô đăng ký trên trang tải ảnh, phải đăng nhập:

| Lời gọi | Để làm gì |
|---|---|
| `GET /member/me` | tên, số lần, còn mấy lần nữa |
| `DELETE /member/me` | xóa tài khoản và ảnh đã giữ |
| `GET /member/visits` | các lần đã chụp, ảnh còn giữ |
| `POST /member/visits/claim` | nhận một lần chụp bằng mã QR |
| `PUT /member/visits/{id}/keep` | đổi tấm để dành |
| `GET /member/collections` | các mốc và ảnh trong từng ô |
| `POST /member/collections/{id}/code` | lấy mã 6 số |

Cho tiệm, xác thực bằng khóa của tiệm:

| Lời gọi | Để làm gì |
|---|---|
| `POST /shop/visits` | báo một lần chụp mới; gửi lại nhiều lần vẫn chỉ tính một |
| `POST /shop/collections/redeem` | đổi mã 6 số lấy khung và link ảnh để in |
| `POST /shop/collections/{id}/printed` | báo đã in xong |

## 9. Đăng nhập và riêng tư

- Mã xác thực gửi qua Zalo, khoảng 300đ một tin. Supabase cho cắm bên gửi tin riêng qua "Send SMS hook" (đọc tài liệu 25/12/2026), nên không phải tự viết phần đăng nhập. Gửi qua Zalo cần tài khoản OA đã xác thực và mẫu tin được duyệt (docx mục 9.2).
- Gõ số điện thoại ở tiệm **không bao giờ** hiện ảnh cũ. Ảnh chỉ mở sau khi đăng nhập.
- Giới hạn số lần xin mã và số lần thử mã, để không ai đốt tiền tin nhắn hay dò mã.
- Khách rút đồng ý hoặc xóa tài khoản thì ảnh đã giữ bị xóa, trên cloud và trong bản sao.
- Con nít thì để ba mẹ đăng ký. Mấy tuổi được tự đăng ký là chỗ phải hỏi người rành luật, chung với phần giữ dữ liệu khách ở docx mục 10.2.

## 10. Tốn bao nhiêu

| Khoản | Ước |
|---|---|
| Cloudflare Workers | 5 USD mỗi tháng, PO chốt 23/12, xài chung với trang tải ảnh |
| Supabase Pro | 25 USD mỗi tháng, PO chốt 23/12 |
| Giữ mỗi lần một tấm, 5MB, ngày 15 lượt | khoảng 27GB mỗi năm, chưa tới 0,5 USD mỗi tháng trên R2 |
| Mã xác thực | khoảng 300đ mỗi lần đăng nhập |
| In tặng | khoảng 3,5k mỗi tấm |
| Tài khoản nhà phát triển Apple | 99 USD mỗi năm |

## 11. Chờ PO

Đi nhóm thì ai quét cũng được tính, hay chỉ người đứng tên vé? Đề xuất: ai quét cũng được, tối đa bằng số người trên vé.

## 12. Làm theo thứ tự nào

1. Phần cloud của trang tải ảnh: đẩy ảnh lên R2, mở bằng mã QR. Có nó mới có lần chụp để đếm.
2. Backend thành viên và ô đăng ký trên trang tải ảnh: nhận lần chụp, đếm lần, giữ ảnh.
3. App iPhone: đăng nhập, xem ảnh cũ, mở collection, lấy mã; phần in ở tiệm.
4. App Android.

Bước 2 phải xong trước khi khách đầu tiên quá 30 ngày, không thì ảnh lần đầu của họ mất.
