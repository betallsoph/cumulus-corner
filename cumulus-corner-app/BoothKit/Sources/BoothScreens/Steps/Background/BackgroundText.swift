import BoothCore
import BoothDesign

enum BackgroundText {
    static func title(_ language: Language) -> String {
        language.pick("Chọn nền", "Choose a background")
    }
    static let notes = [
        Note(label: CommonText.undecided, body: "Đã chốt có ba nguồn nền: ảnh phong cảnh, nền AI, ảnh của khách. Chưa chốt gói nào được dùng nguồn nào, nên bây giờ gói nào cũng chọn được."),
        Note(label: CommonText.later, body: "Mới có ảnh phong cảnh. Ba cảnh vẽ sẵn chỉ để chạy thử; bỏ ảnh thật vào thư mục cảnh là chúng tự nhường chỗ."),
    ]

    static func smoothSkin(_ language: Language) -> String {
        language.pick("Bấm để làm mịn da", "Press for smooth skin")
    }
    static func skinIsSmooth(_ language: Language) -> String {
        language.pick("Đang làm mịn da, bấm để tắt", "Smooth skin is on. Press to turn it off")
    }
    static func ownBackdrop(_ language: Language) -> String {
        language.pick("Phông của buồng", "The booth's own")
    }
}
