import BoothCore
import BoothDesign

enum SelectText {
    static func title(_ language: Language) -> String { language.pick("Chọn ảnh", "Choose photos") }
    static let notes = [
        Note(label: CommonText.undecided, title: "Chụp lại", body: "Khách trả tiền chụp lại rồi mà quá lâu mới quay lại thì tính sao. Gói còn kiểu chưa chụp thì có bán chụp lại không."),
    ]

    static func picked(_ count: Int, of places: Int, _ language: Language) -> String {
        language.pick("Đã chọn \(count) / \(places) tấm", "Chosen: \(count) of \(places)")
    }
    /// With a real ticket this press is final.
    static func print(_ language: Language) -> String {
        language.pick("Chọn xong, in ảnh", "Done, print them")
    }

    static func reshoot(_ language: Language) -> String {
        language.pick("Chụp lại", "Shoot more")
    }
    static func offer(_ offer: Reshoot, _ language: Language) -> String {
        let price = CommonText.money(offer.priceVnd)
        return language.pick(
            "Chụp lại \(offer.shots) tấm, \(price)",
            "\(offer.shots) more \(offer.shots == 1 ? "photo" : "photos"), \(price)")
    }
    static func photosStay(_ language: Language) -> String {
        language.pick(
            "Các tấm đã chụp vẫn còn. Bạn ra quầy trả tiền rồi quay lại chụp tiếp, xong thì chọn trong cả tấm cũ lẫn tấm mới. Mỗi lượt chụp mua được một lần.",
            "Your photos stay. You pay at the counter, come back to take more, and then choose from the old and the new ones. Only once per visit.")
    }
    static func packageHasMore(_ language: Language) -> String {
        language.pick(
            "Gói của bạn chưa chụp hết. Muốn chụp tiếp mà không trả thêm thì bấm Quay lại hai lần.",
            "Your package still has photos left. To take them for free, press Back twice.")
    }
    static func reshootFailed(_ language: Language) -> String {
        language.pick(
            "Chưa đặt được. Bạn bấm Xác nhận lần nữa, vẫn không được thì gọi nhân viên.",
            "The order did not go through. Press Confirm again, or call our staff.")
    }
    static func shootTheRest(_ left: Int, _ language: Language) -> String {
        language.pick("Chụp tiếp \(left) tấm", "Take \(left) more")
    }

    static func failed(_ language: Language) -> String {
        language.pick(
            "Chưa lưu được ảnh để in. Bạn bấm lại, vẫn không được thì gọi nhân viên.",
            "The sheet could not be saved. Press again, or call our staff.")
    }
}
