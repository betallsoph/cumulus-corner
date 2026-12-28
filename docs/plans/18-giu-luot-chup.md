# Kế hoạch: Chụp lại trả tiền ở quầy, và giữ lượt chụp trên máy chủ của tiệm

Tệp này gồm hai việc. Việc thứ nhất: khách bấm chụp lại thì được chụp liền, trả tiền ở quầy xong máy mới in. Việc thứ hai: giữ lượt chụp trên máy chủ của tiệm, để sau này buồng nào cũng làm tiếp được. Các bước làm nằm ở tệp đi kèm: [`18-giu-luot-chup-implement.md`](18-giu-luot-chup-implement.md).

Bản tiếng Anh: [`18-giu-luot-chup.en.md`](18-giu-luot-chup.en.md) và [`18-giu-luot-chup-implement.en.md`](18-giu-luot-chup-implement.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`, mục 7.4; hợp đồng [`shared-contracts/api/booth.md`](../../shared-contracts/api/booth.md); app buồng ở [kế hoạch 08](08-app-buong-chup.md).
- Tình trạng: mục 3 tới mục 6 đã làm ngày 28/12. Mục 7 (hai buồng) chưa làm; chỗ cất đã chốt là máy chủ của tiệm, cách làm còn là đề xuất.
- Cách ngày 27/12 (ra quầy trả tiền trước, rồi nhập lại mã vé cũ để vô chụp tiếp) đã bỏ, code cũng gỡ rồi.

**Cách đọc tệp này**

- **Đã chốt**: PO đã quyết, có ghi trong docx. Agent không được đổi.
- **Đề xuất**: Claude đề nghị, PO chưa chốt. Mọi con số nằm ở một chỗ để dễ đổi.
- Chỗ nào tệp này không nói tới thì agent không tự nghĩ ra tính năng mới. Ghi lại thành câu hỏi trong báo cáo.

---

## 1. Vì sao cần

Khách chụp lại phải trả thêm tiền, mà tiền thì thu ở quầy. Đứng đợi trong buồng lúc trả tiền là giữ buồng của khách sau, còn đi ra rồi quay lại thì mất công. Nên khách chụp liền, xong lượt mới ra quầy. Cái giữ lại là tờ ảnh: chưa trả tiền thì máy chưa in.

## 2. Những gì đã chốt

- **Đã chốt** (PO, 28/12): bấm chụp lại là chụp luôn trong buồng, nhưng muốn in thì phải ra quầy trả tiền. Câu này thay cho cách ngày 27/12.
- **Đã chốt** (PO, 28/12): giữ lượt chụp của khách thì giữ trên máy chủ của tiệm (con M6), không gửi lên cloud.
- **Đã chốt** (PO, 27/12): món mua thêm chọn và coi giá trong buồng, trả tiền ở quầy, nhân viên bấm xác nhận thì mới in thêm hay mở ảnh số.
- **Đã chốt** (PO, 25/12): chụp lại 1 tấm 15.000đ hoặc 3 tấm 20.000đ, mỗi lượt một lần, trước khi in.
- **Đã chốt** (PO, 25/12): chụp lại nguyên lượt thì mua vé mới, giảm 20%. Không đi qua đường này.
- **PO dặn** (28/12): khách chụp lại rồi đổi ý không trả thì không được in ra tờ thiếu tấm.
- **Hướng PO nêu** (27/12): sau này có hai buồng thì tiếp tục ở buồng nào cũng được.

## 3. Khách đi như thế nào

1. Ở bước chọn ảnh, khách bấm "Chụp lại", chọn 1 hay 3 tấm, coi giá. Bảng bấm nói rõ là trả tiền ở quầy sau, trả xong máy mới in.
2. Khách bấm "Chụp luôn". Máy đếm ngược rồi chụp đúng số tấm đó, vẫn khung và cảnh cũ, xong tự về bước chọn ảnh.
3. Khách chọn trong cả tấm cũ lẫn tấm mới, rồi bấm in. Máy ghép sẵn **hai tờ**, tờ nào cũng đủ ô: một tờ đúng như khách chọn, một tờ chỉ dùng mấy tấm chụp lần đầu.
4. Bước mua thêm nhắc lại khoản chụp lại. Khách mua gì nữa thì tất cả nằm chung **một đơn**.
5. Màn cuối ghi số tiền cần trả ở quầy, và nói trả xong máy mới in. Buồng đón khách sau liền.
6. Ở quầy, nhân viên thu tiền mặt hoặc hiện mã QR. Tiền vô thì máy in tờ khách chọn. Khách đổi ý thì nhân viên bấm "Hủy", máy in tờ toàn tấm cũ, vì gói đó khách trả rồi.

## 4. Mấy tình huống khó

Trừ dòng đầu là ý PO dặn, các dòng còn lại là **đề xuất**.

| Tình huống | Làm gì |
|---|---|
| Đổi ý không trả tiền | In tờ chỉ có mấy tấm chụp lần đầu, đủ ô, không thiếu tấm nào |
| Không trả mà cũng không ai bấm "Hủy" | Sau 12 tiếng máy coi như hủy và in tờ cũ |
| Không trả thì mấy tấm chụp thêm đi đâu | Cất riêng trên máy buồng, không đưa vô ảnh số. Trả tiền rồi thì có đủ |
| Mua thêm lúc đơn chụp lại đang chờ | Một đơn mới gộp cả hai, đơn cũ tự hủy. Khách chỉ trả một lần |
| Bỏ phần chụp lại mà vẫn muốn in thêm | Chưa làm được: một đơn thì trả hết hoặc hủy hết. Câu hỏi 2 ở mục 9 |
| Bỏ đi lúc chưa chụp tấm nào thêm | Không nợ gì, máy in như thường |
| Buồng tắt ngang, khách bỏ về trước khi bấm in | Máy tự in bằng mấy tấm chụp lần đầu, không tính tiền chụp lại |
| Buồng tắt ngang lúc tờ ảnh đang chờ tiền | Hai tờ và đơn đều nằm trên ổ cứng, bật lên máy hỏi tiếp |
| Rớt mạng lúc đặt đơn | Máy đặt lại tới khi được. Máy chủ báo đã trả rồi thì in luôn |

## 5. Phần máy chủ

- Đơn từ buồng (`POST {API}/addons`) chứa được một món chụp lại cùng với in thêm và ảnh số.
- Đơn mới của cùng một phiên thì thay mọi đơn chưa trả của phiên đó. Nhờ vậy ở quầy chỉ có một thẻ.
- Phiên đã trả tiền chụp lại rồi mà đặt nữa thì 409 `invalid_state`. Buồng hiểu câu này là tiền đã vô.
- Thẻ trên bảng nhân viên ghi rõ đơn này đang giữ ảnh chưa in. Bấm "Hủy" thì cửa sổ hỏi lại, nói máy sẽ in tờ không có tấm chụp lại.

## 6. Phần app buồng

- Lúc khách bấm in, app ghép tờ chính và tờ dự phòng, ghi cả hai xuống ổ cứng, rồi mới ghi việc "chờ tiền". Chưa có việc nào được gửi đi in.
- Có tiền thì in tờ chính. Hủy thì tờ dự phòng thay chỗ tờ chính, mấy tấm mua thêm dời qua thư mục `aside`, rồi in.
- Mã của lệnh in có sẵn từ đầu, nên app có tắt giữa chừng rồi làm lại thì cũng không in hai lần.
- Ảnh số của lượt đó chờ theo tờ ảnh, vì tới lúc có tiền mới biết khách được những tấm nào.
- Đồng hồ chọn ảnh đứng yên lúc đang chụp mấy tấm mua thêm, tối đa 2 phút.

## 7. Hai buồng: làm tiếp ở buồng nào cũng được

**Đã chốt**: chỗ cất là máy chủ của tiệm, không phải cloud. Rớt mạng internet thì vẫn chạy. Phần còn lại của mục này là **đề xuất**.

**Dùng khi nào.** Buồng hư hay tắt ngang giữa lượt mà không bật lên được: khách qua buồng kia, nhập mã vé, làm tiếp từ tấm cuối. Bây giờ thì nhân viên phải bấm "Mở lại mã vé" và khách chụp lại từ đầu. Chuyện chụp lại không cần tới mục này nữa, vì khách không phải ra vô.

**Ý chính.** Lượt chụp nằm ở máy chủ của tiệm, buồng chỉ mượn về làm. Cứ xong một tấm ảnh hay một lựa chọn là buồng gửi về, chạy ngầm, khách không phải đợi.

**Cất những gì.** Một tệp nhỏ ghi các lựa chọn (khung, cảnh, ảnh đã chọn, đồng hồ), ảnh gốc, ảnh đã ghép cảnh, và các hình nhỏ của đoạn phim nhanh. Dịch vụ giữ ảnh trong tiệm nhận những thứ này, vì nó đã biết nhận ảnh rồi. Dịch vụ thanh toán chỉ giữ một dòng: buồng nào đang mượn phiên này.

**Mỗi lúc chỉ một buồng được làm.** Buồng nào nhập mã sau thì được mượn. Buồng cũ sống lại, hỏi máy chủ, thấy vậy thì bỏ bản của nó, khỏi in trùng.

**Hai buồng phải giống nhau.** Cùng bản app, cùng khung và cảnh nền. Buồng này chưa có thứ mà lượt đó cần, hoặc app cũ hơn, thì báo nhân viên.

**Máy chủ không nghe máy.** Buồng vẫn chụp bình thường và giữ bản của mình, có lại kết nối thì gửi bù. Trong lúc đó buồng hư thì chỉ còn cách "Mở lại mã vé" như bây giờ.

**Khi nào làm.** Trước khi buồng thứ hai chạy. Cần hai máy thật để đo coi gửi và tải mất mấy giây.

## 8. Các con số

| Con số | Bây giờ | Nằm ở đâu |
|---|---|---|
| Đơn không ai trả thì coi như hủy | 12 tiếng | `Sender.longestOrder` |
| Đồng hồ đứng yên lúc chụp mấy tấm mua thêm | tối đa 2 phút | `StepClock` |
| Giá và số tấm | 1 tấm 15.000đ, 3 tấm 20.000đ | `shared-contracts/data/addons.json` |

## 9. Câu hỏi chờ PO

1. Khách không trả tiền thì mấy tấm chụp thêm có cho vô ảnh số không? Bây giờ là không.
2. Khách bỏ phần chụp lại mà vẫn muốn in thêm: có cần cho nhân viên bỏ riêng từng món không? Bây giờ phải hủy nguyên đơn.
3. Mục 7: gửi về máy chủ sau mỗi tấm ảnh có đúng ý không?
