import BoothCore
import BoothDesign

enum BackgroundText {
    static func title(_ language: Language) -> String {
        language.pick("Chọn nền", "Choose a background")
    }
    static let notes = [Note(label: CommonText.undecided, body: "Đã chốt có ba nguồn nền này. Chưa chốt gói nào được dùng nguồn nào, và ảnh khách tải lên đi qua dịch vụ mây nào.")]

    static func backgrounds(_ language: Language) -> [String] {
        [
            language.pick("Ảnh phong cảnh", "Landscape"), language.pick("Nền AI", "AI background"),
            language.pick("Ảnh của bạn", "Your own photo"),
        ]
    }
    static func bigBackground(_ language: Language) -> String {
        language.pick("Khách đứng trước nền đã chọn", "You in front of the chosen background")
    }
}
