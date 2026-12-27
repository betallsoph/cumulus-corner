# Tài liệu Apple mình đang theo

English version: [`apple-docs.en.md`](apple-docs.en.md). Hai bản khớp nhau từng mục; sửa bản này thì sửa luôn bản kia trong cùng một lần commit.

Apple đổi liên tục, nên trước khi đụng tới shader, camera hay mô hình AI thì đọc lại các trang ở đây. Đọc xong thì sửa ngày ở cột cuối; trang nào đổi gì thì ghi vào bảng dưới. Trang của Apple mà mở không ra chữ thì thêm `.md` vào cuối địa chỉ.

## Trang phải đọc

| Trang | Để biết | Đọc lần cuối |
|---|---|---|
| [App Transport Security](https://developer.apple.com/documentation/bundleresources/information-property-list/nsapptransportsecurity) và [mạng nội bộ](https://developer.apple.com/documentation/bundleresources/information-property-list/nsapptransportsecurity/nsallowslocalnetworking) | lúc nào được dùng địa chỉ `http` thường | 25/12/2026 |
| [Quyền dùng mạng nội bộ, TN3179](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy) | lúc nào macOS hỏi trước khi app gọi máy chủ của tiệm | 27/12/2026 |
| [Mạng, Network framework](https://developer.apple.com/documentation/network), [bài mẫu hai máy nối thẳng với nhau](https://developer.apple.com/documentation/network/building-a-custom-peer-to-peer-protocol), [bài mẫu iPad với máy khác trong mạng nội bộ](https://developer.apple.com/documentation/visionos/connecting-ipados-and-visionos-apps-over-the-local-network) và [khóa chung cho TLS](<https://developer.apple.com/documentation/security/sec_protocol_options_add_pre_shared_key(_:_:_:)>) | iPad trong buồng tìm và nối máy Mac | 27/12/2026 |
| [Gọi mạng](https://developer.apple.com/documentation/foundation/urlsessionconfiguration/ephemeral), [các header](https://developer.apple.com/documentation/foundation/nsurlrequest) và [câu trả lời giả cho bài kiểm](https://developer.apple.com/documentation/foundation/urlprotocol) | không giữ gì trên ổ cứng, header nào hệ thống giữ riêng | 25/12/2026 |
| [Vẽ mã QR](https://developer.apple.com/documentation/coreimage/cifilter-swift.class/qrcodegenerator()) và [đọc mã QR](https://developer.apple.com/documentation/vision/detectbarcodesrequest) | bốn mức tự sửa lỗi, cách đọc mới bằng Swift | 25/12/2026 |
| [Mở và xoay ảnh](https://developer.apple.com/documentation/imageio/kcgimagesourcecreatethumbnailfromimagealways) | ra JPEG đủ cỡ và đúng chiều | 25/12/2026 |
| [Số ngẫu nhiên an toàn](https://developer.apple.com/documentation/swift/systemrandomnumbergenerator) | để tạo mã của lượt khách | 25/12/2026 |
| [Các mục cài đặt của Xcode](https://developer.apple.com/documentation/xcode/build-settings-reference) | thêm tệp `Info.plist` bên cạnh phần Xcode tự tạo | 25/12/2026 |
| [Ghi chú phát hành macOS](https://developer.apple.com/documentation/macos-release-notes) | lỗi đã sửa, lỗi còn đó, thứ sắp bỏ | 25/12/2026: 27, 27.2, 27.3 |
| [Ghi chú phát hành Xcode](https://developer.apple.com/documentation/xcode-release-notes/xcode-27-release-notes) | trình dịch shader, công cụ đo | 25/12/2026: 27, 27.2 |
| [Sách ngôn ngữ shader](https://developer.apple.com/metal/Metal-Shading-Language-Specification.pdf) | mục 1.3 ghi có gì mới | 25/12/2026, bản 4.1 ngày 4/6/2026 |
| [Chạy mô hình AI trong Metal](https://developer.apple.com/documentation/metal/machine-learning-passes) | tách nền trong chuỗi lệnh vẽ | 25/12/2026 |
| [Bài mẫu chạy mô hình](https://developer.apple.com/documentation/metal/running-a-machine-learning-model-on-the-gpu-timeline) | các bước viết code | 25/12/2026 |
| [Phép tính AI ngay trong shader](https://developer.apple.com/documentation/metal/running-inline-ml-operations-in-a-shader-with-metal-4) | mạng nhỏ để đánh sáng, khớp màu | 25/12/2026 |
| [Core AI](https://developer.apple.com/documentation/coreai) | đường mới để chạy mô hình | 25/12/2026 |
| [WWDC26 bài 359](https://developer.apple.com/videos/play/wwdc2026/359/) | dựng hình có AI theo thời gian thực | 25/12/2026 |
| [WWDC26 bài 330](https://developer.apple.com/videos/play/wwdc2026/330/) | tự viết phép tính AI cho GPU | 25/12/2026 |
| [Tech Talk 111432](https://developer.apple.com/videos/play/tech-talks/111432/) | bộ tăng tốc AI của M5 | 25/12/2026 |
| [Tách người bằng Vision](https://developer.apple.com/documentation/vision/generatepersonsegmentationrequest) | ba mức tách nền, kiểu gọi mới bằng Swift | 25/12/2026 |
| [Phóng hình bằng MetalFX](https://developer.apple.com/documentation/metalfx/mtl4fxspatialscaler) | phóng lên 5K trong chuỗi lệnh Metal 4 | 25/12/2026 |
| [Bài mẫu Metal 4](https://developer.apple.com/documentation/metal/drawing-a-triangle-with-metal-4) | cách đưa hình ra màn hình | 25/12/2026 |
| [Đồng hồ của GPU](https://developer.apple.com/documentation/metal/mtl4counterheap) | đo từng khúc trong một hình | 25/12/2026 |
| [Chụp ảnh từ camera](https://developer.apple.com/documentation/avfoundation/avcapturephotooutput) | xin một tấm ảnh nét thay vì lấy hình của video | 25/12/2026 |
| [Cỡ ảnh lớn nhất](https://developer.apple.com/documentation/avfoundation/avcapturephotooutput/maxphotodimensions) | phải đặt trước khi mở camera | 25/12/2026 |
| [Độ nén của ảnh chụp](https://developer.apple.com/documentation/avfoundation/avcapturephotosettings/init(format:)) | xin nén ít, vì ảnh này để in | 25/12/2026 |
| [iPhone làm camera cho app Mac](https://developer.apple.com/documentation/avfoundation/supporting-continuity-camera-in-your-macos-app) và [WWDC22 bài 10018](https://developer.apple.com/videos/play/wwdc2022/10018/) | tìm iPhone, ảnh 12MP | 25/12/2026 |
| [WWDC26 bài 304](https://developer.apple.com/videos/play/wwdc2026/304/) | chụp ảnh độ nét cao; bài này nói về app iPhone | 25/12/2026 |
| [Cần gì để iPhone làm camera cho Mac](https://support.apple.com/102546) | dây, tài khoản, khóa máy | 25/12/2026 |
| [Tách từng người bằng Vision](https://developer.apple.com/documentation/vision/generatepersoninstancemaskrequest) | có cho viền đẹp hơn không | 26/12/2026 |
| [Bộ lọc viền có sẵn của Apple](https://developer.apple.com/documentation/metalperformanceshaders/mpsimageguidedfilter) | xài được trong chuỗi lệnh Metal 4 không | 26/12/2026 |
| [Phần lõi của Metal 4](https://developer.apple.com/documentation/metal/understanding-the-metal-4-core-api) | nối nhiều bước tính trong một lượt | 26/12/2026 |
| [Bảng khả năng của GPU](https://developer.apple.com/metal/Metal-Feature-Set-Tables.pdf) | loại ảnh nào đọc ghi được | 26/12/2026, bản ngày 23/10/2026 |
| [Hình chỉ đọc của Core Video](https://developer.apple.com/documentation/corevideo/cvreadonlypixelbuffer) và [câu trả lời của Vision](https://developer.apple.com/documentation/vision/pixelbufferobservation) | giữ mặt nạ được bao lâu | 26/12/2026 |
| [Core Image vẽ vào bộ nhớ hình](https://developer.apple.com/documentation/coreimage/cicontext) và [cách gửi không phải chờ](https://developer.apple.com/documentation/coreimage/cirenderdestination) | đổi tấm ảnh qua kiểu màu của camera | 26/12/2026 |
| [Kiểu màu ghi kèm hình camera](https://developer.apple.com/documentation/corevideo/image-buffer-ycbcr-matrix-constants) | hình theo chuẩn màu nào | 26/12/2026 |
| [Số điểm ảnh của lớp vẽ](https://developer.apple.com/documentation/quartzcore/cametallayer/drawablesize) | màn soi nét cỡ nào | 26/12/2026 |
| [Dò mắt, lông mày, môi](https://developer.apple.com/documentation/vision/detectfacelandmarksrequest) và [các điểm nó trả về](https://developer.apple.com/documentation/vision/faceobservation/landmarks2d) | chỗ nào phải giữ nét khi làm mịn da | 27/12/2026 |
| [Dò vai, khuỷu tay, cổ tay](https://developer.apple.com/documentation/vision/detecthumanbodyposerequest) và [các điểm nó trả về](https://developer.apple.com/documentation/vision/humanbodyposeobservation) | khách làm theo dáng giống tới đâu | 27/12/2026 |
| [Tạo hình từ trong code](https://developer.apple.com/documentation/imageplayground/imagecreator) | macOS có vẽ nhân vật giùm được không | 27/12/2026 |
| [Core AI trong app](https://developer.apple.com/documentation/coreai/integrating-on-device-ai-models-in-your-app-with-core-ai), [nạp mô hình](https://developer.apple.com/documentation/coreai/managing-model-specialization-and-caching) và [chuẩn bị trước](https://developer.apple.com/documentation/coreai/compiling-core-ai-models-ahead-of-time) | tự đem mô hình AI về thì cần những gì | 27/12/2026 |
| [Ghi video](<https://developer.apple.com/documentation/avfoundation/avassetwriter>), [đưa từng hình vô video](<https://developer.apple.com/documentation/avfoundation/avassetwriter/inputpixelbufferreceiver(for:pixelbufferattributes:)>) và [mặt vẽ CVMutablePixelBuffer](<https://developer.apple.com/documentation/corevideo/cvmutablepixelbuffer>) | video tua nhanh ghi bằng gì | 27/12/2026 |

## Đang đúng ở thời điểm đọc

- **Ngôn ngữ shader là 4.1**, đi cùng macOS 27. Mới có: đọc nhiều điểm ảnh một lần, đọc sát mép không bị lố, thêm kiểu số cho mô hình AI.
- **Khối chạy shader của mình ghi rõ bản 4.1** trong `ShaderCompiler.swift`, nên Xcode lên đời thì shader vẫn dịch như cũ. Muốn lên bản mới thì sửa đúng một chỗ đó.
- **Vision nhớ hình trước** để viền đỡ nhấp nháy, nên mỗi camera phải có một yêu cầu tách nền riêng, không xài chung.
- **MetalFX có bản cho Metal 4**, chạy chung chuỗi lệnh với shader của mình.
- **macOS 27 đã sửa** lỗi đọc ảnh sát mép ra số không. Máy chạy bản cũ hơn sẽ còn dính.
- **Mô hình AI trong chuỗi lệnh Metal 4** phải là gói Core ML loại `mlprogram`, đổi bằng `metal-package-builder`. Hệ thống tự chọn GPU hay Neural Engine.
- **Core AI** nhận hàng lệnh Metal kiểu cũ. Chưa thấy tài liệu nói nhận hàng lệnh Metal 4.
- **Từ M5** mỗi lõi GPU có bộ tăng tốc AI. Core ML, MPSGraph và MetalFX tự hưởng. Shader tự viết phải dùng phép tính tensor mới được. Tài liệu không nói rõ mô hình chạy trong chuỗi lệnh Metal 4 có tự hưởng không, nên phải đo.

- **Chụp ảnh khác với lấy hình video.** Từ macOS 13, app Mac xin được ảnh từ iPhone tới 12MP, còn hình soi gương lớn nhất là 1920 × 1440. App xin cỡ lớn nhất camera cho, và phải xin trước khi mở camera.
- **iPhone làm camera** cần chung tài khoản Apple với Mac và bật xác thực hai lớp. iPhone phải khóa màn hình và để yên; mở khóa hay nghe điện thoại là hình dừng. Cắm dây hay không dây đều được.
- **Mặt nạ của Vision** nhỏ hơn hình camera nhiều. Trang tài liệu không ghi cỡ; đo trên Air M4 với hình 1552 × 1552 thì mức nhanh ra 192 × 256, mức vừa 512 × 384, mức kỹ 2016 × 1512. Trang cũng không chỉ cách làm viền tóc.
- **Bộ lọc viền có sẵn** (`MPSImageGuidedFilter`) chỉ nhận chuỗi lệnh Metal kiểu cũ, nên mình tự viết bước này trong `Live.metal`. Trang này không ghi mấy tấm hình nhỏ phải to cỡ nào khi ảnh chụp có nhiều điểm ảnh hơn gương; mình giữ y cỡ của gương, để ảnh in với gương ra cùng một viền.
- **Bảng tham số của Metal 4** được đọc ngay lúc ghi lệnh, nên một bảng dùng lại được cho nhiều bước nối nhau. Bước sau đọc thứ bước trước vừa ghi thì phải tự đặt rào chờ.
- **Ảnh 32 bit** đọc ghi được trên mọi chip M, nhưng đọc kiểu làm mượt thì M1 và M2 không chắc có, nên mình chỉ đọc từng điểm.

- **`CIContext` dùng chung được giữa nhiều luồng** và Apple dặn đừng tạo nhiều cái. App có một cái, để đổi tấm ảnh qua đúng kiểu màu của camera. Trang đó không nói rõ lúc vẽ thì nó có theo kiểu màu mình ghi kèm hay không, nên `CameraPictureTests` coi lại bằng hai màu đỏ và xanh.
- **Số điểm ảnh của lớp vẽ** mặc định là cỡ lớp nhân độ phóng của màn hình. App vẽ mọi thứ theo một cỡ rồi phóng lên cho vừa cửa sổ, nên phải nhân thêm độ phóng đó, không thì màn soi bị mờ.
- **Mức Nhanh của lệnh tách nền mới (`GeneratePersonSegmentationRequest`) trả về số ngẫu nhiên trên máy Mac ảo của GitHub**, hình nào cũng vậy, chạy bằng GPU hay CPU cũng vậy. Mức Vừa và mức Kỹ, hai mức app buồng xài, thì đúng; lệnh cũ `VNGeneratePersonSegmentationRequest` thì mức Nhanh cũng đúng. Máy ảo đó không có Neural Engine. Trên MacBook Air M4 mức Nhanh qua bài kiểm, chạy sáu lần đúng cả sáu. In số ra coi ngày 26/12/2026; trang tài liệu không ghi.
- **Vision trên macOS 27.3 lâu lâu tự sập** khi hai việc tách người bắt đầu cùng một lúc. Không trang nào ghi; thấy khi chạy đi chạy lại bài kiểm. App cho các việc này xếp hàng, xem `Turns.swift`. Lên bản macOS mới thì thử lại.
- **Dò điểm trên mặt với dò dáng người cần Neural Engine.** Máy Mac ảo của GitHub không có, nên hai lệnh đó báo lỗi ngay ở đó; máy Mac nào của tiệm cũng có. Bài kiểm hỏi [danh sách máy tính toán của Core ML](https://developer.apple.com/documentation/coreml/mlcomputedevice/allcomputedevices) rồi mới chạy. Đọc trang này và thấy lỗi ngày 27/12/2026; trang của hai lệnh dò không nói tới.
- **Các điểm trên mặt của Vision** đếm bên trong khung của khuôn mặt, từ góc dưới bên trái. `pointsInImageCoordinates` đổi chúng thành chỗ trong hình. Trang này không nói gì về tốc độ hay mặt vẽ: đo trên Air M4 thì hình không có mặt nào mất khoảng 6 ms, và nó không nhận ra một khuôn mặt vẽ đơn giản.
- **`ImageCreator` của Apple bị bỏ từ macOS 27.0**, nên app không còn trông vào macOS để tự vẽ nhân vật hay cảnh mà không có người ngồi bấm được nữa.
- **Mô hình AI của riêng mình** phải là tệp `.aimodel` cho Core AI. Lần mở đầu tiên trên mỗi máy, hệ thống chuẩn bị mô hình cho con chip đó, có thể lâu. Gắn vào app trong Xcode thì cần Metal Toolchain, phải tải riêng. PO cho hoãn phần này ngày 27/12/2026; chưa tải gì.
- **Ghi video bằng Swift có cách mới từ macOS 26**: `inputPixelBufferReceiver` nhận từng hình bằng `await append`, máy ghi chưa kịp thì nó tự chờ, khỏi phải tự hỏi máy ghi rảnh chưa. Hình đưa vào là `CVReadOnlyPixelBuffer`, tức là đưa rồi thì không sửa được nữa. Cách cũ (`AVAssetWriterInputPixelBufferAdaptor`) không xài trong app này.

- **Khóa nút tắt và nút thu nhỏ của cửa sổ** thì gắn [`windowDismissBehavior(.disabled)`](<https://developer.apple.com/documentation/swiftui/view/windowdismissbehavior(_:)>) và `windowMinimizeBehavior(.disabled)` vô nội dung cửa sổ, có từ macOS 15. App buồng xài cho cả hai cửa sổ, vì tắt màn lớn là camera với đồng hồ đứng theo. Cửa sổ bảng bấm mở khóa lại khi đã ghép iPad. Đọc ngày 27/12/2026.
- **Địa chỉ `http` thường trong tiệm** cần mục `NSAllowsLocalNetworking`: từ macOS 14, thiếu mục này thì hệ thống chặn luôn cả số như `192.168.1.10`. Địa chỉ ngoài internet vẫn phải là `https`. Xcode không có mục cài đặt cho khóa này nên nó nằm trong `CumulusCorner-Info.plist`; các mục khác vẫn để Xcode tự tạo.
- **Từ macOS 15, máy hỏi một lần** trước khi app gọi máy khác trong mạng nội bộ. Gọi lúc chưa trả lời thì có thể bị hụt, nên app chỉ việc thử lại. Gọi vào chính máy đó thì không hỏi.
- **Apple giữ riêng header `Authorization`** và nói có thể bỏ qua cái app đặt vào. Cổng API cần header này, nên `NetworkTests` gọi thật một lần rồi coi bên kia nhận được gì. Bữa nào bài đó hỏng thì hợp đồng phải đổi qua header khác.
- **Cách đọc QR cũ là `CIDetector`** đã được thay bằng Vision. App chỉ vẽ mã; Vision đọc lại trong bài kiểm.
- **Cách viết mạng mới của Apple (`NetworkConnection`, có từ macOS 26)** chưa cho đặt khóa chung giữa hai máy, chỉ có chứng thư. Bài mẫu mới tự ký chứng thư bằng thư viện ngoài và dặn đừng đem đi xài thật. Nên iPad với máy Mac nối bằng cách cũ (`NWConnection`) kèm khóa chung, đúng như bài mẫu hai máy nối thẳng với nhau. Bữa nào cách mới có khóa chung thì đổi, chỉ sửa hai tệp trong `BoothLink/Wire/`.
- **iPad muốn tìm máy Mac** thì Info của cả hai app phải khai tên dịch vụ trong `NSBonjourServices` và có câu xin quyền mạng nội bộ. iPad giả lập không hỏi quyền này, nên quyền thì phải thử trên iPad thật.

## Chưa đọc được hoặc chưa rõ

- iPhone của PO cho app ảnh cỡ nào thật thì phải thử trên máy thật. Bài 304 nói ảnh 24MP và 48MP là cho app chạy trên iPhone, không thấy nhắc app Mac.
- `GeneratePersonInstanceMaskRequest` không nói gì về video hay tốc độ, chưa đo.
- Gói Metal nạp lúc app đang chạy: WWDC25 có chỉ, còn trang tài liệu thì nói để Xcode dịch sẵn. Có người báo nạp không được trên diễn đàn Apple, trang đó mở không ra. Phải thử trên máy thật.
- Chuyện app buồng mở ngầm mà không hiện cửa sổ: đang sửa bằng `ApplePersistenceIgnoreState`, không thấy trang nào của Apple ghi về khóa này. Cách Apple có ghi là [`restorationBehavior(.disabled)`](https://developer.apple.com/documentation/swiftui/scenerestorationbehavior). Lần tới đụng app buồng thì đổi qua cách đó và thử lại trên máy thật.
