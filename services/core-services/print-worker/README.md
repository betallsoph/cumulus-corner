Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

# Print worker

Chương trình trên Mac mini của tiệm, nhận hình đã ghép xong từ các buồng rồi đem in. Nó giữ lệnh in trong PostgreSQL, đưa cho máy in qua CUPS (hệ thống in có sẵn trong macOS), đếm giấy và báo bảng nhân viên khi có chuyện cần người. Nó trả lời đúng hợp đồng [`shared-contracts/api/print.md`](../../../shared-contracts/api/print.md).

Viết bằng Go 1.27, ra một tệp chạy duy nhất. Kế hoạch và lý do: [`docs/plans/13-in-anh.md`](../../../docs/plans/13-in-anh.md). Tới giờ mới chạy với máy in giả và CUPS thật, chưa lần nào với máy Epson L8050 thật.

## Chạy thử khi chưa có máy in

Cả tiệm trên một máy, đứng ở gốc repo (cần Go, Node và PostgreSQL hoặc Docker):

```bash
(cd web/customer-portal/pos && npm ci)
(cd web/staff-portal && npm ci)
PRINT=fake ./api-gateway/scripts/dev-up.sh
```

Lệnh này in ra sẵn câu lệnh gửi hình mẫu và câu lệnh làm kẹt giấy. Mỗi tờ in ra là một tệp PNG trong `api-gateway/dist/printed/`.

Chỉ chạy print worker và máy in giả, đứng ở thư mục này:

```bash
go run ./cmd/fake-printer -sample sample.png
go run ./cmd/fake-printer -listen 127.0.0.1:6310 -dir printed -paper 20 -seconds 12
DATABASE_URL=postgres://... go run ./cmd/print-worker -settings settings.json
```

Lúc đó địa chỉ máy in trong `settings.json` là `ipp://127.0.0.1:6310/ipp/print`.

| Muốn thử | Gọi |
|---|---|
| Kẹt giấy, mở nắp, hết mực, hàng đợi bị dừng, mất máy in, in rất chậm | `curl -X POST 'http://127.0.0.1:6310/fake?fault=jam'`, hoặc `cover`, `ink`, `paused`, `offline`, `slow` |
| Sửa xong | `curl -X POST 'http://127.0.0.1:6310/fake?fault='` |
| Số tờ trong khay | `curl -X POST 'http://127.0.0.1:6310/fake?paper=20'` |
| Đứt dây một lần | `curl -X POST 'http://127.0.0.1:6310/fake?drop=create'` là đứt ngay sau khi máy in nhận lệnh, `drop=before-send` là trước khi gửi hình, `drop=send` là sau khi gửi hình |

## Cài trên máy Mac của tiệm

1. Thêm máy in, xem mục nói về driver bên dưới. Đặt tên hàng đợi ngắn gọn, ví dụ `L8050_1`.
2. Dặn CUPS bỏ tờ bị lỗi chứ đừng dừng cả hàng đợi: `lpadmin -p L8050_1 -o printer-error-policy=abort-job`
3. Trong PostgreSQL đặt `wal_sync_method = fsync_writethrough`. Trên macOS, giá trị bình thường có thể để mấy lần ghi cuối nằm trong bộ nhớ đệm của ổ đĩa, cúp điện là mất ([PostgreSQL 17, 28.1](https://www.postgresql.org/docs/17/wal-reliability.html)). Hình thì chương trình đã ghi theo cách này sẵn.
4. Chép `settings.example.json`, điền id thiết bị của buồng và máy in, rồi chạy:

```bash
go build -o print-worker ./cmd/print-worker
DATABASE_URL=postgres://... ./print-worker -settings settings.json
```

Lần chạy đầu nó tự tạo bảng, nằm riêng trong schema `print`, nên dùng chung database với phần thanh toán được. Mỗi database chỉ chạy được một print worker; bật cái thứ hai thì nó báo lỗi rồi dừng.

Chương trình tin các header `X-Device-Id`, `X-Device-Kind` và `X-Shop-Id` do gateway đóng dấu. Cổng của nó không bao giờ được mở ra ngoài máy Mac.

## Cài đặt

Gõ sai tên một mục là chương trình dừng và báo lỗi.

| Mục | Để làm gì |
|---|---|
| `listen` | Địa chỉ cho gateway gọi, `127.0.0.1:7004`. Cổng 7002 là của phần thanh toán |
| `boothDevices` | Id thiết bị nào là buồng số mấy |
| `pictureDir` | Thư mục để hình. Đừng chọn thư mục tự đồng bộ lên cloud |
| `maxPictureBytes` | Hình lớn nhất được nhận, 20 MB. Gateway cũng giới hạn đúng số này |
| `keepHoursAfterDone` | Giữ hình bao lâu sau khi lệnh xong, để còn in lại: 48 giờ |
| `slowLimitSeconds` | Một tờ in lâu hơn số này thì báo nhân viên: 60 giây |
| `pollSeconds` | Bao lâu hỏi máy in một lần: mỗi giây |
| `cupsSocket` | Trên Mac là `/private/var/run/cupsd`. macOS chỉ bật CUPS khi có ai gọi và tắt đi khi rảnh, nên cổng 631 có lúc đóng, còn đường này lúc nào cũng trả lời. Bỏ trống thì gọi theo địa chỉ mạng của từng máy in |
| `printers[].address` | Hàng đợi trong CUPS, `ipp://localhost:631/printers/<tên hàng đợi>` |
| `printers[].trayCapacity`, `paperLowAt` | Khay giấy ảnh 20 tờ, còn 2 tờ thì nhắc nhân viên |
| `printers[].options` | Gửi y nguyên theo từng tờ: khổ giấy, không lề, loại giấy, chất lượng. Tên tùy chọn riêng của driver cũng để ở đây. Giá trị đúng thì ngày đầu có máy in mới biết |

## Có chuyện thì chương trình làm gì

| Chuyện xảy ra | Chương trình làm gì |
|---|---|
| Hết giấy, kẹt giấy, mở nắp, hết mực | Lệnh chuyển sang `stuck` kèm lý do đó. Nhân viên sửa máy in xong thì đúng tờ đó tự chạy tiếp |
| Có hai máy in mà một máy dừng | Lệnh chưa bắt đầu chuyển qua máy kia. Tờ đang nằm trong máy bị dừng thì ở lại đó, vì nó vẫn có thể ra |
| Không máy nào chạy được trong 60 giây | Lệnh đang chờ cũng chuyển sang `stuck`, có máy chạy lại thì tự vô hàng lại |
| Một tờ in quá 60 giây | `too_slow`. Tờ đó vẫn ra thì lệnh tự về `printing` hoặc `done` |
| Chương trình chết ngay lúc đang giao một tờ | Bật lại thì tìm lệnh đó trong CUPS theo tên trước đã. Hình chưa tới CUPS: hủy lệnh đó, gửi lại tờ này. Hình đã tới CUPS: không gửi lần hai |
| CUPS không còn biết lệnh đã nhận hình, hoặc bỏ cuộc, hoặc tự in lại từ đầu | Không ai biết chắc tờ đó ra chưa. Lệnh chuyển `stuck`, lý do `unknown`, kèm lời nhắn cho nhân viên coi khay giấy ra |
| PostgreSQL chết | Không nhận và không gửi gì mới. Tờ đang trong máy in cứ ra, lát sau đếm |

Có một chuyện chương trình không chặn được: cúp điện xong có điện lại, CUPS tự in lại tờ đang dở, có khi trước lúc chương trình này kịp chạy. Tờ đó có thể ra hai lần; chương trình nhận ra và báo nhân viên.

## Driver trên macOS 27: những gì đã biết (tra ngày 25/12/2026)

- **L8050 gần như chắc là không có AirPrint.** Bảng thông số của Epson Hàn Quốc ghi "Apple AirPrint: không hỗ trợ" ([Epson Hàn Quốc](https://www.epson.co.kr/L8050)), còn tờ giới thiệu của Epson kể LPD, cổng 9100 và WSD cho đường mạng, không có AirPrint ([tờ giới thiệu](https://download.epson.com.sg/product_brochures/ink_tank_system/ESD/Epson%20EcoTank%20L8050%20L18050.pdf)). Sách hướng dẫn thì có nói tới in bằng IPP trên Mac OS ([sách hướng dẫn](https://download4.epson.biz/sec_pubs/l8050_series/useg/en/GUID-7AD64A2C-818D-4D56-974C-B2EE144B528B.htm)). Vì vậy `lpadmin -m everywhere`, là cách hỏi thẳng máy in biết làm gì và không cần driver ([lpadmin](https://man7.org/linux/man-pages/man8/lpadmin.8.html)), có thể không chạy với máy này.
- **Cứ tính là xài driver của Epson.** Epson nói driver của họ vẫn chạy trên macOS 26 và 27 ([Epson châu Âu](https://www.epson.eu/en_EU/faq/KA-02107)), và với macOS 27 trên chip Apple thì có driver dòng L bản 13.45 trở lên ([Epson Hàn Quốc](https://www.epson.co.kr/macos27-support)). Danh sách đó không ghi tên L8050. Chính Epson khuyên xài driver của họ hơn là AirPrint, vì mới có mức mực và chọn chất lượng; lúc thêm máy in thì chọn "Use: Epson ... Series" ([Epson châu Âu](https://www.epson.eu/en_EU/faq/KA-01083)).
- **Rosetta.** macOS 27 không cài sẵn nữa, nên driver nào còn phần viết cho chip Intel thì nằm im cho tới khi chạy `softwareupdate --install-rosetta` ([Macworld](https://www.macworld.com/article/3283142/if-your-old-printer-stopped-working-with-macos-27-theres-an-easy-fix.html)). Apple giữ Rosetta tới hết macOS 27; từ macOS 28 chỉ còn cho vài trò chơi cũ ([Apple](https://support.apple.com/en-ae/102527)). Vì vậy lấy driver mới nhất, đừng để tiệm dựa vào bản cần Rosetta.
- **CUPS sắp bỏ driver.** CUPS ghi driver là "deprecated" và muốn bỏ trong bản sau ([lpadmin](https://man7.org/linux/man-pages/man8/lpadmin.8.html)). Đừng nâng macOS trên máy của tiệm khi chưa thử in trên bản mới.
- **Tên các tùy chọn.** Driver Epson trên Mac có tên riêng như `EPIJ_Size`, `EPIJ_Medi`, `EPIJ_Qual`, giá trị là mã số. Có người kể gửi chất lượng kèm theo lệnh in thì không ăn thua, đổi mặc định của hàng đợi mới được ([MacScripter](https://macscripter.net/t/epson-et-7750-cups-print-quality-syntax/76458)). `lpoptions -p L8050_1 -l` liệt kê tên của driver đang cài, `lpoptions -p L8050_1 -o <tên>=<giá trị>` đặt mặc định.
- **Tốc độ.** Con số "12 giây" một tấm 4x6 là chất lượng nháp. Epson Hàn Quốc ghi khoảng 11 giây ở mức nháp và khoảng 25 giây ở mức chuẩn ([Epson Hàn Quốc](https://www.epson.co.kr/L8050)). Chất lượng cao nhất còn lâu hơn.

## Chưa có máy in thì chưa biết được

- Driver có cài được trên máy Mac này với macOS 27 không, có cần Rosetta không.
- Tên và giá trị tùy chọn nào cho ra 4x6 tràn viền trên giấy ảnh, và máy xén mất bao nhiêu ở mép.
- Lúc nào driver báo CUPS là "xong": khi tờ giấy đã nằm ở khay ra, hay mới chỉ gửi hết dữ liệu. Đếm giấy, 60 giây và "không in hai lần" đều dựa vào chỗ này.
- Hết giấy, kẹt giấy, mức mực có tới được CUPS không, hay hàng đợi chỉ đứng im. Tệ nhất thì nhân viên chỉ thấy "in quá lâu" sau 60 giây.
- Một tờ thật ra mất bao lâu ở chất lượng đã chọn.

Danh sách thử trong ngày đầu nằm ở mục 11 của kế hoạch.

## Code nằm ở đâu

| Thư mục | Làm gì |
|---|---|
| `cmd/print-worker` | Bật chương trình |
| `cmd/fake-printer` | Máy in giả, chạy riêng |
| `internal/api` | Các đường gọi trong hợp đồng và kênh live |
| `internal/queue` | Lệnh in, mỗi máy in một người lo, luật "không in hai lần", chữ cho nhân viên đọc. `migrations/` là cấu trúc bảng: tệp nào đã chạy thì không sửa, thêm tệp mới |
| `internal/ipp` | Nói chuyện với CUPS (IPP qua HTTP), không gọi lệnh `lp` |
| `internal/pictures` | Kiểm và lưu hình |
| `internal/settings` | Đọc tệp cài đặt |
| `internal/fakeprinter`, `internal/testdb` | Máy in giả, database nháp cho bài kiểm |

## Kiểm tra

```bash
go vet ./... && go test -race ./...
```

Cần PostgreSQL 16 (`TEST_DATABASE_URL`, mặc định `postgres://postgres:postgres@127.0.0.1:5432/postgres`); mỗi bài tự tạo database nháp rồi xóa. Có một bài tắt ngang chương trình vào những lúc bất kỳ rồi đếm số tờ. Bài chạy với CUPS thật cần máy có cài `cupsd`; đặt `REQUIRE_CUPS=1` thì thiếu nó là báo hỏng, như trên GitHub Actions. Các bài này bật một CUPS riêng trong thư mục tạm, không mở cổng mạng, không đụng tới CUPS của máy. Đứng sau nó là máy in giả của mình, không phải `ippeveprinter` có sẵn của CUPS: cái đó không chịu chạy trên máy thiếu dịch vụ Bonjour, và cũng không biết kẹt giấy.
