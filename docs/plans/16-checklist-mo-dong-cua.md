# Kế hoạch: Checklist mở cửa và đóng cửa trên bảng nhân viên

Tệp này là kế hoạch cho hai checklist trên bảng nhân viên (`web/staff-portal/`), kèm phần việc ở dịch vụ thanh toán, dịch vụ đẩy ảnh và máy chủ thanh toán giả. Các bước làm cụ thể nằm ở tệp đi kèm: [`16-checklist-mo-dong-cua-implement.md`](16-checklist-mo-dong-cua-implement.md).

Bản tiếng Anh: [`16-checklist-mo-dong-cua.en.md`](16-checklist-mo-dong-cua.en.md) và [`16-checklist-mo-dong-cua-implement.en.md`](16-checklist-mo-dong-cua-implement.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`, các mục 11.6 và 13.5; hợp đồng [`shared-contracts/api/staff.md`](../../shared-contracts/api/staff.md) mục 8.5 và [`shared-contracts/api/media.md`](../../shared-contracts/api/media.md). Ca làm và đếm két ở [`06-bang-nhan-vien-phan-2.md`](06-bang-nhan-vien-phan-2.md), in ảnh ở [`13-in-anh.md`](13-in-anh.md), đẩy ảnh ở [`14-dua-anh-len-cloud.md`](14-dua-anh-len-cloud.md).
- Tình trạng: PO chốt có hai checklist tối 23/12; nội dung từng mục là **bản đề xuất** trong docx, Claude dựng theo đó ngày 25/12. Đã chạy trọn một ngày thử với máy in giả và cloud giả. Chưa chạy với máy in, iPad, ngân hàng hay cloud thật; PO chưa chạy thử trên máy.

**Cách đọc tệp này**

- **Đã chốt**: PO đã quyết, có ghi trong docx. Agent không được đổi.
- **Đề xuất**: Claude đề nghị, PO chưa chốt. Mọi con số tạm nằm trong tệp cài đặt, để PO đổi ở một chỗ.
- Chỗ nào tệp này không nói tới thì agent không tự nghĩ ra tính năng mới. Ghi lại thành câu hỏi trong báo cáo.

---

## 1. Hai checklist làm gì

Buổi sáng nhân viên mở **checklist mở cửa**: máy tự kiểm cả hệ thống, nhân viên đếm két, in tờ thử và chụp thử. Trước giờ đóng cửa khoảng 15 phút, bảng nhắc làm **checklist đóng cửa**: máy xem còn khách, còn đơn, còn lệnh in hay còn ảnh chưa gửi không, nhân viên đếm két, dọn buồng, tắt đèn. Không còn mục nào phải làm thì nhân viên gõ tên rồi bấm "Xong, mở cửa" hoặc "Xong, đóng cửa".

Máy thấy được gì thì máy tự kiểm, và nhân viên không tick thay được. Nhân viên chỉ tick những việc máy không thấy.

## 2. Những gì đã chốt (lấy từ docx)

- **Đã chốt** (13.5, PO, 23/12): trước giờ đóng cửa khoảng 15 phút, ví dụ đóng 9 giờ tối thì 8g45, nhân viên chạy checklist, xanh hết thì đóng cửa.
- **Đã chốt** (13.5, PO, 23/12): buổi sáng chạy checklist, xanh hết thì mở cửa.
- **Đã chốt** (13.7): chữ không kèm emoji hay biểu tượng.

Docx còn **đề xuất** những điều sau, và bản này làm theo:

- Nội dung hai checklist; máy tự kiểm được gì thì tự kiểm, nhân viên chỉ làm việc máy không thấy.
- Chừa đường để nhân viên không bị kẹt: khách cuối ra mới xanh hết; rớt mạng thì có "Để sáng mai"; hư một buồng thì mở bằng buồng còn lại; mất internet thì vẫn mở và bán tiền mặt.
- Mục nào bỏ qua thì ghi lại tên người bấm và báo quản lý khu vực.

## 3. Chưa làm, và vì sao

Mấy mục này không nằm trong danh sách. Checklist không bao giờ hiện màu xanh cho thứ nó chưa kiểm.

| Việc trong docx | Vì sao chưa làm |
|---|---|
| Nền mới về chưa, bản app mới về chưa | Chưa có phần nào nhận nền hay bản app |
| Video lên cloud | Video đi chung một lượt với ảnh, nên mục ảnh đã tính luôn khi buồng có gửi. Chưa có gì để kiểm riêng |
| Đơn hôm qua đẩy lên cloud | Chưa có đường đẩy bản sao đơn lên cloud |
| Camera và app của từng buồng | App buồng chưa báo tình trạng về máy chủ. Tạm thời nhân viên chụp thử một tấm là thấy |
| iPad ngưng bán vé khi gần đóng cửa | Trang mua vé chưa có nút ngưng bán. Checklist chỉ xem có khách đang mua dở không |
| Nút in tờ thử, chụp thử không cần vé | Chưa có trong app buồng và dịch vụ in. Nhân viên tự in, tự chụp rồi tick |
| Gửi báo thật tới điện thoại quản lý | Chưa chốt kênh gửi, giống báo lệch két ở kế hoạch 06 |
| Khóa bán vé khi checklist chưa xong | Chờ PO (mục 12). Bây giờ checklist chỉ nhắc và ghi lại |

## 4. Danh sách theo đúng đồ của tiệm (đề xuất chi tiết)

Tiệm đầu tiên có một buồng, một máy Mac và một máy in, sau này có thể hai. Vì vậy không có con số máy nào nằm trong code:

- Buồng lấy từ `boothDevices` trong cài đặt thanh toán.
- Máy in lấy từ câu trả lời của dịch vụ in, gọi đúng tên của từng máy.
- iPad ở cửa lấy từ `deviceNames`. Tiệm không có iPad thì không có mục nào về iPad.

### Checklist mở cửa

| Mục | Ai làm | Khi nào thì xong |
|---|---|---|
| Database của tiệm | máy | Database trả lời |
| Ổ đĩa của máy chủ | máy | Còn trống từ 20 GB |
| Internet | máy | Một địa chỉ ngoài internet trả lời |
| Đường gửi lên cloud | máy | Cloud trả lời dịch vụ đẩy ảnh |
| Cổng thanh toán | máy | payOS hoặc SePay trả lời. Mục này cho biết lần cuối liên lạc được là lúc nào |
| Ảnh hôm qua lên cloud | máy | Không còn lượt khách nào của hôm qua chưa gửi xong |
| Mỗi máy in | máy | Có kết nối, không bị dừng, chưa sắp hết giấy |
| Mỗi iPad ở cửa | máy | Đang có kết nối |
| Đếm két và mở ca | máy | Đã mở ca hôm nay. Nút "Mở ca" có ngay trong mục |
| In tờ thử ở mỗi máy in | nhân viên | Bấm "Đã làm" |
| Chụp thử ở mỗi buồng | nhân viên | Bấm "Đã làm" |

### Checklist đóng cửa

| Mục | Ai làm | Khi nào thì xong |
|---|---|---|
| iPad bán vé | máy | Không iPad nào đang có khách mua dở |
| Khách trong mỗi buồng | máy | Khách đã ra (mục 6) |
| Đơn chờ thu tiền | máy | Không còn đơn vé hay đơn mua thêm nào chờ tiền |
| Lệnh in | máy | Không còn lệnh đang chờ, đang in hay bị dừng |
| Ảnh hôm nay lên cloud | máy | Gửi hết, và không buồng nào còn đang chuyển ảnh |
| Đếm két và đóng ca | máy | Hôm nay đã có ca, và ca đã đóng. Nút "Đóng ca" có ngay trong mục |
| Dọn mỗi buồng | nhân viên | Bấm "Đã làm" |
| Tắt đèn và máy in | nhân viên | Bấm "Đã làm" |

Đếm két dùng lại đúng phần ca làm của kế hoạch 06. Checklist chỉ xem ca đã mở hay đã đóng, không hỏi số tiền lần thứ hai.

## 5. Tình trạng của một mục và đường ra (đề xuất chi tiết)

| Trên bảng | Nghĩa là | Có chặn nút "Xong" không |
|---|---|---|
| Ổn, Đã làm | Máy thấy ổn, hoặc nhân viên đã bấm | không |
| Đang chờ | Chờ thêm là tự xanh, ví dụ khách còn trong buồng | có |
| Cần xử lý | Phải có người làm gì đó, câu bên dưới nói việc cần làm | có |
| Chưa làm | Việc của nhân viên, hoặc két chưa đếm | có |
| Chưa nối | Tiệm chưa có phần này, ví dụ chưa có khóa ngân hàng. Để màu xám, không phải xanh | không |
| Để sáng mai, Chỉ tiền mặt, Gửi sau, Hôm nay nghỉ | Nhân viên cho qua, có tên người bấm | không |

Bốn đường ra:

- **Để sáng mai**: buổi tối ảnh chưa gửi hết thì để lại. Ảnh nằm ở máy của tiệm và tự gửi tiếp; sáng mai checklist mở cửa kiểm lại.
- **Vẫn mở cửa, bán tiền mặt**: sáng mất internet. Các mục đang đỏ vì mất mạng (cloud, ngân hàng, ảnh hôm qua) được cho qua cùng một lượt, nên nhân viên chỉ gõ tên một lần và quản lý chỉ nhận một tin.
- **Gửi sau**: có mạng mà ảnh hôm qua chưa lên hết, hoặc cloud không trả lời.
- **Hôm nay nghỉ**: một buồng, một máy in hay một iPad bị hư. Buồng cuối cùng và máy in cuối cùng còn chạy thì không cho nghỉ được, vì lúc đó tiệm không còn gì để bán.

Cho qua mục nào cũng phải gõ tên, ghi chú thì không bắt buộc. Tên, giờ, ghi chú được giữ cùng lần làm checklist đó, và đi vào đúng danh sách báo mà chỗ lệch két đang dùng: cùng người nhận, cùng hộp báo, cùng dải đỏ trên bảng.

Mục đã cho qua mà máy thấy ổn lại thì tự chuyển sang xanh. Bấm nhầm thì có nút "Hoàn tác". Rút lại rồi thì tin báo cũ vẫn còn, giống bản báo lệch két.

## 6. Máy biết khách đã ra bằng cách nào (đề xuất chi tiết)

Buồng chưa có cách nào nói "tôi đang trống". Máy chủ suy ra như sau:

- Lượt khách mới nhất của buồng là vé cuối cùng buồng đó đã nhận.
- Khách coi như đã ra khi buồng gửi đủ tệp của đúng lượt đó về dịch vụ đẩy ảnh. App buồng chỉ gửi đủ sau khi khách làm xong.
- Tiệm chưa nối dịch vụ đẩy ảnh, hoặc buồng bị tắt giữa chừng, thì khách coi như đã ra khi quá thời gian của gói cộng thêm 15 phút.

Cách này có thể báo khách còn trong buồng lâu hơn thực tế, nhưng không báo xanh khi lượt chụp còn trong giờ. Sau này app buồng tự báo tình trạng thì thay ở một chỗ.

## 7. Kiểm nhanh, không treo trang (đề xuất chi tiết)

- Các mục được kiểm cùng lúc. Mỗi câu hỏi tới dịch vụ khác chờ nhiều nhất 3 giây, nên cả danh sách có kết quả trong khoảng 4 giây, kể cả khi nhiều dịch vụ cùng tắt.
- Dịch vụ nào không trả lời thì chỉ mục của nó đỏ, kèm một câu dễ hiểu nói việc cần làm. Database tắt hay bị treo thì danh sách vẫn hiện, và mục database đỏ.
- Đang mở danh sách thì bảng hỏi lại 5 giây một lần. Những địa chỉ ngoài tiệm (internet, ngân hàng) chỉ hỏi lại sau 30 giây, để không làm phiền họ.
- Hỏi ngân hàng thì chỉ xem lại mã QR gần nhất, không tạo mã mới và không đụng tới tiền. Tiệm mới nối mà chưa tạo mã nào thì mục này ghi "chưa kiểm tra được" chứ không xanh.
- Bấm "Xong" thì máy chủ kiểm lại một lần nữa. Có mục vừa đỏ lên thì chưa nhận, và danh sách hiện mục đó.

## 8. Dữ liệu và hợp đồng API (tóm tắt)

Dịch vụ thanh toán giữ hai checklist, vì nó đã giữ ca làm, tên nhân viên và database của tiệm. Hai bảng mới nằm trong `migrations/0005_checklists.sql`:

- `checklist_runs`: mỗi lần làm một checklist, của ngày nào, xong lúc nào, ai xác nhận.
- `checklist_items`: lúc đang làm thì chỉ giữ những gì nhân viên đã tick hay cho qua. Làm xong thì giữ mọi mục đúng như lúc đó, để sau này xem lại.

| Lần gọi | Trả về |
|---|---|
| `GET {API}/checklists` | Giờ mở, giờ đóng, giờ nhắc, và hôm nay checklist nào xong rồi |
| `GET {API}/checklists/{opening hoặc closing}` | Kiểm lại từ đầu rồi trả cả danh sách |
| `POST .../tick` | Tick một việc của nhân viên, hoặc hoàn tác |
| `POST .../skip` | Cho qua một mục, kèm tên và ghi chú |
| `POST .../finish` | Xong; 409 `checklist_not_ready` nếu còn mục chưa xong |
| `POST .../restart` | Làm lại từ đầu. Lần cũ vẫn được giữ |

- Kênh báo liền tay có thêm tin `checklists`, để hai bảng trong tiệm thấy giống nhau.
- Máy chủ chỉ gửi mã như `printer_offline`; câu tiếng Việt nằm ở bảng nhân viên (`src/copy.ts`).
- Dịch vụ đẩy ảnh có thêm một lần gọi chỉ để đọc, `GET /shop/outbox`: còn bao nhiêu lượt chưa gửi, bao nhiêu lượt bị lỗi, cloud có trả lời không, và mỗi buồng gửi xong lượt nào gần nhất. Trước đó chưa có chỗ nào hỏi được điều này. Cổng API không mở đường này cho máy nào; dịch vụ thanh toán gọi thẳng trong máy.
- Dịch vụ in không phải thêm gì, vì `GET /staff/printers` và `GET /staff/jobs` đã đủ.

## 9. Màn hình (đề xuất)

- Đầu bảng có một dải mỏng với hai nút "Checklist mở cửa" và "Checklist đóng cửa". Dải này nhắc nhẹ, không nhấp nháy, không kêu: "Chưa làm checklist mở cửa hôm nay. Tiệm mở cửa lúc 09:00." hoặc "Đến giờ làm checklist đóng cửa. Tiệm đóng cửa lúc 21:00." Làm xong thì dải ghi giờ và tên người xác nhận.
- Bấm nút thì mở một hộp lớn có hai phần: "Máy tự kiểm tra" ở trên, "Nhân viên làm rồi bấm" ở dưới. Mỗi mục có tên, tình trạng, một câu giải thích và nút nếu cần.
- Mục sắp hết giấy có luôn nút "Đã nạp giấy", mục két có luôn nút "Mở ca" hoặc "Đóng ca", nên nhân viên không phải đi tìm.
- Chân hộp có ô "Tên người kiểm tra" và nút "Xong, mở cửa" hoặc "Xong, đóng cửa". Còn mục chưa xong thì ghi "Còn 3 mục chưa xong" và nút chưa bấm được. Ô tên luôn để trống, để người đang làm tự gõ tên mình.
- Cùng kiểu thẻ, cỡ chữ, cỡ nút với phần còn lại của bảng.

## 10. Con số tạm

| Con số | Giá trị | Ở đâu |
|---|---|---|
| Giờ mở cửa | 09:00 | cài đặt thanh toán, `checklists.opensAt` |
| Giờ đóng cửa | 21:00 | `checklists.closesAt` |
| Nhắc trước giờ đóng cửa | 15 phút | `checklists.closingMinutesBefore` |
| Ngày làm việc mới bắt đầu | 04:00 | `checklists.newDayAt`. Đóng cửa trễ quá nửa đêm vẫn tính là tối hôm trước |
| Ổ đĩa phải còn trống | 20 GB | `checklists.minFreeDiskGb` |
| Chờ một dịch vụ trả lời | 3 giây | `checklists.timeoutSeconds` |
| Giữ câu trả lời từ bên ngoài | 30 giây | `checklists.outsideKeepSeconds` |
| Chờ thêm sau khi hết giờ của gói | 15 phút | `checklists.boothExtraMinutes` |
| Bảng kiểm lại khi đang mở danh sách | 5 giây | `web/staff-portal/src/config.ts` |
| Bảng xem lại giờ nhắc | 60 giây | `web/staff-portal/src/config.ts` |

## 11. Bài kiểm và chạy thử

- Dịch vụ thanh toán và dịch vụ đẩy ảnh: chạy với PostgreSQL thật. Có bài cho tiệm một buồng, dịch vụ tắt, dịch vụ treo, database treo, mất internet, hư một buồng, buồng cuối cùng, và danh sách bỏ dở qua đêm.
- Hợp đồng: dịch vụ thật, máy chủ giả và dữ liệu giả của bảng đều được soi bằng cùng một bộ JSON Schema.
- Bảng nhân viên: bài nhỏ cho từng câu chữ, và bài chạy bằng Chromium trên ba cỡ màn hình, có soi chữ tràn với câu dài.
- Chạy thật cả năm phần cùng máy in giả và cloud giả: tắt dịch vụ in thì mục máy in đỏ sau 3,8 giây, bật lại thì xanh sau 4,3 giây.

**PO tự thử**

Chạy bảng với dữ liệu giả (`npm run dev` trong `web/staff-portal`), mở `/?demo=quiet&checklist=offline` để thấy buổi sáng mất mạng, `/?demo=demo&checklist=closing-busy` để thấy buổi tối còn khách. Muốn thử với dịch vụ thật thì chạy `PAYMENT=real PRINT=fake MEDIA=fake ./scripts/dev-up.sh` trong `api-gateway`, rồi tắt một dịch vụ và nhìn mục của nó đổi màu.

## 12. Câu hỏi còn chờ PO

1. Checklist chưa xong thì có **khóa bán vé** không? Docx ghi "xanh hết mới mở", còn bản này chỉ nhắc và ghi lại. Khóa thì chắc hơn, nhưng máy kiểm sai một mục là cả tiệm đứng lại.
2. Giờ mở cửa và đóng cửa thật là mấy giờ? Docx có chỗ ghi 9h tới 22h (11.6), chỗ ghi 9h tới 23h (11.7), còn ví dụ của checklist là đóng 9 giờ tối.
3. Quản lý khu vực là ai, và tin báo tới họ bằng đường nào? Bây giờ tin chỉ nằm trong danh sách báo và trên dải đỏ của bảng.
4. Các con số ở mục 10 có hợp không, nhất là 20 GB và 15 phút?
5. Buổi tối dịch vụ đẩy ảnh tắt hẳn thì có cho bấm "Để sáng mai" không? Bản này cho, vì ảnh vẫn nằm ở máy của tiệm.
6. Nhân viên in tờ thử và chụp thử bằng cách nào khi chưa có vé? Có cần thêm nút riêng cho hai việc này không?
