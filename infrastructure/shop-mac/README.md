Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

# Cả tiệm trên một máy Mac

Các lệnh ở đây cài mọi thứ của tiệm lên một máy Mac mini, để bật máy lên là tiệm chạy, và mỗi ngày có một bản sao lưu. Kế hoạch và lý do: [`docs/plans/15-cai-tiem-len-mot-may.md`](../../docs/plans/15-cai-tiem-len-mot-may.md).

Đã chạy qua hết bài kiểm trên máy Linux và trên máy Mac của GitHub. **Chưa chạy lần nào trên máy Mac mini của tiệm**, với máy in, camera và ổ cứng rời thật.

## Ngày đầu tiên

Làm theo thứ tự, bằng đúng tài khoản macOS sẽ dùng mỗi ngày, ngồi ngay trước máy (vào từ xa bằng ssh thì chưa đủ).

1. **Cài chương trình nền.** Cài Homebrew theo hướng dẫn ở [brew.sh](https://brew.sh), rồi mở Terminal chạy:

   ```bash
   brew install postgresql@16 node@22 ffmpeg
   ```

   Đừng chạy `brew services start postgresql@16`: tiệm tự bật database của mình.
2. **Đặt tên ổ cứng rời** là `CumulusBackup`, trong Disk Utility, định dạng "APFS (Encrypted)". Lúc cắm vào lần đầu, gõ mật khẩu và chọn nhớ mật khẩu trong keychain.
3. **Giải nén bản cài** `cumulus-shop-<bản>.tar.gz`, vào thư mục đó bằng Terminal, chạy `./shop install`. Lần đầu nó tạo tệp cài đặt `~/cumulus-shop/shop.json` với số liệu mẫu và bật tiệm lên luôn.
4. **Sửa `shop.json`**: tên tiệm, tài khoản ngân hàng, máy in, giờ đóng cửa. Sửa xong chạy lại `./shop install`.
5. **Thêm máy in** vào macOS, đặt tên hàng đợi đúng như trong `shop.json` (bản mẫu là `L8050_1`), rồi chạy `lpadmin -p L8050_1 -o printer-error-policy=abort-job`.
6. **Cho phép những thứ macOS hỏi.** Chỉ chủ máy bấm được:
   - Camera cho app buồng, lần đầu app mở.
   - "Terminal muốn truy cập dữ liệu của app khác": bấm cho phép. Lệnh cài cần ghi cài đặt vào chỗ của app buồng.
   - Tường lửa hỏi `cumulus-gateway` có được nhận kết nối không: bấm cho phép, không thì iPad cửa không vào được.
   - System Settings, Privacy & Security, Full Disk Access: thêm `~/cumulus-shop/bin/cumulus-backup`. Thiếu bước này thì bản sao lưu không có ảnh của app buồng, và `./shop check` sẽ báo lỗi.
7. **Chỉnh nguồn điện**: `sudo pmset -a sleep 0`, `sudo pmset -a autorestart 1`. Tắt tự cập nhật macOS trong System Settings, General, Software Update.
8. **Chọn giữa FileVault và tự đăng nhập**, coi mục 11 của kế hoạch.
9. **Làm link cho các máy khác**: `~/cumulus-shop/shop link pos-ipad "iPad cửa"`. Link của bảng nhân viên đã làm sẵn. Mỗi link nằm trong một tệp ở `~/cumulus-shop/secrets`, ai có link là vào được.
10. **Chạy `~/cumulus-shop/shop check`** và làm theo những dòng `NHẮC` và `LỖI`. Rồi khởi động lại máy một lần để coi mọi thứ có tự chạy không.

Khóa ngân hàng và khóa cloud để trống lúc đầu cũng được: tiệm chỉ thu tiền mặt, ảnh số nằm chờ trong máy. Khi có khóa thì điền vào `~/cumulus-shop/secrets/payment.env` và `media.env` (trong tệp có hướng dẫn), rồi chạy lại `./shop install`. Khóa sai làm một dịch vụ không chạy được thì tiệm tự trở về khóa cũ.

## Các lệnh

Sau khi cài, lệnh nằm ở `~/cumulus-shop/shop`.

| Lệnh | Làm gì |
|---|---|
| `./shop install` | Chạy trong thư mục bản cài mới: cài lần đầu hoặc lên bản mới. Chạy trong `~/cumulus-shop`: áp dụng thay đổi trong `shop.json` và các khóa. Không có gì đổi thì không làm gì |
| `./shop rollback` | Quay về bản trước. Dữ liệu giữ nguyên |
| `./shop check` | Coi tình trạng. Có dòng `LỖI` thì lệnh kết thúc với mã 1 |
| `./shop backup` | Sao lưu ngay |
| `./shop restore` | Coi danh sách bản sao lưu |
| `./shop restore latest` | Lấy lại dữ liệu từ bản mới nhất, hoặc ghi tên một bản trong danh sách. Database đang có được cất qua một bên, không xóa |
| `./shop install --from <thư mục>` | Cài lên máy Mac mới, lấy cài đặt và khóa từ một bản sao lưu. Xong thì chạy `./shop restore latest` |
| `./shop stop`, `./shop start` | Tắt, bật mọi thứ |
| `./shop link <loại> <tên>` | Làm link cho một máy mới, loại là `pos-ipad` hoặc `staff-pc` |

## Cài đặt trong `shop.json`

Không có khóa nào trong tệp này. Gõ sai tên một mục thì lệnh cài dừng và nói tên mục đó.

| Mục | Để làm gì |
|---|---|
| `shop` | Mã tiệm, tên tiệm, chữ đầu của mã đơn |
| `booth.number` | Số của buồng trên máy này |
| `booth.downloadPage` | Đầu địa chỉ trong mã QR trên tờ in, bắt đầu bằng `https://`. Để `null` thì không in mã QR |
| `backup.disk` | Tên ổ cứng rời, đúng như Finder hiện |
| `backup.time` | Giờ đóng cửa. Qua giờ này thì sao lưu |
| `backup.keepDays` | Giữ các bản sao lưu database bao nhiêu ngày. Ba bản mới nhất thì luôn giữ |
| `backup.keepPhotoDays` | Ảnh của khách nằm trong bản sao lưu bao nhiêu ngày, tính từ lúc chụp |
| `payment`, `media`, `print` | Chuyển thẳng cho từng dịch vụ, coi README của dịch vụ đó. Những mục máy tự điền (`boothDevices`, `backup`, `listen`...) thì không ghi ở đây |
| `postgresPort` | Chỉ thêm khi máy đã có một PostgreSQL khác giữ cổng 5432 |

## Cái gì nằm ở đâu

| Chỗ | Là gì |
|---|---|
| `~/cumulus-shop/shop.json` | cài đặt của tiệm |
| `~/cumulus-shop/secrets/` | mật khẩu database, khóa ngân hàng, khóa cloud, khóa các máy, các link |
| `~/cumulus-shop/releases/<bản>/` | chương trình, mỗi bản một thư mục; `current` chỉ vào bản đang chạy |
| `~/cumulus-shop/data/` | database, tệp của phần đưa ảnh lên cloud, hình đang chờ in |
| `~/cumulus-shop/logs/` | nhật ký, mỗi dịch vụ một tệp, đầy 20 MB thì cất qua tệp `.old` |
| `~/cumulus-shop/state/backup.json` | lần sao lưu cuối, lần cuối ra ổ rời, lỗi nếu có |
| `~/Library/LaunchAgents/com.theCumulusBrand.shop.*.plist` | những gì macOS tự bật sau khi đăng nhập |
| `/Volumes/CumulusBackup/cumulus-<mã tiệm>/` | bản sao lưu: `nights/` là database, cài đặt và khóa của từng lần, `photos/` là ảnh |

Ảnh và cài đặt của app buồng nằm trong chỗ riêng macOS dành cho app: `~/Library/Containers/com.theCumulusBrand.CumulusCorner`.

## Làm ra một bản cài

Trên máy Mac có mã nguồn, cần Go 1.27, Node 22 và Xcode:

```bash
TEAM=<mã team Apple> ./infrastructure/shop-mac/build-release.sh ~/Desktop
```

`TEAM` là để app buồng luôn có cùng một chữ ký. Bỏ trống thì vẫn ra bản cài, nhưng mỗi lần lên bản mới macOS lại hỏi quyền camera. Chép tệp qua máy của tiệm bằng ổ USB. Tệp đi qua trình duyệt hay AirDrop thì macOS không cho chạy, và lệnh cài sẽ nói phải làm gì.

## Bài kiểm

```bash
cd infrastructure/shop-mac && npm ci
export TEST_DATABASE_URL=postgres://...   # một PostgreSQL 16 thật, vai trò được tạo database
npm run check
```

- `npm run check` chạy được trên Linux: các luật (khi nào phải sao lưu, giữ gì, bỏ gì), và một vòng sao lưu, mất hết, lấy lại, với đúng các bảng của tiệm. Chạy bằng tài khoản thường; tài khoản root thì bỏ qua một bài.
- `node test/whole-shop.ts <bản 1>.tar.gz <bản 2>.tar.gz` đi hết đời một tiệm trong một thư mục tạm: cài, giết từng dịch vụ, cài lại, lên bản, quay về, sao lưu, xóa database, lấy lại. Trên Mac nó dùng launchd thật và một ổ đĩa ảo. Trên Linux `test/fake-launchctl` đóng vai launchd.
- `node test/app-from-launchd.ts <...>/CumulusCorner.app` chỉ chạy trên Mac: launchd mở app buồng, đủ hai cửa sổ, bị giết thì mở lại.

GitHub chạy cả ba, trong các việc `shop-mac-scripts`, `shop-mac` và `booth-app`. Đừng chạy hai bài sau trên máy đang chạy tiệm thật: chúng dùng cùng tên việc trong launchd.
