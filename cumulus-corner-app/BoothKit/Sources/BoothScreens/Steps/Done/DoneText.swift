import BoothCore
import BoothDesign

enum DoneText {
    static func title(_ language: Language) -> String {
        language.pick(
            "Vui lòng ra quầy thanh toán để nhận ảnh và quà tặng",
            "Please go to the counter to pay and pick up your photos and gift")
    }
    static let notes = [Note(label: CommonText.undecided, body: "Khách không mua thêm thì có cần nhắc chữ thanh toán không, và bao lâu thì tự về màn chờ.")]

    static func scan(_ language: Language) -> String {
        language.pick("Quét mã này để xem ảnh trên điện thoại", "Scan to see your photos on your phone")
    }
}
