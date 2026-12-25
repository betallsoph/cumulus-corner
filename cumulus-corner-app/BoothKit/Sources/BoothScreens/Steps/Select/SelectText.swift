import BoothCore
import BoothDesign

enum SelectText {
    static func title(_ language: Language) -> String { language.pick("Chọn ảnh", "Choose photos") }
    static let notes = [
        Note(label: CommonText.undecided, body: "Phải chọn đủ số ô của khung mới đi tiếp được. Chưa chốt hết giờ chọn mà còn ô trống thì máy làm gì."),
        Note(label: CommonText.later, title: "Chụp lại", body: "Đã chốt: coi hết mà không ưng thì chụp thêm ngay ở bước này, trước khi in. 1 tấm 15.000đ, 3 tấm 20.000đ, mỗi phiên một lần. Nút bấm làm chung với phần thu tiền."),
    ]

    static func picked(_ count: Int, of places: Int, _ language: Language) -> String {
        language.pick("Đã chọn \(count) / \(places) tấm", "Chosen: \(count) of \(places)")
    }
    /// With a real ticket this press is final.
    static func print(_ language: Language) -> String {
        language.pick("Chọn xong, in ảnh", "Done, print them")
    }
    static func failed(_ language: Language) -> String {
        language.pick(
            "Chưa lưu được ảnh để in. Bạn bấm lại, vẫn không được thì gọi nhân viên.",
            "The sheet could not be saved. Press again, or call our staff.")
    }
}
