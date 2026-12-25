# Các bước làm: Cài cả tiệm lên một máy

Tệp này ghi các bước làm phần cài đặt, cập nhật và sao lưu cho máy Mac mini của tiệm đầu tiên. Claude viết code ngày 25/12 nên các ô dưới đây đã đánh dấu; để lại cho người làm tiếp biết đã làm gì, theo thứ tự nào, kiểm bằng cách nào.

- Kế hoạch (làm gì, vì sao): [`15-cai-tiem-len-mot-may.md`](15-cai-tiem-len-mot-may.md). Hai tệp nói khác nhau thì theo kế hoạch.
- Bản tiếng Anh: [`15-cai-tiem-len-mot-may-implement.en.md`](15-cai-tiem-len-mot-may-implement.en.md) và [`15-cai-tiem-len-mot-may.en.md`](15-cai-tiem-len-mot-may.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.
- Các lệnh, cài đặt, việc chủ tiệm tự làm: `infrastructure/shop-mac/README.md`.

---

## Luật cho agent sửa tiếp

1. Không in khóa, mật khẩu hay link có khóa ra màn hình, nhật ký hoặc câu báo lỗi. Chỉ nói tên tệp chứa nó. Bài kiểm lục lại mọi chữ đã in ra để tìm.
2. Không bao giờ ghi đè khóa đã có, và không xóa database. Cái cũ thì đổi tên để qua một bên.
3. Các lệnh chỉ đọc FileVault, tự đăng nhập, nguồn điện, tường lửa. Muốn đổi thì in câu lệnh cho chủ tiệm tự chạy.
4. Chương trình giả (ngân hàng, cloud, máy in, buồng) không được vào bản cài.
5. Thêm một dịch vụ thì thêm vào `SERVICES` trong `src/launchd.ts`, `run.sh`, `renderConfig`, tên tiếng Việt trong `src/check.ts`, và cho nó nghe ở `127.0.0.1`.
6. Thêm một chỗ chứa dữ liệu không làm lại được thì phải thêm vào việc sao lưu, khôi phục và bài kiểm trong cùng commit.
7. Migration chỉ thêm, chưa xóa, để bản trước vẫn chạy được trên database mới. `./shop rollback` dựa vào điều này.
8. Đừng đổi `backup-runner/main.go` nếu không thật cần. Tệp đó đổi thì chủ tiệm phải cấp Full Disk Access lại.

## Giai đoạn 1. Bản cài

- [x] `build-release.sh`: hai trang, bốn dịch vụ, app buồng, các lệnh, gói thành một tệp. `api-gateway/scripts/build-dist.sh` nhận số bản qua `VERSION`.
- [x] `backup-runner`: chương trình nhỏ để macOS cấp quyền.

## Giai đoạn 2. Cài đặt và khóa

- [x] `src/settings.ts`: đọc `shop.json`, báo đúng tên mục bị sai, làm ra cài đặt cho từng dịch vụ và cho PostgreSQL.
- [x] `src/secrets.ts`: tự làm mật khẩu và khóa thiết bị, tệp `payment.env`, `media.env` có hướng dẫn, link các trang.

## Giai đoạn 3. Bật, tắt, lên bản

- [x] `launchd/*.plist`, `run.sh`, `src/launchd.ts`: đợi database, tắt database đàng hoàng, dọn tệp sót lại sau khi cúp điện.
- [x] `src/postgres.ts`: thư mục database riêng, một vai trò cho các dịch vụ.
- [x] `src/install.ts`: cài, lên bản, quay về, trả lại như cũ khi hỏng, dọn bản quá cũ.
- [x] `src/check.ts`: coi tình trạng.

## Giai đoạn 4. Sao lưu và khôi phục

- [x] `src/backup.ts`: khi nào tới lúc, đọc ngược bản chép, giữ và bỏ, không đè lên khi database bỗng dưng trống, dọn nhật ký.
- [x] `src/photos.ts`: chỉ chép ảnh mới, ảnh rời đi theo tuổi của nó.
- [x] `src/restore.ts`: khôi phục bên cạnh rồi mới đổi, và lấy cài đặt cho máy mới.

## Giai đoạn 5. Bài kiểm

- [x] `test/*.test.ts`: các luật, và một vòng sao lưu rồi khôi phục với PostgreSQL thật.
- [x] `test/whole-shop.ts`: hết đời một tiệm. `test/fake-launchctl` để chạy được trên Linux.
- [x] `test/app-from-launchd.ts`: app buồng được launchd mở.
- [x] Việc `shop-mac-scripts` và `shop-mac`, và một bước trong `booth-app`, ở `.github/workflows/checks.yml`.

## Cách kiểm

```bash
export TEST_DATABASE_URL=postgres://...
cd infrastructure/shop-mac && npm ci && npm run check
for v in a b; do VERSION=$v ./build-release.sh --without-app /tmp/releases; done
node test/whole-shop.ts /tmp/releases/cumulus-shop-a.tar.gz /tmp/releases/cumulus-shop-b.tar.gz
```

Dòng cuối chạy bằng tài khoản thường, và không chạy trên máy đang có tiệm thật.

## Còn lại trước khi mở tiệm

- [ ] PO trả lời các câu hỏi ở mục 16 của kế hoạch, trước hết là FileVault và số ngày giữ ảnh.
- [ ] Làm ra bản cài có app buồng, ký bằng team Apple của PO. Trên GitHub mới build với chữ ký tạm.
- [ ] Cài lên máy Mac mini thật theo README, rồi đi hết danh sách ở mục 15 của kế hoạch.
- [ ] Khôi phục thử lên một máy Mac khác từ ổ rời thật.
- [ ] App buồng tự xóa ảnh quá hạn (kế hoạch 08).
- [ ] Bảng nhân viên hiện lần sao lưu cuối, đọc từ `state/backup.json`.
- [ ] Trước 30/10/2027: dời cả repo khỏi Node 22.
