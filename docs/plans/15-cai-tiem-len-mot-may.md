# Kế hoạch: Cài cả tiệm lên một máy

Tệp này là kế hoạch để một máy Mac mini M4 chạy hết mọi thứ của tiệm đầu tiên: bật máy lên là tiệm chạy, và mỗi ngày có một bản sao lưu. Các bước làm nằm ở [`15-cai-tiem-len-mot-may-implement.md`](15-cai-tiem-len-mot-may-implement.md). Các lệnh cho chủ tiệm nằm ở `infrastructure/shop-mac/README.md`.

Bản tiếng Anh: [`15-cai-tiem-len-mot-may.en.md`](15-cai-tiem-len-mot-may.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

- Gốc: `docs/cumulus-plan-context-global.docx`, mục 17 (tiệm nhỏ một buồng, một máy) và dòng "Cài cả tiệm lên một máy" ở mục 18.
- Tình trạng: viết ngày 25/12. Đi hết đời một tiệm trên máy Linux và trên máy Mac của GitHub, với launchd thật. **Chưa chạy lần nào trên máy Mac mini của tiệm.** Mục 15 là danh sách phải kiểm lại ở đó.

**Cách đọc tệp này**

- **Đã chốt**: PO đã chốt. Agent không được đổi.
- **Đề xuất**: Claude gợi ý, PO chưa chốt. Các con số nằm trong cài đặt để đổi một chỗ.

---

## 1. Phần này làm gì

1. Một lệnh cài mọi thứ. Chạy lại lệnh đó thì không có gì đổi.
2. Mở máy và đăng nhập xong là database, bốn dịch vụ và app buồng tự chạy. Cái nào chết thì tự bật lại.
3. Hết ngày thì tự sao lưu ra ổ cứng rời. Hôm nào lỡ thì sáng hôm sau, mở máy lên là làm bù.
4. Lên bản mới bằng một lệnh. Bản mới không chạy được thì tiệm tự ở lại bản cũ.
5. Một lệnh lấy lại dữ liệu từ bản sao lưu, và một lệnh coi tình trạng cả tiệm.

## 2. Những gì đã chốt

- **Đã chốt** (PO): tiệm đầu có một buồng và một máy Mac, chạy cả app buồng lẫn các dịch vụ.
- **Đã chốt** (PO, 25/12): sao lưu ảnh mỗi tối ra ổ cứng rời, vì chỉ có một máy.
- **Đã chốt** (PO, 23/12): tin báo của ngân hàng về cloud trước rồi mới xuống tiệm, tiệm không mở cổng nào ra internet.
- **Đã chốt**: hàng đợi in nằm trong PostgreSQL, không có Redis.
- **Đã chốt**: PostgreSQL 16, Go và Node.js, như các dịch vụ đã viết.

## 3. Chưa làm trong phần này, và vì sao

| Chưa làm | Vì sao |
|---|---|
| Cài trên máy thật của tiệm | Chưa có máy ở đây. Mục 15 là danh sách cho ngày đó |
| Báo trên bảng nhân viên khi sao lưu bị lỗi | Bảng nhân viên chưa có chỗ cho việc này. Kết quả đã nằm sẵn trong `state/backup.json`, bây giờ coi bằng `./shop check` |
| App buồng tự xóa ảnh quá hạn | Là việc của app, còn mở ở kế hoạch 08. Lệnh coi tình trạng đếm ảnh quá hạn và nhắc |
| Sao lưu lên cloud | Ảnh khách ra nước ngoài thêm một chỗ nữa là chuyện phải hỏi luật (docx 10.2). Ổ cứng rời là đủ cho lúc đầu |
| Nhận tin báo ngân hàng từ cloud | Cổng trên cloud chưa có (kế hoạch 11). Trong lúc đó dịch vụ thanh toán tự hỏi payOS và SePay mỗi 30 giây |
| Hai máy trở lên | Tiệm đầu chỉ có một. Tới lúc có máy chủ riêng thì theo mục 4.4 của docx |

## 4. Chạy bằng gì

**Vì sao không dùng Docker ở đây.** Docx (3.6, 4.4) tính Docker cho máy chủ lớn sau này, lúc đó mỗi buồng có máy riêng. Máy đầu tiên thì khác: Docker trên Mac là một máy ảo Linux, giữ riêng một phần bộ nhớ mà app buồng đang cần, và không với tới máy in cắm USB. Các dịch vụ không đổi gì cho việc này, nên sau này bỏ vào Docker vẫn được.

| Chọn | Vì sao |
|---|---|
| **launchd**, thứ macOS xài để bật chương trình | Có sẵn, tự bật lại khi chương trình chết, không phải cài gì thêm |
| **LaunchAgent** (chạy sau khi đăng nhập), không phải LaunchDaemon (chạy từ lúc mở máy) | App buồng cần màn hình nên đằng nào cũng phải có người đăng nhập, và chưa đăng nhập thì tiệm chưa làm gì được. Đổi lại: không cần quyền quản trị để cài, mọi tệp thuộc về một tài khoản, và chương trình của tiệm không bao giờ chạy bằng quyền root |
| **PostgreSQL 16 và Node 22 của Homebrew** | Coi bảng dưới |
| Chương trình của mình | nằm trọn trong bản cài, không lấy gì từ mạng lúc cài |

PostgreSQL lấy ở đâu, đọc ngày 25/12/2026:

| Nguồn | Nhận xét |
|---|---|
| **Homebrew, `postgresql@16`** (chọn) | Có bản 16.16 làm sẵn cho macOS 27, một lệnh là xong, cập nhật bản vá cũng một lệnh. Nằm riêng, không tự bật. Homebrew sẽ đánh dấu bản này là cũ từ 09/11/2028, cùng lúc PostgreSQL 16 hết được vá, và gỡ hẳn một năm sau đó |
| Bộ cài của EDB | Trang của PostgreSQL chỉ ghi bản 16 cho macOS 11 và 12 |
| Postgres.app | Là một app có cửa sổ và tự lo việc bật database, đụng với launchd |

- Tiệm có thư mục database riêng và tự bật database. Đừng chạy `brew services start postgresql@16`.
- `brew upgrade` chỉ chạy khi tiệm đóng cửa. Chạy xong thì `./shop stop`, `./shop start`, `./shop check`.
- **Node 22** được Homebrew giữ tới 30/10/2027. Trước ngày đó phải dời qua bản mới hơn, cho cả repo chứ không riêng chỗ này.
- `ffmpeg` không bắt buộc. Thiếu thì video trên trang tải ảnh không có hình xem trước.

## 5. Cái gì nằm ở đâu, của ai

Tất cả nằm trong một thư mục, `~/cumulus-shop`, chỉ tài khoản chạy tiệm mở được.

| Chỗ | Là gì | Ai ghi | Mất thì sao |
|---|---|---|---|
| `shop.json` | những gì mỗi tiệm mỗi khác: tên, tài khoản nhận tiền, máy in, giờ đóng cửa | chủ tiệm | có trong bản sao lưu |
| `secrets/` | mật khẩu database, khóa ngân hàng, khóa cloud, khóa các máy, link các trang | lệnh cài; chủ tiệm điền khóa ngân hàng và cloud | có trong bản sao lưu |
| `releases/<bản>/` | chương trình của một bản. Trong bản đang chạy có thêm `config/`, do lệnh cài làm ra từ `shop.json` | lệnh cài | cài lại |
| `current` | link tới bản đang chạy | lệnh cài | cài lại |
| `bin/cumulus-backup` | chương trình nhỏ gọi việc sao lưu, để macOS cấp quyền cho nó | lệnh cài, một lần duy nhất | cài lại, rồi cấp quyền lại |
| `data/postgres` | database | PostgreSQL | **lấy lại từ bản sao lưu** |
| `data/media` | ảnh các buồng đã gửi, đang chờ hoặc đã lên cloud | dịch vụ đưa ảnh lên cloud | **lấy lại từ bản sao lưu** |
| `data/print-pictures` | hình đang chờ in, 48 giờ | dịch vụ in | tờ chưa in chuyển qua cho nhân viên, không bao giờ tự in lại |
| `data/shift-dumps` | bản chép database sau mỗi lần đóng ca | dịch vụ thanh toán | không sao |
| `logs/`, `run/`, `state/` | nhật ký, đường nối nội bộ, lần sao lưu cuối | các chương trình | không sao |
| `backup/` | bản sao lưu những lúc không có ổ rời | việc sao lưu | |

Ngoài thư mục đó chỉ có hai chỗ: `~/Library/LaunchAgents` (bảy tệp nhỏ nói cho macOS biết bật gì) và `~/Library/Containers/com.theCumulusBrand.CumulusCorner` (ảnh và cài đặt của app buồng, macOS bắt app phải để ở đó).

**Khóa.** Lệnh cài tự làm mật khẩu database và khóa của buồng, dài và ngẫu nhiên, ghi vào tệp chỉ tài khoản đó đọc được. Nó không in khóa nào ra màn hình, không ghi vào nhật ký, và không bao giờ ghi đè khóa đã có. Link mở bảng nhân viên cũng là một loại khóa, nên lệnh chỉ nói tên tệp chứa link.

## 6. Thứ tự bật, và khi có phần bật trước database

launchd bật mọi thứ gần như cùng lúc và không có cách nào dặn "đợi cái kia xong đã". Apple khuyên chương trình tự đợi thứ mình cần. Ở đây làm đúng vậy:

1. Mọi dịch vụ được bật qua một tệp nhỏ, `run.sh`. Tệp này hỏi database mỗi giây một lần, có trả lời mới bật dịch vụ thật.
2. Cổng vào (gateway) không cần database nên lên ngay. Dịch vụ nào chưa lên thì trang hiện là đang chờ.
3. App buồng tự hỏi lại các dịch vụ cho tới khi có trả lời.

Nhờ vậy không có thứ tự nào là sai. Database có tắt giữa giờ thì các dịch vụ tự nối lại, hoặc launchd bật chúng lại.

## 7. Chết giữa chừng và cúp điện

- **Một dịch vụ chết**: launchd bật lại ngay. Dịch vụ cứ bật lên là chết thì launchd giãn ra 10 giây một lần, không làm máy nóng.
- **App buồng hỏng**: tự mở lại. Nhân viên tự tắt app thì nó nằm yên, để còn làm việc khác trên máy.
- **Tắt máy bình thường**: macOS báo trước, database ghi hết xuống đĩa rồi dừng.
- **Cúp điện**: database được dặn ghi thẳng xuống ổ đĩa (`fsync_writethrough`), vì trên macOS cách ghi thông thường có thể để mấy lần ghi cuối nằm trong bộ nhớ của ổ, cúp điện là mất. Đơn đã báo "đã thu" thì còn. Tờ đang in dở thì để nhân viên quyết, theo kế hoạch 13.
- **Sau khi cúp điện** đôi khi còn sót một tệp nói rằng database đang chạy. Số trong tệp có thể đã thuộc về chương trình khác, và database sẽ không chịu lên. `run.sh` kiểm lại: số đó không phải của PostgreSQL thì bỏ tệp đi.
- **Có điện lại**: máy tự mở nếu đã bật `autorestart`. Mở xong có vào thẳng tiệm hay phải gõ mật khẩu thì coi mục 11.
- Bộ lưu điện (UPS) vẫn nên có: nó cho máy thời gian để tắt đàng hoàng, và cứu lượt chụp đang diễn ra.

## 8. Lên bản mới, quay về bản cũ

Mỗi bản nằm trọn trong một thư mục có ngày trong tên. Đổi bản là đổi link `current`, một bước duy nhất, nên cúp điện đúng lúc đó cũng không ra trạng thái dở dang.

1. Giải nén bản mới, chạy `./shop install` trong đó.
2. Nó sao lưu trước. Không sao lưu được thì không đổi bản.
3. Nó tắt bản cũ, đổi link, bật bản mới, rồi đợi tới khi cổng vào trả lời đúng số bản mới và ba dịch vụ phía sau đều "up", nhiều nhất 90 giây.
4. Không được thì nó trả lại hết: link, cài đặt, khóa. Tiệm chạy tiếp bản cũ, và lệnh nói vì sao.

- `./shop rollback` làm y như vậy theo chiều ngược lại. Máy giữ bản đang chạy, bản trước đó và thêm một bản cũ nữa.
- **Quay về bản cũ thì dữ liệu không quay về.** Đơn bán từ lúc lên bản mới vẫn còn. Muốn vậy thì thay đổi trong database phải để bản cũ đọc được: chỉ thêm, chưa xóa, đúng luật "hai bước" ở docx 4.10. Agent viết migration phải giữ luật này.
- Chỉ lên bản mới lúc đóng cửa. Tiệm đứng khoảng nửa phút.
- Đổi `shop.json` hay thêm khóa ngân hàng cũng đi đúng con đường này. Khóa điền thiếu làm dịch vụ thanh toán không lên thì tiệm trở về khóa cũ.

## 9. Nhật ký

- Mỗi dịch vụ một tệp trong `logs/`. Quá 20 MB thì cất qua tệp `.old`, cái `.old` cũ bị thay. Tổng cộng không bao giờ quá khoảng 300 MB.
- Việc này làm mỗi phút cùng việc sao lưu, không cần quyền quản trị như `newsyslog` của macOS.
- Nhật ký database không ghi nội dung câu lệnh, vì trong đó có mã vé và số điện thoại.

## 10. Sao lưu và khôi phục (đề xuất chi tiết)

**Khi nào.** Mỗi phút máy tự hỏi "tới lúc chưa". Tới lúc nghĩa là một trong bốn chuyện:

- đã qua giờ đóng cửa mà hôm nay chưa sao lưu. Tối qua tắt máy sớm thì sáng nay mở lên là làm bù;
- vừa có một ca được đóng;
- ổ cứng rời vừa được cắm lại, mà bản mới nhất còn nằm trong máy;
- chưa có bản nào.

Hẹn đúng một giờ trong đêm thì không được: máy tắt lúc đó là launchd bỏ luôn lần đó, không làm bù.

**Sao lưu những gì**

| Cái gì | Cách làm | Giữ bao lâu |
|---|---|---|
| Database | chép ra tệp, rồi **đọc ngược lại** vào một database tạm và đếm từng bảng. Đọc không được thì không tính là bản sao lưu | 14 ngày, và luôn giữ ba bản mới nhất |
| `shop.json` và `secrets/` | chép nguyên | theo bản database |
| Ảnh và tờ in của app buồng | chỉ chép phần mới | **30 ngày từ lúc chụp** |
| Ảnh gốc của phần đưa lên cloud | chỉ chép phần mới. Ảnh nhỏ và tệp nén thì không, vì làm lại được | **30 ngày từ lúc chụp** |
| Hình đang chờ in, nhật ký, chương trình | không sao lưu | |

**Ảnh khách phải biến khỏi bản sao lưu.** Ảnh được chép nguyên giờ chụp, nên có nằm trong bản nào thì cũng rời đi theo tuổi của chính nó. Ở tiệm đã xóa một lượt mà ổ rời còn thì tối đó ổ rời cũng xóa theo. Lúc khôi phục, ảnh quá hạn cũng không quay lại. Con số 30 ngày lấy từ kế hoạch 08 và 14; docx (1.6) còn để ngỏ, xem mục 16.

**Ở đâu.** Trên ổ cứng rời tên `CumulusBackup`:

```
CumulusBackup/cumulus-DL01/
  nights/2026-12-26_21-30-05/   database.dump, settings/, backup.json
  photos/booth/<lượt>/          ảnh và tờ in của app buồng
  photos/media/<lượt>/          ảnh gốc của phần đưa lên cloud
```

- Không có ổ rời thì chép tạm vào `~/cumulus-shop/backup`, và `./shop check` báo `LỖI` tới khi cắm ổ vào. Một bản nằm cùng ổ với bản gốc chỉ cứu được khi lỡ tay, không cứu được khi hư máy hay mất máy.
- Ổ rời có cả khóa của tiệm và ảnh khách, nên phải có mật khẩu (APFS Encrypted). Ai cầm được ổ mà không có mật khẩu thì không đọc được gì.
- Ổ cắm suốt thì tiện, nhưng trộm hay nước vào là mất cả hai. Có hai ổ, mỗi tuần đổi một cái mang về nhà là tốt nhất. Ổ mang về thì ảnh trong đó không tự xóa khi hết hạn, chỉ xóa vào lần cắm sau, nên đừng để quên lâu.
- Dung lượng: một buồng 20 lượt một ngày, mỗi lượt 100 tới 150 MB, 30 ngày là 60 tới 90 GB, và ảnh nằm ở cả hai chỗ nên nhân đôi. **Ổ rời 1 TB** là thoải mái.
- Bản đang làm mang tên `.part`, xong hết mới có tên thật. Rút ổ giữa chừng không làm hư bản cũ.

**Khôi phục.** `./shop restore latest`:

1. Kiểm tệp có đúng như lúc chép không, nạp vào một database bên cạnh, đếm lại từng bảng. Tới đây tiệm vẫn chạy.
2. Tắt các dịch vụ, chép lại ảnh còn thiếu, đổi tên hai database cho nhau, bật lại, đợi mọi thứ trả lời.
3. Hỏng ở bước nào thì trả lại như trước. Database cũ được cất qua một bên 14 ngày, không xóa.
4. Xong thì sao lưu ngay một bản mới.

- **Máy Mac mới**: `./shop install --from <bản trên ổ rời>` rồi `./shop restore latest`. iPad cửa và bảng nhân viên vẫn dùng link cũ, miễn là máy mới mang cùng tên trên mạng.
- **Database bỗng dưng trống trơn** (thư mục bị xóa, cài lại từ đầu): việc sao lưu tự động nhận ra đây là database khác và dừng lại báo lỗi, chứ không chép cái trống lên trên.
- Mất nhiều nhất là những gì xảy ra từ lần sao lưu cuối, tức là một ca. Tiền thì đối lại được với sao kê ngân hàng.

**Phần sao lưu đã có sẵn trong dịch vụ thanh toán** (chép database sau mỗi lần đóng ca) được giữ lại có chủ ý. Nó ghi vào `data/shift-dumps`, và tệp mới xuất hiện ở đó chính là dấu hiệu "ca đã đóng" cho bản sao lưu đầy đủ. Riêng nó thì chưa đủ: nằm cùng ổ, không có ảnh, không có khóa, và chưa ai đọc ngược lại.

## 11. FileVault và tự đăng nhập

Hai cài đặt này không đi chung được: **bật FileVault thì macOS tắt tự đăng nhập**. Đây là chuyện an ninh nên chỉ chủ tiệm được đổi, các lệnh ở đây chỉ đọc và nhắc.

| | FileVault bật, gõ mật khẩu khi mở máy | FileVault tắt, tự đăng nhập |
|---|---|---|
| Mỗi sáng | gõ mật khẩu một lần, rồi mọi thứ tự chạy | bấm nút nguồn là xong |
| Cúp điện giữa giờ | phải có người biết mật khẩu ở tiệm | tự chạy lại |
| Mất máy | kẻ trộm không đọc được gì | bật máy lên là vào thẳng: ảnh khách, khóa ngân hàng, link các trang |
| Người lạ đứng ở máy | bị chặn ở màn hình đăng nhập | khởi động lại máy là vào được |

**Đề xuất: bật FileVault, và mỗi sáng gõ mật khẩu một lần.** Máy đặt ở chỗ khách ra vào, trong đó có mặt của mấy trăm người và khóa đọc tài khoản ngân hàng. Đổi lấy việc đó là mười giây mỗi sáng. Người mở ca phải biết mật khẩu, và khóa cứu hộ của FileVault phải nằm ở nhà, không nằm ở tiệm.

Nếu PO chọn tự đăng nhập thì mọi thứ vẫn chạy y như vậy. Lúc đó nên khóa máy vào bàn, và lệnh coi tình trạng sẽ nhắc mỗi lần chạy.

## 12. Cổng mạng, và tiệm chạy khi chưa có khóa

| Cổng | Dịch vụ | Ai gọi được |
|---|---|---|
| 8080 | cổng vào, phát trang bán vé và bảng nhân viên | các máy trong mạng của tiệm, phải có khóa thiết bị |
| 7001 | thanh toán | chỉ chính máy này |
| 7002 | tin báo của ngân hàng | chỉ chính máy này. Sau này cloud đưa tin xuống bằng đường tiệm tự gọi lên, nên vẫn không cần mở |
| 7003 | đưa ảnh lên cloud | chỉ chính máy này |
| 7004 | in | chỉ chính máy này |
| 5432 | database | chỉ chính máy này, có mật khẩu |

Lệnh coi tình trạng tự nhìn các cổng, thấy cổng nào ngoài 8080 mở ra mạng thì báo `LỖI`. iPad và máy nhân viên nên ở Wi-Fi riêng, đừng chung với Wi-Fi của khách.

| Thiếu | Tiệm vẫn làm gì |
|---|---|
| Khóa payOS và SePay | chỉ thu tiền mặt. Không có mã QR chuyển khoản nào giả vờ là đã trả |
| Địa chỉ cloud và khóa cloud | ảnh số nằm chờ trong máy, không bao giờ tự xóa, có khóa thì đẩy lên |
| `booth.downloadPage` | tờ in không có mã QR |
| Máy in | tờ in nằm đợi trên bảng nhân viên |

**Không có ngân hàng giả hay cloud giả nào trong bản cài.** Các chương trình giả không được bỏ vào bản cài, và dịch vụ thanh toán chạy với `NODE_ENV=production` nên có ai bật ngân hàng giả lên thì nó không chịu chạy. Bài kiểm có thử đúng chuyện này.

## 13. Các con số tạm

| Ở đâu | Khóa | Tạm lấy |
|---|---|---|
| `shop.json` | `backup.time` | 21:30 |
| | `backup.keepDays` | 14 ngày |
| | `backup.keepPhotoDays` | 30 ngày |
| | `backup.disk` | `CumulusBackup` |
| Trong code | luôn giữ | 3 bản sao lưu mới nhất |
| | sao lưu lỗi thì thử lại sau | 10 phút |
| | đợi bản mới lên | 90 giây |
| | cỡ một tệp nhật ký | 20 MB |
| | bản cũ giữ trên máy | bản trước và thêm một bản |
| | báo ổ sắp đầy | còn dưới 20 GB |

## 14. Bài kiểm

- **Trên Linux**: các luật ở mục 10, và một vòng sao lưu, mất hết, khôi phục, với PostgreSQL thật và đúng các bảng của tiệm: đếm từng bảng, so từng tệp.
- **Trên máy Mac của GitHub, với launchd thật**: cài vào một thư mục tạm; bốn dịch vụ trả lời; chỉ cổng 8080 mở ra ngoài; giết dịch vụ thanh toán và database, cả hai tự về; cài lại, không gì đổi; lên bản hai; quay về; một bản hỏng thì bản cũ ở lại; xóa database, khôi phục từ một ổ đĩa ảo, so từng dòng từng tệp.
- **App buồng** được launchd mở như ở tiệm, đủ hai cửa sổ, bị giết thì tự mở lại.

## 15. Phải kiểm lại trên máy thật

GitHub không trả lời được mấy câu này:

1. Khởi động lại máy thật: từ lúc đăng nhập tới lúc bán được vé mất bao lâu.
2. Rút điện giữa lúc đang bán, vài lần. Đơn đã thu còn không, máy có tự mở không.
3. Cấp Full Disk Access cho `cumulus-backup` rồi thì ảnh của app buồng có vào bản sao lưu không, và lên bản mới có phải cấp lại không.
4. Lên bản mới thì quyền camera còn không. Cần app được ký bằng một team Apple cố định.
5. Ổ rời có mật khẩu có tự mở sau khi đăng nhập không.
6. Bộ nhớ: 16 GB có đủ khi app buồng quay phim, ghép tờ in, và dịch vụ làm ảnh nhỏ cùng lúc không.
7. Khôi phục lên một máy Mac khác từ ổ rời thật, ít nhất một lần trước khi mở cửa.

## 16. Câu hỏi đợi PO

1. **FileVault hay tự đăng nhập?** Đề xuất: FileVault, mục 11.
2. **Giữ ảnh khách bao nhiêu ngày?** Đang lấy 30 ngày cho cả bản sao lưu. Con số này sẽ thành lời hứa với khách, nên PO phải chốt.
3. **Trong lúc chưa có cloud, ảnh số nằm chờ trong máy tới bao giờ?** Dịch vụ không bao giờ tự xóa ảnh chưa lên được cloud. Cộng với app buồng chưa tự xóa, máy đầy thêm 4 tới 6 GB mỗi ngày; ổ 256 GB thì hơn một tháng là đầy.
4. **Giờ đóng cửa là mấy giờ?** Đang lấy 21:30.
5. **Mua một hay hai ổ cứng rời, để ở đâu ban đêm?** Đề xuất: hai ổ 1 TB, một cái luôn ở nhà.
6. **Có mua UPS cho tiệm đầu không?** Docx ghi là bắt buộc cho máy chủ sau này.

## 17. Tài liệu đã đọc

Đọc ngày 25/12/2026.

| Trang | Ngày của trang | Lấy gì từ đó |
|---|---|---|
| Apple, [Creating Launch Daemons and Agents](https://developer.apple.com/library/archive/documentation/MacOSX/Conceptual/BPSystemStartup/Chapters/CreatinglaunchdJobs.html) | 13/09/2016, Apple không cập nhật nữa | agent và daemon khác nhau ra sao, chương trình tự đợi thứ mình cần |
| Apple, [Scheduling Timed Jobs](https://developer.apple.com/library/prerelease/content/documentation/MacOSX/Conceptual/BPSystemStartup/Chapters/ScheduledJobs.html) | 13/09/2016 | máy tắt đúng giờ hẹn thì lần đó bị bỏ |
| Trang man [launchd.plist](https://leancrew.com/all-this/man/man5/launchd.plist.html) và [launchctl](https://keith.github.io/xcode-man-pages/launchctl.1.html) | 30/07/2019 và 01/10/2014 | `KeepAlive`, giãn 10 giây, `bootstrap`, `bootout`; chữ `launchctl print` in ra có thể đổi bất cứ lúc nào |
| Diễn đàn Apple, [On File System Permissions](https://developer.apple.com/forums/thread/678819) | 04/11/2025 | quyền xem dữ liệu cấp cho chương trình, không cấp cho tệp lệnh |
| Apple, [Set your Mac to automatically log in](https://support.apple.com/guide/mac-help/mchlp1158/mac) | bản cho macOS 27 | bật FileVault thì mất tự đăng nhập |
| Apple Platform Security, [FileVault](https://support.apple.com/guide/security/sec4c6dc1b6e/web) | 28/01/2026 | tắt FileVault thì ổ chỉ được bảo vệ bằng số của con chip |
| Apple, [bài 125517](https://support.apple.com/125517) | 15/06/2026 | Mac mini 2024 có thêm mục "Start up when power is connected" trong Energy |
| Homebrew, [postgresql@16](https://formulae.brew.sh/formula/postgresql@16) và [node@22](https://formulae.brew.sh/formula/node@22) | đọc 25/12/2026 | số bản, ngày bị bỏ |
| PostgreSQL, [macOS packages](https://www.postgresql.org/download/macosx/), [Shutting Down the Server](https://www.postgresql.org/docs/16/server-shutdown.html), [Reliability](https://www.postgresql.org/docs/16/wal-reliability.html) | đọc 25/12/2026 | nguồn cài, cách dừng, cách ghi xuống đĩa trên macOS |
