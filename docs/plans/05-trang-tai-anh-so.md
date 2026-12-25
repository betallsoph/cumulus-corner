# Kế hoạch: Trang tải ảnh số, bản đầu (chạy bằng dữ liệu giả)

Tệp này là kế hoạch của trang tải ảnh số (`web/download-portal/`), bản đầu. Các bước làm cụ thể cho agent nằm ở tệp đi kèm: [`05-trang-tai-anh-so-implement.md`](05-trang-tai-anh-so-implement.md).

Bản tiếng Anh: [`05-trang-tai-anh-so.en.md`](05-trang-tai-anh-so.en.md) và [`05-trang-tai-anh-so-implement.en.md`](05-trang-tai-anh-so-implement.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`, các mục 6.1, 6.2, 6.3, 7.5, 9.3, 13.1, 13.4, 13.6, 13.7; hợp đồng trang gửi ảnh nền [`shared-contracts/api/upload.md`](../../shared-contracts/api/upload.md) làm mẫu.
- Tình trạng: **bản đề xuất**, Claude viết ngày 19/12. Chiều 19/12 PO hỏi còn việc code mới nào để agent làm cho hết lượt dùng; mọi phần còn lại đều còn chỗ chưa chốt, trang này ít chỗ mở nhất nên Claude chọn nó. Mục 13.4 của docx vẫn ghi "bàn sau": bản đầu chỉ chạy bằng dữ liệu giả. Đêm 19/12 bản đầu (đủ các màn, giao diện roomio) đã qua kiểm và gộp vào `main`; chưa thử trên iPhone thật. Mọi chỗ không ghi "Đã chốt" là đề xuất, chờ PO duyệt.

**Cách đọc tệp này**

- **Đã chốt**: PO đã quyết, có ghi trong docx. Agent không được đổi.
- **Đề xuất**: Claude đề nghị, PO chưa chốt. Agent làm theo đề xuất; con số nào máy chủ quyết được (hạn link, giá) thì lấy từ máy chủ, không viết cứng trong trang.
- Chỗ nào tệp này không nói tới thì agent không tự nghĩ ra tính năng mới. Ghi lại thành câu hỏi trong báo cáo.

---

## 1. Trang làm gì

Khách mở trang trên điện thoại, từ nút "Tải ảnh" trong tin Zalo hoặc từ mã QR in trên mép ảnh. Trang cho khách xem và lưu ảnh của lượt chụp: ảnh gốc, tấm ghép in, GIF, video hậu trường, có nút tải hết một lần. Khách gói chưa có bản số (gói Học Sinh) thấy ảnh xem trước có đóng dấu và mua bản số ngay trên trang bằng chuyển khoản VietQR.

Bản đầu chỉ có trang và hợp đồng API. Phần chạy phía sau trên cloud chưa làm (mục 13.6 của docx), nên trang chạy bằng dữ liệu giả ngay trong trình duyệt, và một máy chủ giả nhỏ chỉ dùng cho bài kiểm.

## 2. Những gì đã chốt (lấy từ docx)

- **Đã chốt** (13.1): trang tải ảnh số là trang riêng, không nằm trong customer portal.
- **Đã chốt** (13.1): các trang cho khách chỉ có tiếng Việt và tiếng Anh; khách Hàn dùng tiếng Anh. Ngôn ngữ tự chọn theo máy, có nút đổi Việt/Anh, nhớ lựa chọn cho lần sau.
- **Đã chốt** (13.4, PO đồng ý): khách gói Học Sinh mua được bản số 10k ngay trên trang, trả bằng VietQR trên điện thoại; về tới khách sạn vẫn mua được.
- **Đã chốt** (6.1, 6.2): gói Học Sinh không có bản số; nâng cấp lấy file số và video là 10k.
- **Đã chốt** (9.3): link dùng mã ngẫu nhiên khó đoán, không đánh số thứ tự, hết hạn sau khoảng 30 ngày.
- **Đã chốt** (PO, 19/12): các trang web dùng SvelteKit, dựng ra trang tĩnh.
- **Đã chốt** (0.3): trang không có emoji, không có biểu tượng.
- Ý đã nêu ở 13.4 (PO đưa ra, bản đầu làm theo): link dạng `.../s/<mã>`, có chặn dò mã; bốn trạng thái đang xử lý, sẵn sàng, chưa mở khóa, hết hạn; nội dung gồm ảnh gốc, tấm ghép in, GIF, video hậu trường; nút "Tải tất cả" là tệp nén làm sẵn lúc đẩy lên; lưu vào thư viện ảnh iPhone bằng nút chia sẻ của hệ thống; ghi rõ "Ảnh lưu tới ngày dd/mm"; chặn máy tìm kiếm; mỗi lần mở trang xin link tải mới vì link của kho lưu trữ sống tối đa 7 ngày.
- Bảng "gói nào có file gì" ở 6.3 vẫn là gợi ý, chưa chốt. Trang không phụ thuộc bảng này: máy chủ gửi danh sách file nào thì trang hiện file đó.

## 3. Chưa làm trong bản đầu, và vì sao

| Việc | Vì sao chưa làm |
|---|---|
| Phần chạy phía sau trên cloud (cấp link tải, chặn dò mã, nhận tiền) | Mục 13.6: PO dặn làm từng bước, chưa làm. Bản đầu chốt hợp đồng trước, như trang gửi ảnh nền |
| Đặt trang ở đâu trên cloud, tên miền | Đặt trên Cloudflare (PO chốt 23/12), chưa có tên miền. README chỉ ghi máy chủ web phải làm gì |
| VietQR thật và báo tiền về | Cần tài khoản ngân hàng và cổng thanh toán (mục 8.2), chưa chốt |
| Nút mở thẳng app ngân hàng | Đề xuất để sau: mỗi ngân hàng một kiểu link, cần thử trên máy thật |
| Mời khách qua app | PO chốt 25/12: app là chỗ tải ảnh chính, trang này giữ lại để mời khách qua app. Làm khi có app. Đề xuất: trang vẫn cho tải ảnh đã mua như thường, thêm bản coi thử tờ ảnh chạy thành video và nút "Mở trong app"; vẫn một mã QR, máy có app thì mở thẳng app (docx mục 14.1) |

## 4. Đề xuất của Claude (chờ PO duyệt)

- **Đề xuất**: thư mục `web/download-portal/`, vì trang không thuộc customer portal. Cổng chạy thử 4322 (trang gửi ảnh nền dùng 4321).
- **Đề xuất**: cùng bộ công cụ, cùng bản và cùng cách làm với trang gửi ảnh nền (SvelteKit, Svelte 5, TypeScript, vitest, Playwright trên iPhone Safari và Android Chrome, có bước đo dung lượng). Giao diện: xem dòng Đã chốt ngay dưới.
- **Đã chốt** (PO, 19/12): giao diện giống trang mua vé, tức chép giao diện roomio từ code trang mua vé; cỡ chữ và cỡ nút giữ theo điện thoại. Thẻ thường nền trắng như roomio, màu nền chỉ dành cho thẻ gói ở trang mua vé.
- **Đề xuất**: hạn link và giá bản số do máy chủ gửi về, trang không viết cứng. Dữ liệu giả để 30 ngày và 10.000đ.
- **Đề xuất**: khách đang cầm chính cái điện thoại đó nên không quét được mã QR hiện trên màn hình. Trang hiện ảnh mã QR kèm lời nhắn bấm giữ để lưu rồi mở trong app ngân hàng, và hiện tên ngân hàng, số tài khoản, tên tài khoản, số tiền, nội dung chuyển khoản, mỗi dòng một nút chép. Trang hỏi máy chủ mỗi 3 giây xem tiền về chưa; về rồi thì mở khóa liền.
- **Đề xuất**: trang web không đăng thẳng lên Instagram hay TikTok được. Nút "Lưu" mở bảng chia sẻ của điện thoại (trong đó có Lưu vào Ảnh, Instagram, TikTok); máy nào không có bảng chia sẻ cho tệp thì tải về như thường.
- **Đề xuất**: chặn máy tìm kiếm bằng thẻ `noindex`, và không để lộ đường link (có mã) sang trang khác bằng thẻ `referrer`. Không có mã của bên thứ ba, phông chữ ngoài hay công cụ đếm lượt xem.
- **Đề xuất**: mã JavaScript tải lúc đầu tối đa 35 KB sau khi nén; vượt thì bước kiểm báo lỗi.

## 5. Hợp đồng API (tóm tắt)

Agent viết bản đầy đủ ở `shared-contracts/api/download.md` (tiếng Việt), `download.en.md` (tiếng Anh), `download.openapi.yaml`, và kiểu dữ liệu ở `shared-contracts/schemas/download.schema.json`.

| Lần gọi | Trả về |
|---|---|
| `GET {API}/download-sessions/{mã}` | 200 thông tin phiên: trạng thái, ngày chụp, ngày hết hạn, số buồng, ngôn ngữ khách chọn lúc mua vé, danh sách file (link mới mỗi lần gọi), tệp nén, giá mở khóa. 404 mã không có. 429 thử quá nhiều lần |
| `POST {API}/download-sessions/{mã}/unlock` | 200 thông tin chuyển khoản: mã lần trả, số tiền, ảnh mã VietQR, thông tin ngân hàng, hạn trả. 409 phiên không ở trạng thái chưa mở khóa |
| `GET {API}/download-sessions/{mã}/unlock/{mã lần trả}` | 200 đang chờ, đã trả, hoặc hết hạn |

Kho lưu trữ phải cho trang lấy file (CORS), vì trang lấy file về để mở bảng chia sẻ.

## 6. Các màn

| Màn | Khi nào | Khách thấy gì |
|---|---|---|
| Đang xử lý | Ảnh chưa đẩy lên kịp | Chữ "ảnh đang được xử lý, chờ chút nhé" và một thanh chạy; trang tự hỏi lại mỗi 10 giây |
| Sẵn sàng | Đã có ảnh, khách có quyền nhận | Ngày chụp, "Ảnh lưu tới ngày dd/mm/yyyy" (giờ Việt Nam), lưới ảnh nhỏ: tấm in trước, rồi ảnh, GIF, video. Bấm vào xem lớn, có nút Lưu; có nút Tải tất cả |
| Chưa mở khóa | Gói chưa có bản số | Ảnh xem trước có đóng dấu (máy chủ đóng dấu), dải báo mua bản số và video 10.000đ, nút mở phần chuyển khoản. Không có nút Lưu hay Tải tất cả |
| Hết hạn | Quá ngày lưu | "Link đã hết hạn ngày dd/mm/yyyy", không còn ảnh |
| Không tìm thấy | Mã sai (404) | Nhắc kiểm tra lại link trong tin Zalo hoặc mã QR trên ảnh |
| Thử quá nhiều | Bị chặn dò mã (429) | Nhắc thử lại sau ít phút |
| Lỗi mạng | Không gọi được | Nút thử lại |

## 7. Dữ liệu giả và máy chủ giả

- Trong trình duyệt (khi không đặt `PUBLIC_DOWNLOAD_API`): mã `ready`, `processing` (khoảng 8 giây sau thì sẵn sàng), `locked` (mở phần chuyển khoản khoảng 5 giây sau thì coi như đã trả), `expired`, `toomany` (429); mã khác là 404.
- Máy chủ giả cho bài kiểm, giống trang gửi ảnh nền: làm đúng hợp đồng (404, 429, 409, CORS), chạy trang đã dựng gọi vào nó.
- Ảnh mẫu do một tệp lệnh sinh ra, nhỏ để repo nhẹ.

## 8. Bài kiểm

- Bài kiểm nhỏ: đổi lỗi gọi API ra loại lỗi, định dạng ngày theo giờ Việt Nam, chọn ngôn ngữ, định dạng tiền Việt, kiểm hợp đồng (dữ liệu giả khớp JSON Schema, danh sách đường trong tệp hợp đồng khớp tệp OpenAPI).
- Bài kiểm trên trình duyệt, iPhone Safari và Android Chrome, chạy cả dữ liệu giả lẫn máy chủ giả: đủ các màn, trọn luồng mua bản số, nút đổi ngôn ngữ nhớ sau khi tải lại, nút Lưu tải về như thường khi máy không có bảng chia sẻ, có thẻ `noindex` và `referrer`, không gọi tới máy nào khác ngoài trang và API, cỡ chữ và cỡ nút.
- Không bỏ qua, chạy lại hay nới bài kiểm cho qua.

## 9. PO sẽ thấy gì

Vào `web/download-portal/`, chạy `npm install` rồi `npm run dev`, mở `http://127.0.0.1:4322/s/ready` trên máy hoặc mở chế độ điện thoại của trình duyệt. Đổi `ready` thành `processing`, `locked`, `expired`, `toomany` hay mã bất kỳ để xem từng màn.

## 10. Câu hỏi còn chờ PO

1. Link sống 30 ngày được chưa, hay muốn số khác?
2. Gói nào có những file nào (bảng gợi ý ở 6.3)? Trang không cần câu trả lời này, nhưng dữ liệu giả đang theo bảng gợi ý.
3. Phần mua bản số: có muốn thêm nút mở thẳng app ngân hàng không (làm sau, cần thử trên máy thật)?
4. Trang đặt ở đâu trên cloud và tên miền gì (mục 10)?
