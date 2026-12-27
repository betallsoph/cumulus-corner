# Kế hoạch: Giữ lượt chụp cho khách ra quầy rồi vô lại

Tệp này là kế hoạch cho việc cất một lượt chụp đang dở để khách ra quầy trả tiền chụp lại, rồi vô buồng làm tiếp. Các bước làm nằm ở tệp đi kèm: [`18-giu-luot-chup-implement.md`](18-giu-luot-chup-implement.md).

Bản tiếng Anh: [`18-giu-luot-chup.en.md`](18-giu-luot-chup.en.md) và [`18-giu-luot-chup-implement.en.md`](18-giu-luot-chup-implement.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc của mọi quyết định: `docs/cumulus-plan-context-global.docx`, mục 7.4; hợp đồng [`shared-contracts/api/booth.md`](../../shared-contracts/api/booth.md); app buồng ở [kế hoạch 08](08-app-buong-chup.md).
- Tình trạng: mục 3 tới mục 6 (một buồng) được làm từ ngày 27/12. Mục 7 (hai buồng) mới là **bản thiết kế chờ PO coi**, chưa làm.

**Cách đọc tệp này**

- **Đã chốt**: PO đã quyết, có ghi trong docx. Agent không được đổi.
- **Đề xuất**: Claude đề nghị, PO chưa chốt. Mọi con số nằm ở một chỗ để dễ đổi.
- Chỗ nào tệp này không nói tới thì agent không tự nghĩ ra tính năng mới. Ghi lại thành câu hỏi trong báo cáo.

---

## 1. Vì sao cần

Khách chụp lại phải trả thêm tiền, mà tiền thì thu ở quầy. Đứng đợi trong buồng lúc trả tiền là giữ buồng của khách sau. Nên khách đi ra, buồng đón khách khác, và lượt chụp dở phải nằm yên một chỗ cho tới khi khách quay lại.

## 2. Những gì đã chốt

- **Đã chốt** (PO, 27/12): khách muốn chụp lại thì ra ngoài trả tiền, xong vô buồng lại đúng bước đó.
- **Đã chốt** (PO, 27/12): kẹt khách khác thì đợi khách đó xong rồi vô.
- **Đã chốt** (PO, 27/12): món mua thêm chọn và coi giá trong buồng, trả tiền ở quầy, nhân viên bấm xác nhận thì mới in thêm hay mở ảnh số.
- **Đã chốt** (PO, 25/12): chụp lại 1 tấm 15.000đ hoặc 3 tấm 20.000đ, mỗi lượt một lần, trước khi in.
- **Hướng PO nêu** (27/12): sau này có hai buồng thì tiếp tục ở buồng nào cũng được, và cần một hệ thống giữ trạng thái cho khách chụp lại. Cách làm nằm ở mục 7, chờ PO coi.

## 3. Khách đi như thế nào (một buồng)

1. Ở bước chọn ảnh, khách bấm "Chụp lại", chọn 1 hay 3 tấm, coi giá, bấm "Xác nhận".
2. Đơn hiện trên bảng nhân viên. Buồng cất lượt chụp, báo khách ra quầy trả tiền rồi quay lại nhập **mã vé cũ**. Câu này hiện tối đa 30 giây, hoặc tới khi có người bấm.
3. Buồng về màn nhập mã vé, khách khác vô được liền.
4. Khách trả tiền mặt hoặc quét mã ở quầy.
5. Buồng trống thì khách vô, nhập mã vé cũ. App mở lại đúng lượt đó và qua thẳng bước chụp, đúng số tấm đã mua. Khung, cảnh nền, da mịn, nhân vật, ảnh đã chụp và ảnh đã chọn còn nguyên.
6. Chụp đủ thì app về bước chọn ảnh, khách chọn trong cả tấm cũ lẫn tấm mới rồi in như thường.

Đồng hồ chọn ảnh đứng yên suốt lúc khách ở ngoài.

## 4. Mấy tình huống khó

Các dòng dưới đây là **đề xuất**.

| Tình huống | Làm gì |
|---|---|
| Chưa trả tiền mà nhập mã | Buồng nhắc ra quầy trả tiền trước. Không tính là nhập sai mã |
| Đổi ý, không chụp lại nữa | Nhân viên bấm hủy đơn. Khách nhập mã vé cũ thì về bước chọn ảnh, chọn rồi in, không mất gì |
| Khách không quay lại | Sau 45 phút, buồng tự xếp ảnh cho đủ tờ rồi in, khỏi mất tờ khách đã mua. Trong buồng đang có khách khác thì cũng không ai thấy. 45 phút là bằng hạn của mã vé |
| Đã trả tiền chụp lại mà quá 45 phút mới vô | Buồng nhờ gọi nhân viên. Tờ ảnh đã in rồi nên tính như câu hỏi "tiền chụp lại về trễ" trong kế hoạch 08: trả lại tiền hay đổi món khác, PO chưa chốt |
| Khách quay lại với khách mới, ai vô trước | Khách quay lại vô trước. Nhân viên mời, máy không xếp hàng giùm |
| Buồng tắt ngang lúc khách ở ngoài | Lượt đã cất là một tệp nằm cạnh ảnh, bật lên vẫn còn |
| Buồng hư hẳn lúc khách ở ngoài | Nhân viên bấm "Mở lại mã vé" như cũ, khách chụp lại từ đầu ở buồng khác |
| Rớt mạng lúc bấm "Xác nhận" | Chưa đặt được đơn thì khách vẫn ở bước chọn ảnh, bấm lại |
| Tiệm có hai buồng mà nhập nhầm buồng | Buồng nhắc vô buồng lúc nãy, cho tới khi mục 7 được làm |

## 5. Phần máy chủ

- Phiên chụp giữ mã vé tới hết ngày, và biết khách đang ở ngoài từ lúc nào. Đặt đơn chụp lại là bắt đầu tính ở ngoài.
- Buồng gửi mã lên đường `POST /tickets/redeem` như mọi khi. Mã của phiên đang ở ngoài thì máy chủ trả lại đúng phiên cũ, kèm `resume.reshootShots` là số tấm đã trả tiền, hay 0 nếu đơn bị hủy.
- Chưa trả tiền thì 409 `reshoot_not_paid`. Nhầm buồng thì 409 `other_booth`. Hai câu này không tính là nhập sai.
- Quay lại rồi thì mã hết dùng, trừ 2 phút gửi lại khi rớt mạng, y như mã mới.
- Mã đang giữ thì không phát cho vé khác, để không ai mở nhầm lượt của người ta.
- Mở lại mã vé cho buồng khác thì phiên cũ hết, mã cũ hết theo.

## 6. Phần app buồng

- Lượt được cất thành tệp `away.json` trong thư mục ảnh của lượt đó. Viết xong tệp này thì màn mới về đầu.
- Khách quay lại thì app đọc ảnh từ ổ cứng và đi tiếp bằng đúng đường của lượt bị tắt ngang. Lượt đang chạy ghi xuống đĩa rồi thì tệp `away.json` mới bị xóa.
- Trong buồng không còn đứng đợi tiền nữa, nên bỏ phần hỏi thăm đơn chụp lại và phần đồng hồ đứng yên lúc chờ tiền.
- Tờ in của lượt không ai quay lại được ghép ngầm, không hiện lên màn nào.

## 7. Hai buồng: tiếp tục ở buồng nào cũng được (chờ PO coi)

Toàn bộ mục này là **đề xuất**.

**Ý chính.** Lượt chụp nằm ở máy chủ của tiệm, buồng chỉ mượn về làm. Khách ra ngoài thì buồng gửi lượt đó về máy chủ. Khách nhập mã ở buồng nào thì buồng đó tải về và đi tiếp.

**Cất những gì.** Một tệp nhỏ ghi các lựa chọn (khung, cảnh, ảnh đã chọn, đồng hồ), ảnh gốc, ảnh đã ghép cảnh, và các hình nhỏ của đoạn phim nhanh. Dịch vụ giữ ảnh trong tiệm nhận những thứ này, vì nó đã biết nhận ảnh rồi. Dịch vụ thanh toán chỉ giữ một dòng: phiên này đang nằm ở đâu, buồng nào đang mượn.

**Mỗi lúc chỉ một buồng được làm.** Buồng nào nhập mã trước thì được mượn. Buồng cũ thấy vậy thì bỏ bản của nó.

**Hai buồng phải giống nhau.** Cùng bản app, cùng khung và cảnh nền. Buồng này chưa có thứ mà lượt đó cần, hoặc app cũ hơn, thì mời khách vô buồng lúc nãy.

**Máy chủ không nghe máy.** Lượt vẫn còn ở buồng cũ, khách vô lại buồng đó như mục 3. Nghĩa là cách một buồng không bỏ đi, mà thành đường dự phòng.

**Làm theo hai nấc.**

1. Gửi về máy chủ khi khách ra ngoài trả tiền. Đủ cho chuyện chụp lại.
2. Gửi về sau mỗi tấm ảnh. Lúc đó buồng hư giữa chừng thì khách qua buồng kia làm tiếp, khỏi chụp lại từ đầu như nút "Mở lại mã vé" bây giờ.

**Khi nào làm.** Tiệm mở với một buồng thì mục 3 là đủ. Làm mục này trước khi buồng thứ hai chạy, và cần hai máy thật để đo coi tải ảnh qua lại mất mấy giây.

## 8. Các con số

| Con số | Bây giờ | Nằm ở đâu |
|---|---|---|
| Câu mời ra quầy | tối đa 30 giây | `AwayNotice.seconds` |
| Đợi khách quay lại | 45 phút | `AwayVisit.longest` |
| Gửi lại mã sau khi quay lại | 2 phút | `times.redeemResendSeconds` của dịch vụ thanh toán |

## 9. Câu hỏi chờ PO

1. Khách không quay lại thì đợi 45 phút rồi tự in, hay lâu hơn?
2. Khách quay lại có được vô trước khách mới không?
3. Mục 7: hướng này có đúng ý không, và làm nấc 1 thôi hay cả hai nấc?
