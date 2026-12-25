import BoothCore
import BoothDesign

enum FrameText {
    static func title(_ language: Language) -> String { language.pick("Chọn khung", "Choose a frame") }
    static let notes = [
        Note(label: CommonText.later, body: "Hai mẫu này là mẫu tạm để chạy thử. Có thiết kế thật thì bỏ tệp vào là hiện lên."),
        Note(label: CommonText.undecided, body: "Khung viền trắng dày có ở mọi gói hay chỉ vài gói, viền đều hay phần dưới dày hơn như ảnh Instax, dùng cho dải 2x6, tấm 4x6 hay cả hai."),
    ]

    static func frameLater(_ language: Language) -> String {
        language.pick("Mẫu sẽ thiết kế sau", "More frames are coming")
    }
}
