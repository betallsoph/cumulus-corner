import BoothCore
import BoothDesign

enum DoneText {
    static func title(_ language: Language) -> String {
        language.pick(
            "Vui lòng ra quầy thanh toán để nhận ảnh và quà tặng",
            "Please go to the counter to pay and pick up your photos and gift")
    }
    static let notes = [Note(label: CommonText.undecided, body: "Khách không mua thêm thì có cần nhắc chữ thanh toán không. Màn này đang để tạm 60 giây rồi tự về màn chờ.")]

    static func unpaid(_ vnd: Int, _ language: Language) -> String {
        let total = CommonText.money(vnd)
        return language.pick("Cần trả ở quầy: \(total)", "To pay at the counter: \(total)")
    }
    static func printedOncePaid(_ language: Language) -> String {
        language.pick(
            "Quầy nhận tiền xong là máy in ảnh.", "Your photos are printed once it is paid.")
    }
    static func scan(_ language: Language) -> String {
        language.pick("Quét mã này để xem ảnh trên điện thoại", "Scan to see your photos on your phone")
    }
}
